import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { pool } from "./db";
import { lateOf, markOver, type LateJoin } from "./season-games";

// Which of your games could still have a question open to you, told without reading any of them in full. The home (/api/me/home) asks
// each for its questions (answers.ts questionMoves), and it asked every game anyone had ever joined, every time: each single-game call
// on a sport that finished weeks ago was read and scored again on every open of the app (docs/HOSTING.md, 2026-12-17).
//
// The rule is the engine's own (AnswerLogic.closed): once a game is over nothing in it is open, except to someone catching up in a game
// at their own pace. A show's results are in the game's state. A sport's aren't (its finals are stamped on a read: sports/score.ts), so
// its last episode's games are looked up: each is over as score.ts statusOf has it, final with its counts kept, or called off.

interface Asked {
  leagueId: string;
  seasonId: string | null;
  span: { from: number; to: number } | null;
}

/** Whether nothing's left to answer in a game, for a seat whose mark there is `mark` (null: they see everything as it comes). `resultsIn`:
 *  a sport's last episode's games are all over. */
export function nothingLeft(state: LeagueState, o: { mark: number | null; to: number | null; resultsIn: boolean }): boolean {
  return nothingLeftOf({ over: () => !!StateLogic.gameOver(state), ownPace: () => !!StateLogic.GhostLogic.ownPace(state) }, o);
}

/** nothingLeft over what a game says of itself: whether it's over and whether it's played at your own pace (each asked only as needed). */
function nothingLeftOf(g: { over: () => boolean; ownPace: () => boolean }, o: { mark: number | null; to: number | null; resultsIn: boolean }): boolean {
  if (!g.over() && !o.resultsIn) return false;
  if (!g.ownPace()) return true;
  // At your own pace it's open until you've watched it. Someone with no mark is read in full, as before: that read is what settles where
  // they are once the results are in (GhostLogic.settlePace).
  return o.to !== null && o.mark !== null && o.mark >= o.to;
}

/** What stillAsking reads of a game, from its state (below) or its card (home-cards.ts, cards.ts HomeList `ask`), so both reads decide
 *  one way (BACKLOG 506). `has`: whether there's a state or a card to read at all (none: the game is kept in, read in full). */
export interface AskRead<G> {
  has: (g: G) => boolean;
  /** Going back over a season (RevealLogic.isCatchingUp): its own clock, so a sport's end isn't looked up. */
  replay: (g: G) => boolean;
  /** The late join of the seat asked about (undefined: it can't say for that seat, so the game is kept in). */
  late: (g: G, playerId: string) => LateJoin | null | undefined;
  over: (g: G) => boolean;
  ownPace: (g: G) => boolean;
}

/** What a game's state says of itself, for stillAsking. */
export const askOfState = (state: LeagueState) => ({
  replay: () => !!StateLogic.RevealLogic.isCatchingUp(state),
  late: (playerId: string) => lateOf(state, playerId),
  over: () => !!StateLogic.gameOver(state),
  ownPace: () => !!StateLogic.GhostLogic.ownPace(state),
});

/** The games to ask for their questions. `seen`: how far you've seen each season (the home's own read). Any doubt, or a failed look, keeps
 *  the game in: it's read in full as it always was. */
export function stillAsking<G extends Asked>(userId: string, games: G[], states: Map<string, LeagueState>, seen: Promise<(readonly [string, number])[]>): Promise<G[]> {
  const of = (g: G) => askOfState(states.get(g.leagueId)!);
  return stillAskingOf(userId, games, { has: (g) => states.has(g.leagueId), replay: (g) => of(g).replay(), late: (g, id) => of(g).late(id), over: (g) => of(g).over(), ownPace: (g) => of(g).ownPace() }, seen);
}

/** stillAsking over what each game says of itself (AskRead). */
export async function stillAskingOf<G extends Asked>(userId: string, games: G[], read: AskRead<G>, seen: Promise<(readonly [string, number])[]>): Promise<G[]> {
  try {
    // A sport's game's end, and whether every game of that episode is over. A league going back over a season (revealedThroughEpisode)
    // has its own clock.
    const ends = games.filter((g) => g.seasonId && g.span && read.has(g) && !read.replay(g));
    const [overRead, seatRead, seenRead] = await Promise.all([
      ends.length
        ? pool.query(
            `SELECT g.league_id
               FROM unnest($1::uuid[], $2::uuid[], $3::int[]) AS g(league_id, season_id, episode)
              WHERE EXISTS (SELECT 1 FROM season_events e WHERE e.season_id = g.season_id AND e.episode = g.episode)
                AND NOT EXISTS (
                  SELECT 1 FROM season_events e
                    LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
                   WHERE e.season_id = g.season_id AND e.episode = g.episode
                     AND (NOT COALESCE((f.final AND f.lines IS NOT NULL) OR (NOT f.final AND f.state = 'post'), false)
                          -- A race weekend's earlier session is settled on its last.
                          OR EXISTS (SELECT 1 FROM season_events x WHERE x.season_id = e.season_id AND x.provider = e.provider AND x.league = e.league
                                      AND x.event_id = e.event_id AND x.episode > e.episode)))`,
            [ends.map((g) => g.leagueId), ends.map((g) => g.seasonId), ends.map((g) => g.span!.to)]
          )
        : { rows: [] },
      pool.query("SELECT league_id, player_id, results_seen_through FROM league_memberships WHERE user_id = $1 AND player_id IS NOT NULL", [userId]),
      seen,
    ]);
    const over = new Set(overRead.rows.map((r) => r.league_id as string));
    const seats = new Map(seatRead.rows.map((r) => [r.league_id as string, { playerId: r.player_id as string, marked: r.results_seen_through as number | null }]));
    const seenOn = new Map(seenRead);
    return games.filter((g) => {
      const seat = seats.get(g.leagueId);
      const through = g.seasonId ? seenOn.get(g.seasonId) : undefined;
      if (!read.has(g) || !seat || through === undefined) return true;
      const late = read.late(g, seat.playerId);
      if (late === undefined) return true;
      const mark = markOver(late, seat, through);
      return !nothingLeftOf({ over: () => read.over(g), ownPace: () => read.ownPace(g) }, { mark, to: g.span?.to ?? null, resultsIn: over.has(g.leagueId) });
    });
  } catch (e) {
    console.error("[still-asking]", e);
    return games;
  }
}
