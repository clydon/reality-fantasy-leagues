import StateLogic from "@/lib/game/state-logic.js";
import * as Formats from "@/lib/game/formats/index.js";
import { castStats, secretEvents } from "@/lib/game/cast-stats";
import { entryShapes } from "@/lib/game/formats/rulebook-entry.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { blockLabel } from "@/lib/game/formats/rulebook-schema.js";
import { isStory } from "@/lib/game/formats/story-moments.js";
import type { LeagueState } from "@/lib/game/types";
import { sayPart, sayStat, type EveryStat, type PartRead, type VoteNight } from "@/lib/stats/every";
import { holdsOf } from "@/lib/stats/holds";
import { partRules, partsToCome } from "@/lib/game/part-rules";
import { asShown, plainRecap } from "@/lib/game/recap-text";
import { toldOf } from "@/lib/game/story-told";
import { eventOf, voteWords } from "@/new/show/record/moments";
import type { SessionUser } from "./auth-helpers";
import { pool } from "./db";
import { readStates } from "./league-states";
import type { ScoreIt } from "./score-it";
import { blocksOf, seasonFactsFor, seasonTurns, type SeasonFactsFor } from "./season-stats";
import { games } from "./show-space";
import { voteFields, votesSql } from "./vote-records";

// Castaways' Stats, one read of the season (docs/PLAN-every-stat.md; GET /api/seasons/[id]/every-stat?couch=): everything the season's
// rulebook counts, by the show's own parts in the order it runs them; who did what on which night; each night's votes; and the points of
// your own games here. The pages work every number out of it (lib/stats/every.ts), so a stat, a person and the table never disagree.
//
// The season's results as you've seen them (season-stats.ts seasonFactsFor, the facts the season's other stats count), nothing past your
// mark. What gives away a secret role is told only of someone who's left by then (cast-stats.ts secretEvents), and isn't listed until
// there is someone; a game's points are the game's own, as its sheets tell them all along (told-later.ts). A night whose results aren't in is
// said to be missing: never read as nobody having any. Not polled: read when a page opens, and after anything about results changes.

const round = (n: number) => Math.round(n * 100) / 100;

/** `asOf`: as seasonStats has it, for nobody in particular. */
export async function everyStat(user: SessionUser | null, seasonId: string, couchId: string | null, asOf = 0): Promise<EveryStat> {
  const [f, yours] = await Promise.all(user ? [seasonFactsFor(user, seasonId, couchId), yourStates(user, seasonId, couchId)] : [seasonFactsFor(null, seasonId, null, asOf), [] as Awaited<ReturnType<typeof yourStates>>]);
  const cast = castStats(f.facts, { seen: f.mark, book: f.book });
  const mark = Number.isFinite(f.mark) ? f.mark : cast.through;
  const at = new Map(cast.cast.map((c, i) => [c.name, i]));
  const byId = new Map(f.facts.castaways.map((c) => [c.id, at.get(c.name)]));
  const secret = secretEvents(StateLogic.formatOf(f.facts), f.book);
  const told = (type: string, who: number) => !secret.has(type) || cast.cast[who].out !== null;

  const did: EveryStat["did"] = [];
  const left: EveryStat["left"] = [];
  const missing: number[] = [];
  const early: number[] = [];
  const eps = new Map(f.facts.episodes.map((e) => [e.number, e]));
  const ways = waysIn(f.book);
  const wayKeys = new Set(ways.map(([key]) => key));
  // A result the facts have no event for is the season's still (season-stats.ts `decided`).
  const apart = new Map<number, [who: number, type: string, units: number][]>();
  for (const d of f.decided) {
    const type = d.applied?.eventType || d.event_type;
    const who = at.get(StateLogic.Core.findCastawayByName(f.facts, d.applied?.castawayName || d.castaway_name).castaway?.name ?? "");
    if (d.kind === "event" && type && who !== undefined) apart.set(d.episode_number, [...(apart.get(d.episode_number) ?? []), [who, type, d.units != null ? Number(d.units) : 1]]);
  }
  for (let n = 1; n <= mark; n++) {
    const ep = eps.get(n);
    if (!ep || !StateLogic.episodeHasResults(ep)) {
      missing.push(n);
      continue;
    }
    // Only who went home is in: the rest of the night is still to come.
    if (!(ep.scoringEvents ?? []).length && !apart.has(n)) early.push(n);
    const night = new Map<string, number>();
    const add = (who: number, type: string, units: number) => night.set(`${who}|${type}`, round((night.get(`${who}|${type}`) ?? 0) + units));
    for (const ev of StateLogic.ActiveRosterLogic.episodeEvents(f.facts, ep)) {
      const who = byId.get(ev.castawayId);
      // How someone left is counted from their exit, below.
      if (who === undefined || wayKeys.has(ev.type) || !told(ev.type, who)) continue;
      add(who, ev.type, ev.units ?? 1);
    }
    for (const [who, type, units] of apart.get(n) ?? []) if (!night.has(`${who}|${type}`) && !wayKeys.has(type) && told(type, who)) add(who, type, units);
    for (const x of ep.events ?? []) {
      const who = byId.get(x.castawayId);
      if (who === undefined) continue;
      left.push([n, who]);
      add(who, ways.find(([, exit]) => exit === (x.method ?? "").toLowerCase())?.[0] ?? OTHER_WAY, 1);
    }
    for (const [k, units] of night) {
      const cut = k.indexOf("|");
      did.push([n, Number(k.slice(0, cut)), k.slice(cut + 1), units]);
    }
  }
  // Nobody goes home in a story, so no night of one waits on results: what's in is what there is.
  const story = isStory(f.book.blocks);
  if (story) missing.length = early.length = 0;
  const has = new Set(did.map((d) => d[2]));
  const later = partsToCome(f.book.blocks, (await blocksOf(seasonId, mark)).phaseStarts, mark);
  const parts = partsOfSeason(f, has, later)
    .map((p) => ({ ...p, stats: p.stats.filter((s) => !secret.has(s.key) || has.has(s.key)).map((s) => (secret.has(s.key) && p.id !== "waysOut" ? { ...s, secret: true as const } : s)) }))
    .filter((p) => p.stats.length);
  const [votes, turns, words] = await Promise.all([votesIn(seasonId, mark, f.facts, did, missing, parts, at), seasonTurns(seasonId, f), story ? toldIn(seasonId, f.mark, cast.cast) : null]);
  return {
    mark,
    people: cast.cast.map((c) => ({ name: c.name, first: c.first, photo: c.photo, out: c.out, ...(c.away ? { away: c.away.map((a): [number, number] => [a.out, a.back]) } : {}), finish: c.finish ?? null })),
    parts,
    did,
    left,
    missing,
    early,
    votes,
    games: yourGames(yours, mark, at),
    turns,
    holds: holdsOf(f.book.blocks, (id) => f.book.aliases?.events?.[id] ?? id),
    ...(words ? { story: { told: words } } : {}),
  };
}

/** What the write-ups say of a story's people, from the episodes you've seen and no other. */
async function toldIn(seasonId: string, mark: number, cast: { name: string; goesBy?: string }[]) {
  const { rows } = await pool.query<{ ep: number; words: string }>(
    "SELECT number AS ep, summary AS words FROM season_episodes WHERE season_id = $1 AND number >= 1 AND number <= $2 AND summary IS NOT NULL ORDER BY number",
    [seasonId, Number.isFinite(mark) ? mark : 100_000]
  );
  return toldOf(rows.map((r) => ({ ep: r.ep, words: asShown(plainRecap(r.words), "series") })), cast);
}

/** Someone who left in a way the rulebook has no name for. */
const OTHER_WAY = "out:other";

/** Each way out the rulebook names: its moment's id in the results, and the words an exit is recorded in. */
function waysIn(book: SeasonFactsFor["book"]): [key: string, exit: string][] {
  return (book.blocks.waysOut ?? []).map((w) => [book.aliases?.events?.[w.id] ?? w.id, (book.aliases?.exits?.[w.id] ?? w.name).toLowerCase()]);
}

/** Everything the season can count, by the show's own parts in its rulebook's order, named as the Episodes tab names it
 *  (show/record/moments.ts eventOf). A part nobody decides is one too (Below Deck's charter). One that belongs to a stage you haven't come to isn't
 *  listed yet, nor a way out through it ("Cut on day one of the final", to somebody in Episode 3): nobody can have any of it (part-rules.ts). */
function partsOfSeason(f: SeasonFactsFor, has: Set<string>, later: ReturnType<typeof partsToCome>): PartRead[] {
  const { blocks, aliases } = f.book;
  const keyOf = (id: string) => aliases?.events?.[id] ?? id;
  const all = momentsFor(blocks).filter((m) => !later(m.from) || has.has(keyOf(m.id)));
  const sc = {
    shapes: entryShapes(blocks),
    labels: Object.fromEntries(all.flatMap((m) => [[m.id, m.label], [keyOf(m.id), m.label]])),
    events: aliases?.events ?? {},
    parts: partRules(blocks, aliases),
    words: { person: blocks.cast?.singular ?? "person" },
    groups: [],
    phases: (blocks.season?.phases ?? []).map((p) => p.id),
  } as unknown as ScoreIt;
  const sides = (blocks.twists ?? []).some((t) => t.type === "secretRole");
  const named = (xs: unknown) => (xs ?? []) as { id: string; name: string; decidedBy?: string; voters?: string }[];
  const parts: { id: string; seg?: string; label: string; of: typeof all; vote?: string }[] = [
    // (Where everybody came isn't a count of anything: it's the part's board, and its average place.)
    ...named(blocks.segments).map((s) => ({ id: `segment:${s.id}`, seg: s.id, label: s.name, of: all.filter((m) => m.from.segment === s.id && !m.place), ...(s.decidedBy === "vote" && s.voters === "cast" ? { vote: s.id } : {}) })),
    ...named(blocks.twists).map((t) => ({ id: `twist:${t.id}`, label: t.name, of: all.filter((m) => m.from.twist === t.id) })),
    { id: "waysOut", label: blockLabel(blocks, "waysOut") ?? "Ways out", of: all.filter((m) => m.from.wayOut) },
    { id: "finale", label: "Finale", of: all.filter((m) => m.from.finale) },
    { id: "anyTime", label: "Any time", of: all.filter((m) => m.from.custom && !m.from.segment && !m.from.twist) },
  ];
  const out = parts.map((p): PartRead => {
    const said = p.of.map((m) => ({ m, e: eventOf(sc, keyOf(m.id)) }));
    // A part's one result by the part's own name ("Won Immunity"); two kinds of winning in it, each by its whole name.
    const one = said.filter((x) => x.e.outcome).length === 1;
    // A vote that only puts people up is one nobody survives: votes got at it are said as that.
    const up = !!p.vote && sc.parts?.[p.vote]?.vote === "up";
    const nameOf = (m: (typeof all)[number]) => (up && /^received votes/i.test(m.label) ? voteWords(m, true) : m.label);
    const stats = new Map(
      said.map(({ m, e }) => {
        const bad = (m.tags ?? []).includes("danger" as never) || (typeof m.defaultPoints === "number" && m.defaultPoints < 0);
        return [keyOf(m.id), { key: keyOf(m.id), label: sayStat(e.outcome && one ? e.label : nameOf(m), p.label), full: nameOf(m), short: sayStat(m.short, p.label), ...(bad ? { bad: true as const } : {}) }] as const;
      })
    );
    const four = p.vote ? (["ZeroVotes", "SurvivedVotes", "VotedWithMajority", "VotedAgainstMajority"] as const).map((x) => p.of.find((m) => m.id === `${p.vote}${x}`)) : [];
    const [none, stayed, right, wrong] = four.map((m) => (m ? keyOf(m.id) : null));
    return { id: p.id, label: sayPart(p.id, p.label), full: p.label, stats: [...stats.values()], ...(p.vote ? { vote: { none, stayed, right, wrong, ...(up ? { up: true as const } : {}), ...(sides ? { sides: true as const } : {}) } } : {}), ...((b) => (b?.key ? { board: { kind: b.kind, key: b.key } } : {}))(p.seg ? sc.parts?.[p.seg]?.board : undefined) };
  });
  if (has.has(OTHER_WAY)) out.find((p) => p.id === "waysOut")!.stats.push({ key: OTHER_WAY, label: "Left another way", full: "Left another way", short: "Another way" });
  // A result the rulebook has no moment for (one its rules dropped since): counted still, by the format's own name for it.
  const known = new Set(out.flatMap((p) => [...p.stats.map((s) => s.key), ...(p.board ? [p.board.key] : [])]));
  const format = StateLogic.formatOf(f.facts);
  for (const type of has) {
    const label = known.has(type) ? null : format.events.find((e) => e.id === type)?.label;
    if (label) out.find((p) => p.id === "anyTime")!.stats.push({ key: type, label: sayStat(label), full: label, short: sayStat(label) });
  }
  return out;
}

/** Each night's votes from the season's research, the answers vote-records.ts reads who voted for whom from, with the count beside them: the
 *  pages often give a count without every name. */
async function votesIn(seasonId: string, mark: number, state: LeagueState, did: EveryStat["did"], missing: number[], parts: PartRead[], at: Map<string, number>): Promise<VoteNight[]> {
  const vote = parts.find((p) => p.vote)?.vote;
  if (!vote) return [];
  const nights = await ballotsIn(seasonId, mark, state, at);
  return nights
    .filter(({ ep }) => !missing.includes(ep))
    .map((v) => {
      const voted = v.out.length > 0 || did.some(([n, , type]) => n === v.ep && (type === vote.stayed || type === vote.right));
      return { ...v, known: !voted || v.against.length > 0 };
    });
}

/** Who voted for whom on each night through `mark`, as the season's research says it, whether or not the show counts votes for anything
 *  (a stat's page and the Episodes tab read it alike). `at`: each of the cast's place in the caller's own list. None for a show nobody votes on. */
export async function ballotsIn(seasonId: string, mark: number, state: LeagueState, at: Map<string, number>): Promise<Omit<VoteNight, "known">[]> {
  const format = StateLogic.formatOf(state);
  const defs = Formats.ballotsOf(format);
  if (!defs.length || mark < 1) return [];
  const { rows } = await pool.query<{ ep: number; cast: unknown }>(
    `SELECT er.episode_number AS ep, ${votesSql("er.payload", "$3")} AS cast FROM episode_research er JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number
      WHERE ss.id = $1 AND er.source = 'combined' AND er.episode_number <= $2`,
    [seasonId, mark, voteFields(format, defs)]
  );
  const by = new Map(rows.map((r) => [Number(r.ep), Array.isArray(r.cast) ? (r.cast as Record<string, unknown>[]) : []]));
  const known = new Map<string, number | null>();
  const whoIs = (n: unknown): number | null => {
    if (typeof n !== "string" || !n.trim()) return null;
    if (!known.has(n)) known.set(n, at.get(StateLogic.Core.findCastawayByName(state, n).castaway?.name ?? "") ?? null);
    return known.get(n)!;
  };
  const exits = new Set(defs.flatMap((d) => d.exitMethods.map((x) => x.toLowerCase())));
  const seat = new Map(state.castaways.map((c) => [c.id, at.get(c.name)]));
  return Array.from({ length: mark }, (_, i) => i + 1)
    .map((ep) => {
      const against = new Map<number, number>();
      const wrote: [number, number][] = [];
      for (const c of by.get(ep) ?? []) {
        const who = whoIs(c.name);
        if (who === null) continue;
        for (const d of defs) {
          const n = d.count ? Number(c[d.count]) : 0;
          if (n > 0) against.set(who, (against.get(who) ?? 0) + n);
          for (const t of [c[d.key]].flat()) {
            const to = whoIs(t);
            if (to !== null && to !== who) wrote.push([who, to]);
          }
        }
      }
      const out = (state.episodes.find((e) => e.number === ep)?.events ?? []).filter((x) => exits.has((x.method ?? "").toLowerCase())).flatMap((x) => seat.get(x.castawayId) ?? []);
      return { ep, against: [...against], wrote, out };
    });
}

/** Your own games here, each with its state (read only). */
async function yourStates(user: SessionUser, seasonId: string, couchId: string | null) {
  const here = (await games(user.id, couchId ? { couchIds: [couchId], seasonId } : { mine: true, seasonId })).filter((g) => g.yourRole);
  const states = await readStates(here.map((g) => g.leagueId));
  return here.map((g) => ({ g, s: states.get(g.leagueId) }));
}

/** The points of those that score by moments, a night at a time, as each game scores them; only the episodes it plays. */
function yourGames(yours: Awaited<ReturnType<typeof yourStates>>, mark: number, at: Map<string, number>): EveryStat["games"] {
  return yours.flatMap(({ g, s }) => {
    if (!s || StateLogic.piecesOf(s).scores !== "moments" || StateLogic.StatsLogic.on(s)) return [];
    const [from, to] = [StateLogic.startEpisode(s) ?? 1, StateLogic.endEpisode(s) ?? Infinity];
    const who = new Map(s.castaways.map((c) => [c.id, at.get(c.name)]));
    const nights: EveryStat["games"][number]["nights"] = [];
    for (const e of s.episodes) {
      if (e.number > mark || e.number < from || e.number > to || !StateLogic.episodeHasResults(e)) continue;
      const points = new Map<number, number>();
      for (const ev of StateLogic.ActiveRosterLogic.episodeEvents(s, e)) {
        const p = who.get(ev.castawayId);
        if (p === undefined) continue;
        points.set(p, round((points.get(p) ?? 0) + StateLogic.ActiveRosterLogic.eventPoints(s, ev, e.number)));
      }
      for (const [p, v] of points) if (v) nights.push([e.number, p, v]);
    }
    return [{ id: g.leagueId, name: g.name, nights }];
  });
}
