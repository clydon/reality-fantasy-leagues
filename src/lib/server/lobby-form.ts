import { castStats } from "@/lib/game/cast-stats";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import type { LobbyGame } from "@/lib/game/lobby-kinds";
import type { LobbyForm, LobbyScoring, ScoredMoment } from "@/lib/lobbies";
import { rightOf } from "@/lib/game/story-shapes";
import { showTable } from "@/lib/stats/show";
import type { EveryStat } from "@/lib/stats/every";
import type { TableChip } from "@/lib/stats/table";
import { seasonBook } from "./calls";
import { pool } from "./db";
import { boardOf, keep } from "./lobby-board";
import { everyStat } from "./every-stat";
import { seasonFactsFor, seasonStats, type SeasonStats } from "./season-stats";
import { recordNight } from "./story-record";
import { stampVoteRecords } from "./vote-records";

// What there is to go by while somebody picks in a lobby (docs/PLAN-lobbies.md; the owner, 2026-12-28: "Would be useful to use the stats we have"): how it's scored, how everybody's done so far, and how often each thing
// asked has happened. The same for everybody at the table, a guest or somebody with an account, or it isn't a fair one.
//
// IT ALL STOPS AT THE EPISODE BEFORE THE ONE THEY'RE PLAYING, whatever anybody's own place on the show is: nothing here takes a person, so nothing here can be told how far they are. How often a kind of moment
// happens is counted in the show's other seasons, and in this one only as far as that. scripts/dev-test/look-lobbies.js reads a picks page for anything of the episode itself.

/** How often a way to score has to have come up to be one of the few said first: about once an episode. */
const OFTEN = 0.9;
const FEW = 4;
const LONG_MS = 10 * 60_000;
const worth = (p: unknown): number => (typeof p === "number" ? p : typeof (p as { exclusive?: unknown } | null)?.exclusive === "number" ? (p as { exclusive: number }).exclusive : 0);

/** How Fantasy Pick 3 is scored on an episode, the season's own points: all of it, and the few worth saying first: of what happens about once an episode or more, what's worth most (the owner, 2026-12-28: half a point for voting with the majority isn't what anybody watches for). */
export function scoringOf(seasonId: string, n: number): Promise<LobbyScoring> {
  return keep(
    `scoring:${seasonId}:${n}`,
    async () => {
      const book = await seasonBook(seasonId, n - 1);
      const keyOf = (id: string) => book.aliases?.events?.[id] ?? id;
      // (As far into the show's other seasons as this is into its own: a team's wins are early on, and one person's late.)
      const known = `d.season_id IN (SELECT id FROM show_seasons WHERE show_id = (SELECT show_id FROM show_seasons WHERE id = $1)) AND d.status = 'accepted' AND (CASE WHEN d.season_id = $1 THEN d.episode_number < $2 ELSE d.episode_number BETWEEN $2 - 2 AND $2 + 2 END)`;
      const [{ rows }, { rows: nights }] = await Promise.all([
        pool.query<{ event: string; n: number }>(`SELECT COALESCE(d.applied->>'eventType', d.event_type) AS event, count(*)::int AS n FROM season_decisions d WHERE ${known} AND d.kind = 'event' GROUP BY 1`, [seasonId, n]),
        pool.query<{ n: number }>(`SELECT count(DISTINCT (d.season_id, d.episode_number))::int AS n FROM season_decisions d WHERE ${known}`, [seasonId, n]),
      ]);
      const often = new Map(rows.map((r) => [r.event, r.n]));
      // (What only a couch can say happened is worth nothing in a lobby, as it's scored: lobby-board.ts pointsState.)
      const all = momentsFor(book.blocks).filter((m) => (m as { answeredBy?: string }).answeredBy !== "league");
      const moments: ScoredMoment[] = all.map((m) => ({ id: m.id, label: m.label, short: m.short, points: worth(m.defaultPoints), did: [], ...(m.from.finale || (m as { place?: number }).place || m.from.wayOut ? { end: true as const } : {}) }));
      // One word ("Won") is said under its part's name on the app's own table: by itself it's the part that says what ("Immunity").
      const parts = new Map([...((book.blocks.segments ?? []) as { id: string; name: string }[]), ...((book.blocks.twists ?? []) as { id: string; name: string }[])].map((p) => [p.id, p.name.replace(/ challenges?$/i, "")]));
      const from = new Map(all.map((m) => [m.id, m.from.segment ?? m.from.twist ?? ""]));
      const plate = (id: string, short: string) => (/\s/.test(short) && !/ one$/.test(short) ? short : (parts.get(from.get(id) ?? "") ?? short));
      const ways = moments
        .filter((m) => m.points > 0 && !m.end)
        .map((m, i) => ({ m: { short: plate(m.id, m.short), points: m.points }, i, rate: nights[0].n ? (often.get(keyOf(m.id)) ?? 0) / nights[0].n : 0 }))
        // (Two words at the most: a longer one's a sentence cut short, "Undertook a secret". The whole of it is a tap away.)
        .filter((x) => x.m.short.split(" ").length < 3);
      const dearest = (a: (typeof ways)[number], b: (typeof ways)[number]) => b.m.points - a.m.points || b.rate - a.rate || a.i - b.i;
      const usual = ways.filter((x) => x.rate >= OFTEN).sort(dearest);
      // (A show with next to nothing kept yet, or whose nights are all different: what has come up most, so there are still a few.)
      const rest = ways.filter((x) => x.rate < OFTEN).sort((a, b) => b.rate - a.rate || dearest(a, b));
      const most = [...usual, ...(usual.length < 3 ? rest : [])]
        .map((x) => x.m)
        // (Two by one name would read as one said twice.)
        .filter((m, i, xs) => xs.findIndex((x) => x.short === m.short) === i)
        .slice(0, FEW)
        .sort((a, b) => b.points - a.points);
      return { moments, most };
    },
    LONG_MS
  );
}

/** How everybody's done up to the episode before, for whoever's picking on it. */
export function formOf(seasonId: string, n: number, kind: LobbyGame): Promise<LobbyForm> {
  return keep(`form:${seasonId}:${n}:${kind}`, async () => {
    const through = n - 1;
    const none: LobbyForm = { through, from: 0, scoring: kind === "few" ? await scoringOf(seasonId, n) : null, average: null, against: null, table: null, often: null };
    // Nobody's done anything before a season's first: there's nothing to show, never a row of noughts.
    if (through < 1) return none;
    if (kind === "see") return { ...none, often: await oftenOf(seasonId, n) };
    const [f, { rows: cast }, { rows: which }] = await Promise.all([
      seasonFactsFor(null, seasonId, null, through),
      pool.query<{ id: string; name: string }>("SELECT id, name FROM season_cast WHERE season_id = $1", [seasonId]),
      pool.query<{ slug: string; n: number }>("SELECT s.slug, ss.season_number AS n FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]),
    ]);
    const from = (f.facts.episodes ?? []).filter((e) => e.number >= 1 && e.number <= through && (e.noExit || (e.events ?? []).length > 0 || (e.scoringEvents ?? []).length > 0)).length;
    const board = await boardOf(seasonId, n);
    const inIt = new Set(board.people.map((p) => p.id));
    const idOf = new Map(cast.map((c) => [c.name.toLowerCase(), c.id]));
    if (kind === "pot") {
      await stampVoteRecords(pool, f.facts, { always: true, show: which[0].slug, season: which[0].n });
      // (A vote's by who the facts say they are, and a pick's by their row in the cast.)
      const who = new Map((f.facts.castaways as { id: string; name: string }[]).map((c) => [c.id, idOf.get(c.name.toLowerCase())]));
      const against: Record<string, number> = {};
      let known = false;
      for (const e of (f.facts.episodes ?? []) as { number: number; voteRecord?: { votes?: unknown } }[]) {
        if (e.number > through || !Array.isArray(e.voteRecord?.votes)) continue;
        for (const v of e.voteRecord.votes as unknown[]) {
          const id = Array.isArray(v) && typeof v[1] === "string" ? who.get(v[1]) : undefined;
          // (One whose name can't be told leaves the rest: but with none told, nothing's said, and never "No votes" of everybody.)
          if (id) known = true;
          if (id && inIt.has(id)) against[id] = (against[id] ?? 0) + 1;
        }
      }
      // (An episode in, but with nothing kept of who voted for whom, is one these aren't from.)
      const told = ((f.facts.episodes ?? []) as { number: number; noExit?: unknown; voteRecord?: unknown }[]).filter((e) => e.number >= 1 && e.number <= through && (e.voteRecord || e.noExit)).length;
      return { ...none, from: Math.min(from, told), against: known ? against : null };
    }
    const stats = castStats(f.facts, { seen: through, book: f.book, colours: f.colours });
    const table = showTable({ ...stats, cast: stats.cast }, f.book.blocks, { aliases: f.book.aliases?.events ?? null });
    const rows = table.rows.flatMap((r) => ((id) => (id && inIt.has(id) ? [{ ...r, id, left: null }] : []))(idOf.get(r.name.toLowerCase())));
    // Points first: they're what this is played for.
    const points: TableChip = {
      key: "points",
      label: "Points",
      cols: [
        { id: "points/ep", short: "An episode", label: "Fantasy points an episode", of: { points: 1 }, per: "game", better: "higher", digits: 1 },
        { id: "points", short: "So far", label: "Fantasy points so far", of: { points: 1 }, better: "higher", digits: 0 },
      ],
    };
    return {
      ...none,
      from,
      average: rows.some((r) => r.stats.points) ? Object.fromEntries(rows.flatMap((r) => (r.games ? [[r.id, Math.round((r.stats.points / r.games) * 10) / 10]] : []))) : null,
      table: rows.some((r) => r.stats.points) ? { ...table, rows, chips: [points, ...table.chips] } : null,
    };
  });
}

/** Everybody's card, for whoever wants to know somebody before they pick them: the app's own reads of a season (season-stats.ts, every-stat.ts) as they'd be with the episode before the last one seen, whoever's
 *  asking and however far on they are. */
export const facesOf = (seasonId: string, n: number): Promise<LobbyFaces> =>
  keep(`faces:${seasonId}:${n}`, async () => ({ stats: await seasonStats(null, seasonId, null, {}, n - 1), every: await everyStat(null, seasonId, null, n - 1) }));
export interface LobbyFaces {
  stats: SeasonStats;
  every: EveryStat;
}

/** Of the season's episodes so far, how many had what each yes or no question asks. One our results can't tell says nothing. */
async function oftenOf(seasonId: string, n: number): Promise<LobbyForm["often"]> {
  const board = await boardOf(seasonId, n);
  const plain = board.asked.map((q, i) => ({ q, id: board.asks[i]?.id })).filter((x) => x.id && !x.q.options);
  if (!plain.length) return null;
  const before = board.season.episodes.filter((e) => e.n < n && e.state === "played").map((e) => e.n);
  const nights = await Promise.all(before.map((e) => keep(`night:${seasonId}:${e}`, () => recordNight(seasonId, e), LONG_MS)));
  const out: Record<string, { yes: number; of: number }> = {};
  for (const { q, id } of plain) {
    const known = nights.flatMap((night) => rightOf(q, night) ?? []);
    if (known.length) out[id] = { yes: known.filter((r) => r.right.includes("yes")).length, of: known.length };
  }
  return Object.keys(out).length ? out : null;
}
