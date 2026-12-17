import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { pool } from "./db";
import { markFor } from "./season-games";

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
  if (!StateLogic.gameOver(state) && !o.resultsIn) return false;
  if (!StateLogic.GhostLogic.ownPace(state)) return true;
  // At your own pace it's open until you've watched it. Someone with no mark is read in full, as before: that read is what settles where
  // they are once the results are in (GhostLogic.settlePace).
  return o.to !== null && o.mark !== null && o.mark >= o.to;
}

/** The games to ask for their questions. `seen`: how far you've seen each season (the home's own read). Any doubt, or a failed look, keeps
 *  the game in: it's read in full as it always was. */
export async function stillAsking<G extends Asked>(userId: string, games: G[], states: Map<string, LeagueState>, seen: Promise<(readonly [string, number])[]>): Promise<G[]> {
  try {
    // A sport's game's end, and whether every game of that episode is over. A league going back over a season (revealedThroughEpisode)
    // has its own clock.
    const ends = games.filter((g) => g.seasonId && g.span && states.has(g.leagueId) && !StateLogic.RevealLogic.isCatchingUp(states.get(g.leagueId)!));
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
      const state = states.get(g.leagueId);
      const seat = seats.get(g.leagueId);
      const through = g.seasonId ? seenOn.get(g.seasonId) : undefined;
      if (!state || !seat || through === undefined) return true;
      return !nothingLeft(state, { mark: markFor(state, seat, through), to: g.span?.to ?? null, resultsIn: over.has(g.leagueId) });
    });
  } catch (e) {
    console.error("[still-asking]", e);
    return games;
  }
}
