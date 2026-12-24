import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { pool } from "../db";
import { leagueStates } from "../league-states";
import { pickOn } from "@/lib/sports/week-pick";

// The games you play, by their provider's ids (docs/PLAN-sports-couch.md A1, the hub's scores strip): each linked game of a sports
// season one of your games is on, from two days back to two weeks on, inside that game's span (a Pick'em on one game is that game,
// never its season's others), with your pick on it when you've made one: the side your answer names (a team's id, as a sports
// Pick'em asks it: answers.ts factFaces). Three small reads, no state written; the strip reads it once a hub load.

export interface MyGame {
  league: string;
  event: string;
  seasonId: string;
  episode: number;
  leagueId: string;
  /** The game's name ("Pick'em · Week 13"). */
  name: string;
  /** The side you picked (its team id), when an answer of yours on this game names one of its teams (a week's Pick'em: its pick for
   *  this game). */
  pick: string | null;
  /** How many games the game's part this is in holds: 1 for a game on one game, a week's for a week's Pick'em (one move for all of
   *  them, never a move a game: the user, 2026-12-06). */
  games: number;
}

/** Not a call (Make a game step 5; BACKLOG 308): a moment of a game's watch along, never one of your games on it (show-space.ts
 *  games' liveCall says the same). */
const NOT_A_CALL = `COALESCE(COALESCE(l.settings->'game'->'ask', l.settings->'questions')->0->'settle'->>'take', '') <> 'call' AND NOT (COALESCE(l.settings->'make'->>'prompt', '') = 'true')`;

export async function myGames(userId: string): Promise<MyGame[]> {
  const { rows } = await pool.query(
    `SELECT e.league, e.event_id, ss.id AS season_id, e.episode, l.id AS league_id, l.name, m.player_id, e.teams
       FROM league_memberships m
       JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
       ${LEAGUE_SEASON_JOIN}
       JOIN season_events e ON e.season_id = ss.id
      WHERE m.user_id = $1 AND e.starts_at > now() - interval '2 days' AND e.starts_at < now() + interval '15 days' AND ${NOT_A_CALL}`,
    [userId]
  );
  // Each league's state once (hashed, kept in the function: league-states.ts), never a copy on every event row: a season of games is
  // dozens of rows, and a state hundreds of KB (BACKLOG 475: production spent 1.5 s on this read, 3 s on the times).
  const states = await leagueStates(rows.map((r) => r.league_id as string));
  // Inside each game's span, and never an archived one.
  const inSpan = rows.filter((r) => {
    const state = states.get(r.league_id as string) as (LeagueState & { settings?: { archivedAt?: string | null } }) | undefined;
    if (!state || state.settings?.archivedAt) return false;
    const from = StateLogic.startEpisode(state);
    const to = StateLogic.endEpisode(state);
    return (from == null || r.episode >= from) && (to == null || r.episode <= to);
  });
  const picks = new Map<string, unknown[]>();
  if (inSpan.length) {
    const { rows: answers } = await pool.query(
      `SELECT a.league_id, a.episode, a.answer FROM game_answers a
         JOIN unnest($1::uuid[], $2::text[], $3::int[]) AS w(league_id, player_id, episode)
           ON a.league_id = w.league_id AND a.player_id = w.player_id AND a.episode = w.episode`,
      [inSpan.map((r) => r.league_id), inSpan.map((r) => r.player_id), inSpan.map((r) => r.episode)]
    );
    for (const a of answers) {
      const k = `${a.league_id}|${a.episode}`;
      picks.set(k, [...(picks.get(k) ?? []), a.answer]);
    }
  }
  const out = new Map<string, MyGame>();
  const games = new Map<string, number>();
  for (const r of inSpan) games.set(`${r.league_id}|${r.episode}`, (games.get(`${r.league_id}|${r.episode}`) ?? 0) + 1);
  const sheets = new Map<string, boolean>();
  const isSheet = (id: string) => {
    if (!sheets.has(id)) {
      const s = (states.get(id) as { settings?: { game?: { ask?: { each?: string }[] }; questions?: { each?: string }[] } } | undefined)?.settings;
      sheets.set(id, (s?.game?.ask ?? s?.questions ?? []).some((q) => q?.each === "game"));
    }
    return sheets.get(id)!;
  };
  for (const r of inSpan) {
    const teams = new Set<string>((Array.isArray(r.teams) ? r.teams : []).map((t: { id?: unknown }) => String(t?.id ?? "")).filter(Boolean));
    // An answer about each game is { event: side }: this game's pick (a week's Pick'em); any other, the side it names.
    const named = pickOn(picks.get(`${r.league_id}|${r.episode}`) ?? [], r.event_id, teams);
    const had = out.get(r.event_id);
    const n = games.get(`${r.league_id}|${r.episode}`) ?? 1;
    // One row a game: the first game of yours on it, with a pick if any of them has one; with none, the week's sheet that asks about it before a season
    // league or a team's own Pick'em that has it too (taken for the sheet, the couch's picks were missing from its card).
    if (!had) out.set(r.event_id, { league: r.league, event: r.event_id, seasonId: r.season_id, episode: r.episode, leagueId: r.league_id, name: r.name, pick: named, games: n });
    else if (!had.pick && (named || (n > 1 && isSheet(r.league_id) && !(had.games > 1 && isSheet(had.leagueId))))) Object.assign(had, { pick: named, leagueId: r.league_id, seasonId: r.season_id, episode: r.episode, name: r.name, games: n });
  }
  return [...out.values()];
}

/** When each sports game of yours is played (docs/design-round/couch-quiet-journey.md: a league's Your games grouped Live now, Coming
 *  up and Finished, the way the contest apps group theirs). Inside each game's span: the games of it on now, its next start, and
 *  whether it's over (nothing on, nothing to come). */
export interface GameTimes {
  leagueId: string;
  league: string;
  /** Its games on now (begun, not final): their provider ids. */
  live: string[];
  /** Its next game's start (ISO), else null. */
  next: string | null;
  /** Nothing on and nothing to come. */
  ended: boolean;
  /** The one game it's on (its provider id) when it's on one, so a league's pages put it on that matchup (round 22c); null for a
   *  game over several (a week's Pick'em, a team's season): a longer game. */
  event: string | null;
  /** When that one game starts (ISO), begun or not (Games' row keeps it a while after); absent in a read a phone kept from before. */
  at?: string | null;
  /** When the latest of its games to have begun did (ISO), over or not: what Games' row goes by, since a card that went as its last game ended
   *  would say so to somebody holding the score; absent in a read a phone kept from before. */
  last?: string | null;
  /** How many games it's on, inside its span. */
  games: number;
}

/** A game begun this long ago with no word from the provider still counts as on (a long game's length, overtime and all). */
const ON_FOR_MS = 4.5 * 3600_000;

export async function myGameTimes(userId: string, now = new Date()): Promise<GameTimes[]> {
  const { rows } = await pool.query(
    `SELECT l.id AS league_id, e.league, e.episode, e.event_id, e.starts_at, f.state AS ev_state, COALESCE(f.final, false) AS final
       FROM league_memberships m
       JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
       ${LEAGUE_SEASON_JOIN}
       JOIN season_events e ON e.season_id = ss.id
       LEFT JOIN sports_events f ON f.league = e.league AND f.event_id = e.event_id
      WHERE m.user_id = $1 AND s.kind = 'sport' AND l.settings->>'archivedAt' IS NULL AND ${NOT_A_CALL}`,
    [userId]
  );
  const states = await leagueStates(rows.map((r) => r.league_id as string));
  const t = now.getTime();
  const out = new Map<string, GameTimes>();
  const eventsOf = new Map<string, Set<string>>();
  for (const r of rows) {
    const state = states.get(r.league_id as string);
    if (!state) continue;
    const from = StateLogic.startEpisode(state);
    const to = StateLogic.endEpisode(state);
    const g = out.get(r.league_id) ?? { leagueId: r.league_id as string, league: r.league as string, live: [], next: null, ended: true, event: null, at: null, last: null, games: 0 };
    out.set(r.league_id, g);
    if ((from != null && r.episode < from) || (to != null && r.episode > to) || !r.starts_at) continue;
    // Distinct games: an episode's game may be linked once a part (Make a game's halves and quarters).
    const seen = eventsOf.get(r.league_id) ?? new Set<string>();
    eventsOf.set(r.league_id, seen);
    if (!seen.has(r.event_id)) {
      seen.add(r.event_id);
      g.games = seen.size;
      g.event = seen.size === 1 ? (r.event_id as string) : null;
    }
    const at = new Date(r.starts_at).getTime();
    if (!g.event) g.at = null;
    else if (!g.at || at < Date.parse(g.at)) g.at = new Date(at).toISOString();
    if (at > t) {
      if (!g.next || at < Date.parse(g.next)) g.next = new Date(at).toISOString();
    } else {
      if (!g.last || at > Date.parse(g.last)) g.last = new Date(at).toISOString();
      if (!r.final && r.ev_state !== "post" && (r.ev_state === "in" || t - at < ON_FOR_MS)) g.live.push(r.event_id as string);
    }
  }
  for (const g of out.values()) g.ended = !g.live.length && !g.next;
  return [...out.values()];
}

/** A sports season a game of yours or of your couches' is on, and its league ("football/nfl"). */
export interface SportSeason {
  seasonId: string;
  league: string;
}

/**
 * The sports seasons your games and your couches' games are on, each with its league (docs/PLAN-sports-couch.md A2: a league's card
 * in Your shows says what the couch has going in that league, so it needs to know which of the couch's games are in it). One small
 * read: your memberships and your couches' games, joined to their seasons' shows.
 */
export async function mySportSeasons(userId: string): Promise<SportSeason[]> {
  const { rows } = await pool.query(
    `SELECT DISTINCT ss.id AS season_id, s.sports_league
       FROM leagues l
       ${LEAGUE_SEASON_JOIN}
      WHERE l.deleted_at IS NULL AND l.settings->>'archivedAt' IS NULL AND s.kind = 'sport' AND s.sports_league IS NOT NULL AND ${NOT_A_CALL}
        AND (l.id IN (SELECT league_id FROM league_memberships WHERE user_id = $1)
             OR l.couch_id IN (SELECT couch_id FROM couch_members WHERE user_id = $1))`,
    [userId]
  );
  // shows.sports_league is the provider's tag ("espn:football/nfl"): the league is its path.
  return rows.map((r) => ({ seasonId: r.season_id as string, league: String(r.sports_league).replace(/^[a-z]+:/, "") }));
}
