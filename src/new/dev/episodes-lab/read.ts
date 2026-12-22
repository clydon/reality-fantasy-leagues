import StateLogic from "@/lib/game/state-logic.js";
import { publicMediaSrc } from "@/lib/game/selectors";
import type { LeagueState } from "@/lib/game/types";
import type { SessionUser } from "@/lib/server/auth-helpers";
import { HttpError, pool } from "@/lib/server/db";
import { secretEvents } from "@/lib/game/cast-stats";
import { seasonFactsFor } from "@/lib/server/season-stats";
import { leagueStates } from "@/lib/server/league-states";
import { seenThrough } from "@/lib/server/guard";
import { games } from "@/lib/server/show-space";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import * as Formats from "@/lib/game/formats/index.js";
import { blockLabel } from "@/lib/game/formats/rulebook-schema.js";

// The Episodes lab's own reads (docs/design-round/episodes-*.md), development only: each result up to your mark with the pages that
// reported it, who started whom each episode in the couch's games scored by moments, and what a fix would do to every total. The last is
// the real scoring (computeScores) on a copy of each game's state, before and after; nothing is written. The build does the same through
// community-results.ts tryResults, which settles on the real tables and rolls back.

export interface Fact {
  id: string;
  ep: number;
  kind: "event" | "elimination" | "group";
  name: string;
  /** The event's id, or "" for a way out or a new group (its name is `method`). */
  type: string;
  method: string | null;
  /** The pages that reported it. */
  sources: string[];
}
export interface LabGame {
  id: string;
  name: string;
  /** Its seats, you first. */
  seats: { id: string; name: string; you: boolean }[];
  /** Each episode's points as this game scores them: [name, type, points]. */
  points: Record<number, [string, string, number][]>;
  /** Who each seat started, by episode and seat. */
  lineups: Record<number, Record<string, string[]>>;
}
/** One thing the season's rulebook counts, whether or not anyone has it yet. */
export interface BookStat {
  id: string;
  /** The rulebook's whole sentence. */
  label: string;
  short: string;
  /** It gives away a secret role, so it's only told of people who've left. */
  secret: boolean;
}
/** A part of the show and what it counts, in the order the rulebook runs them. */
export interface BookPart {
  id: string;
  label: string;
  stats: BookStat[];
  /** The show's vote: its four counts by what they are (who got none, who got some and stayed, with and against the majority). */
  vote?: { none: string; stayed: string; right: string; wrong: string };
}
/** One night's votes, up to your mark: how many against each person, and who wrote down whom where the pages say. */
export interface VoteNight {
  ep: number;
  /** Someone was voted out (or could have been) and the votes are in: never read an absent one as nobody getting any. */
  known: boolean;
  against: Record<string, number>;
  wrote: [string, string][];
  /** Whoever left by the vote (never someone murdered or who quit the same night). */
  out: string[];
}
export interface SeasonRecord {
  mark: number;
  parts: BookPart[];
  votes: VoteNight[];
  facts: Fact[];
  photos: Record<string, string | null>;
  games: LabGame[];
}
export interface Change {
  name: string;
  type: string;
}
export interface WhatIf {
  games: { id: string; name: string; players: { name: string; you: boolean; delta: number }[] }[];
  /** Whose place it changes, in any game, said even when it's nobody's. */
  places: { game: string; name: string; you: boolean; from: number; to: number }[];
}

const byMoments = (s: LeagueState) => StateLogic.piecesOf(s).scores === "moments";
const round = (n: number) => Math.round(n * 100) / 100;

async function couchGames(user: SessionUser, seasonId: string, couchId: string | null) {
  if (!couchId) return [];
  const here = await games(user.id, { couchIds: [couchId], seasonId });
  const states = await leagueStates(here.map((g) => g.leagueId));
  const { rows: seats } = await pool.query<{ league_id: string; player_id: string }>("SELECT league_id, player_id FROM league_memberships WHERE user_id = $1 AND player_id IS NOT NULL", [user.id]);
  return here.flatMap((g) => {
    const state = states.get(g.leagueId);
    const seat = seats.find((s) => s.league_id === g.leagueId)?.player_id ?? null;
    return state && seat && byMoments(state) ? [{ id: g.leagueId, name: g.name, state, seat }] : [];
  });
}

export async function seasonRecord(user: SessionUser, seasonId: string, couchId: string | null): Promise<SeasonRecord> {
  const mark = Math.min(99, await seenThrough(user.id, seasonId));
  const [{ rows }, { rows: cast }, mine, view] = await Promise.all([
    pool.query(
      `SELECT id, episode_number AS ep, kind, castaway_name AS name, COALESCE(event_type, '') AS type, method, sources FROM season_decisions
        WHERE season_id = $1 AND status = 'accepted' AND kind IN ('event', 'elimination', 'group', 'exiled') AND episode_number <= $2 ORDER BY episode_number, created_at, id`,
      [seasonId, mark]
    ),
    pool.query("SELECT name, photo_url FROM season_cast WHERE season_id = $1", [seasonId]),
    couchGames(user, seasonId, couchId),
    seasonFactsFor(user, seasonId, couchId),
  ]);
  // A result that gives away a secret role (the Traitors) only once they've left, as the season's stats tell it.
  const secret = secretEvents(StateLogic.formatOf(view.facts), view.book);
  const left = new Set(rows.filter((r) => r.kind === "elimination").map((r) => r.name));
  const keyOf = (id: string) => view.book.aliases?.events?.[id] ?? id;
  // Exile is its own kind of result; its moment is the rulebook's.
  const exile = momentsFor(view.book.blocks).find((x) => x.exile);
  for (const r of rows) if (r.kind === "exiled") Object.assign(r, { kind: "event", type: exile ? keyOf(exile.id) : "exiled" });
  const seen = new Set(rows.filter((r) => !secret.has(r.type) || left.has(r.name)).map((r) => r.type));
  const parts = partsOfSeason(view.book.blocks, keyOf).map((p) => ({
    ...p,
    // A secret nobody's been told yet isn't "nobody": it isn't listed.
    stats: p.stats.filter((s) => !secret.has(s.id) || seen.has(s.id)).map((s) => ({ ...s, secret: secret.has(s.id) })),
  }));
  return {
    mark,
    parts,
    votes: await votesOfSeason(seasonId, mark, view.facts, rows, parts),
    facts: rows.filter((r) => !secret.has(r.type) || left.has(r.name)).map((r) => ({ ...r, sources: Array.isArray(r.sources) ? r.sources : [] })),
    photos: Object.fromEntries(cast.map((c) => [c.name, publicMediaSrc(c.photo_url)])),
    games: mine.map(({ id, name, state, seat }) => {
      const nameOf = new Map(state.castaways.map((c) => [c.id, c.name]));
      const eps = state.episodes.filter((e) => e.number <= mark);
      return {
        id,
        name,
        seats: state.players.map((p) => ({ id: p.id, name: p.name, you: p.id === seat })).sort((a, b) => Number(b.you) - Number(a.you)),
        points: Object.fromEntries(
          eps.map((e) => [e.number, StateLogic.ActiveRosterLogic.episodeEvents(state, e).map((ev) => [nameOf.get(ev.castawayId) ?? "", ev.type, round(StateLogic.ActiveRosterLogic.eventPoints(state, ev, e.number))] as [string, string, number])])
        ),
        lineups: Object.fromEntries(eps.map((e) => [e.number, Object.fromEntries(state.players.map((p) => [p.id, StateLogic.ActiveRosterLogic.lineupFor(state, e.id, p.id).map((c) => nameOf.get(c) ?? "")]))])),
      };
    }),
  };
}

/** Everything the season can count, by the show's own parts in the rulebook's order, its vote's four marked. (stats/show.ts showChips leaves out
 *  a part nobody decides, so today's table has none of Below Deck's charter.) */
function partsOfSeason(blocks: Parameters<typeof momentsFor>[0], keyOf: (id: string) => string): BookPart[] {
  const ids = momentsFor(blocks);
  const named = (xs: unknown) => (xs ?? []) as { id: string; name: string }[];
  const parts = [
    ...named(blocks.segments).map((s) => ({ key: `segment:${s.id}`, label: s.name, of: ids.filter((x) => x.from.segment === s.id) })),
    ...named(blocks.twists).map((t) => ({ key: `twist:${t.id}`, label: t.name, of: ids.filter((x) => x.from.twist === t.id) })),
    { key: "waysOut", label: blockLabel(blocks, "waysOut") ?? "Ways out", of: ids.filter((x) => x.from.wayOut) },
    { key: "finale", label: "Finale", of: ids.filter((x) => x.from.finale) },
    { key: "anyTime", label: "Any time", of: ids.filter((x) => x.from.custom && !x.from.segment && !x.from.twist) },
  ].filter((p) => p.of.length);
  return parts.map((c) => {
    const seg = c.key.startsWith("segment:") ? c.key.slice(8) : null;
    const four = seg ? (["ZeroVotes", "SurvivedVotes", "VotedWithMajority", "VotedAgainstMajority"] as const).map((x) => ids.find((i) => i.id === `${seg}${x}`)?.id) : [];
    const [none, stayed, right, wrong] = four.map((x) => (x ? keyOf(x) : ""));
    const stats = [...new Map(c.of.map((x) => [keyOf(x.id), { id: keyOf(x.id), label: x.label, short: x.short, secret: false }])).values()];
    return { id: c.key, label: c.label, stats, ...(four.length && four.every(Boolean) ? { vote: { none, stayed, right, wrong } } : {}) };
  });
}

/** Each episode's votes from the season's research, the way vote-records.ts reads who voted for whom, with the count beside it: the pages often
 *  give a count without every name. Only episodes up to `mark`. */
async function votesOfSeason(seasonId: string, mark: number, state: LeagueState, rows: { ep: number; kind: string; name: string; type: string; method: string | null }[], parts: BookPart[]): Promise<VoteNight[]> {
  const defs = Formats.votesOf(StateLogic.formatOf(state));
  const four = parts.find((p) => p.vote)?.vote;
  if (!defs.length || !four) return [];
  const { rows: said } = await pool.query(
    `SELECT er.episode_number AS ep, er.payload->'castaways' AS cast FROM episode_research er JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number
      WHERE ss.id = $1 AND er.source = 'combined' AND er.episode_number <= $2`,
    [seasonId, mark]
  );
  const by = new Map(said.map((r) => [Number(r.ep), Array.isArray(r.cast) ? (r.cast as Record<string, unknown>[]) : []]));
  const nameOf = (n: unknown) => (typeof n === "string" && n.trim() ? (StateLogic.Core.findCastawayByName(state, n).castaway?.name ?? null) : null);
  const exits = new Set(defs.flatMap((d) => d.exitMethods.map((x) => x.toLowerCase())));
  return Array.from({ length: mark }, (_, i) => i + 1).map((ep) => {
    const against: Record<string, number> = {};
    const wrote: [string, string][] = [];
    for (const c of by.get(ep) ?? []) {
      const who = nameOf(c.name);
      if (!who) continue;
      for (const d of defs) {
        const n = d.count ? Number(c[d.count]) : 0;
        if (n > 0) against[who] = (against[who] ?? 0) + n;
        for (const t of [c[d.key]].flat()) {
          const to = nameOf(t);
          if (to && to !== who) wrote.push([who, to]);
        }
      }
    }
    const here = rows.filter((r) => r.ep === ep);
    const out = here.filter((r) => r.kind === "elimination" && exits.has((r.method ?? "").toLowerCase())).map((r) => r.name);
    const voted = out.length > 0 || here.some((r) => r.type === four.stayed || r.type === four.right);
    return { ep, known: !voted || Object.keys(against).length > 0, against, wrote, out };
  });
}

/** What taking results out and putting others in would do to each player's total, in every game of yours here scored by moments. */
export async function whatIf(user: SessionUser, seasonId: string, couchId: string | null, body: { ep?: unknown; out?: unknown; in?: unknown; without?: unknown }): Promise<WhatIf> {
  const ep = Number(body.ep);
  if (!Number.isInteger(ep) || ep < 1 || ep > (await seenThrough(user.id, seasonId))) throw new HttpError(403, "You haven't seen that episode");
  const list = (v: unknown): Change[] => (Array.isArray(v) ? v.filter((x) => x && typeof x.name === "string" && typeof x.type === "string") : []);
  const [out, add] = [list(body.out), list(body.in)];
  // A case that shows an episode as it first was (Ep 6 before Dina's win) is priced from there.
  const without = list(body.without);
  const placeOf = (t: Map<string, number>, id: string) => 1 + [...t.values()].filter((v) => v > (t.get(id) ?? 0)).length;
  const totals = (s: LeagueState) => new Map((StateLogic.computeScores(s) as { playerId: string; total: number }[]).map((r) => [r.playerId, Number(r.total)]));
  const done = (await couchGames(user, seasonId, couchId))
      .map(({ id, name, state, seat }) => {
        const idOf = new Map(state.castaways.map((c) => [c.name, c.id]));
        const priced = (gone: Change[], put: Change[]) => {
          const s = structuredClone(state);
          const e = s.episodes.find((x) => x.number === ep);
          if (e) {
            const events = (e.scoringEvents ?? []) as { id: string; type: string; castawayId: string }[];
            // Who left (a change typed "out:<how>"): the episode's own exits, as its games score them.
            const exits = (e.events ?? []) as { id: string; castawayId: string; method: string }[];
            for (const o of gone) {
              if (o.type.startsWith("out:")) {
                const i = exits.findIndex((x) => x.castawayId === idOf.get(o.name));
                if (i >= 0) exits.splice(i, 1);
                continue;
              }
              const i = events.findIndex((x) => x.type === o.type && x.castawayId === idOf.get(o.name));
              if (i >= 0) events.splice(i, 1);
            }
            for (const a of put)
              if (idOf.get(a.name) && a.type.startsWith("out:")) exits.push({ id: `lab_out_${idOf.get(a.name)}`, castawayId: idOf.get(a.name)!, method: a.type.slice(4) });
              else if (idOf.get(a.name)) events.push({ id: `lab_${a.type}_${idOf.get(a.name)}`, type: a.type, castawayId: idOf.get(a.name)! });
            e.scoringEvents = events as never;
            e.events = exits as never;
          }
          return totals(s);
        };
        const was = priced(without, []);
        const now = priced([...without, ...out], add);
        return {
          id,
          name,
          places: state.players.map((p) => ({ game: name, name: p.name, you: p.id === seat, from: placeOf(was, p.id), to: placeOf(now, p.id) })).filter((p) => p.from !== p.to),
          players: state.players
            .map((p) => ({ name: p.name, you: p.id === seat, delta: round((now.get(p.id) ?? 0) - (was.get(p.id) ?? 0)) }))
            .filter((p) => p.delta)
            .sort((a, b) => Number(b.you) - Number(a.you) || b.delta - a.delta),
        };
      });
  return {
    games: done.filter((g) => g.players.length).map(({ id, name, players }) => ({ id, name, players })),
    places: done.flatMap((g) => g.places),
  };
}
