import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { actionItems } from "@/lib/game/action-items.js";
import { pool, withLeagueLock } from "../db";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { markResultsSeen } from "../results-seen";
import { stampAirTimes } from "../air-times";
import { stampLineupDue } from "./lineup-stamp";

// The user, 2026-12-13 (BACKLOG 471): "since the score is now spoiled they should be locked into any games they were in. ... We
// should warn them however: have you started yet, do you need to edit your lineups or picks". Showing a game's score while it's
// played (or after) counts it as watched in each game of yours at your own pace that plays it: its moves close and its points count
// for you (StateLogic.GhostLogic.watchedLive, the membership's mark as a reveal writes it). `locksFor` says which games, and what's
// still open in each, so the phone can ask first (sports/show-ask.tsx); `lockIn` does it. Your games at the live pace move with the
// game anyway, and nothing's asked about them.

export interface LockGame {
  leagueId: string;
  seasonId: string;
  /** The game's name ("Game-night draft"). */
  name: string;
  /** The episode the game is in it. */
  episode: number;
  /** A move of yours still open for it: "lineup", "pick", "answers", or null. */
  open: string | null;
}

/** A move's kinds that are answers to give (a question, a prediction), said as one. (A move's kind, not a game's type.) */
const ANSWERS = new Set(["questions", "prediction"]);

/** Your games at your own pace that showing `event` would count as watched (not yet watched there), each with what's open. */
export async function locksFor(userId: string, event: string): Promise<{ title: string | null; games: LockGame[] }> {
  const { rows } = await pool.query(
    `SELECT l.id AS league_id, l.name, l.state, m.player_id, e.episode, e.name AS title, ss.id AS season_id
       FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
       ${LEAGUE_SEASON_JOIN}
       JOIN season_events e ON e.season_id = ss.id AND e.event_id = $2
      WHERE m.user_id = $1 AND m.player_id IS NOT NULL AND (l.settings->>'ownPace')::boolean IS TRUE`,
    [userId, event]
  );
  const games: LockGame[] = [];
  let title: string | null = null;
  for (const r of rows) {
    let st = r.state as LeagueState;
    const pid = r.player_id as string;
    const n = Number(r.episode);
    title ??= r.title ?? null;
    if (StateLogic.gameOver(st) || !StateLogic.inPlay(st, n)) continue;
    const lj = StateLogic.GhostLogic.lateJoinOf(st, pid) as { catchingUp?: boolean; seenThrough?: number } | null;
    if (lj && !lj.catchingUp && Number(lj.seenThrough) >= n) continue;
    // A lineup is open by its week's real locks (rule 2: lineup-due.js), so the week's games come first.
    await stampAirTimes(pool, st, r.league_id);
    st = await stampLineupDue(st);
    const items = actionItems(st, pid, n - 1) as { kind: string; episode?: number }[];
    const open = items.find((it) => ["lineup", "pick", "questions", "prediction"].includes(it.kind) && (it.episode == null || it.episode === n));
    games.push({ leagueId: r.league_id, seasonId: r.season_id, name: r.name, episode: n, open: open ? (ANSWERS.has(open.kind) ? "answers" : open.kind) : null });
  }
  return { title, games };
}

/** Counts `event` as watched in each of those games for this person: the seat caught up through its episode, never back. */
export async function lockIn(userId: string, event: string): Promise<number> {
  const { games } = await locksFor(userId, event);
  let moved = 0;
  for (const g of games) {
    const { rows } = await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [g.leagueId, userId]);
    const pid = rows[0]?.player_id as string | undefined;
    if (!pid) continue;
    await withLeagueLock(g.leagueId, async (s) => {
      if (StateLogic.GhostLogic.watchedLive(s, pid, g.episode)) moved++;
    });
    await markResultsSeen(userId, g.leagueId, g.episode);
  }
  return moved;
}
