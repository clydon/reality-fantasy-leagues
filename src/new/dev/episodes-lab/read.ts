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
export interface SeasonRecord {
  mark: number;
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
        WHERE season_id = $1 AND status = 'accepted' AND kind IN ('event', 'elimination', 'group') AND episode_number <= $2 ORDER BY episode_number, created_at, id`,
      [seasonId, mark]
    ),
    pool.query("SELECT name, photo_url FROM season_cast WHERE season_id = $1", [seasonId]),
    couchGames(user, seasonId, couchId),
    seasonFactsFor(user, seasonId, couchId),
  ]);
  // A result that gives away a secret role (the Traitors) only once they've left, as the season's stats tell it.
  const secret = secretEvents(StateLogic.formatOf(view.facts), view.book);
  const left = new Set(rows.filter((r) => r.kind === "elimination").map((r) => r.name));
  return {
    mark,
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
