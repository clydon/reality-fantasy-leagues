import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { pool } from "./db";
import { LEAGUE_SEASON_JOIN } from "./league-season";

// What each of a show's moments is worth to somebody, for the card a face opens in the watch along (src/new/watch/score.tsx): by the points of a game of theirs that counts moments, the one they've had longest, and
// where they've none by the show's own. A number to say beside "Won Immunity"; what a result really does to each of their games is live-games.ts's.

const most = (v: unknown): number => (v && typeof v === "object" ? Math.max(0, ...Object.values(v).map(Number).filter(Number.isFinite)) : Number(v) || 0);

export async function worthFor(userId: string, seasonId: string, n: number, couchId: string | null, moments: { id: string; event: string; points: unknown }[]): Promise<Record<string, number>> {
  const { rows } = await pool.query<{ state: unknown }>(
    `SELECT l.state
       FROM leagues l ${LEAGUE_SEASON_JOIN}
       JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $2
      WHERE ss.id = $1 AND ($3::uuid IS NULL OR l.couch_id = $3) AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = '' AND l.settings->>'stageOf' IS NULL
      ORDER BY l.created_at LIMIT 12`,
    [seasonId, userId, couchId]
  );
  const game = rows
    .map((r) => StateLogic.migrateLeagueState(r.state as never) as LeagueState)
    .find((s) => (StateLogic.gameOf(s).score as { by?: string } | undefined)?.by === "moments" && !StateLogic.gameOver(s));
  return Object.fromEntries(moments.map((m) => [m.id, game ? StateLogic.ActiveRosterLogic.pointsFor(game, m.event, n) : most(m.points)]).filter(([, v]) => v));
}
