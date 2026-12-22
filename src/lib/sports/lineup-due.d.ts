// Types for lineup-due.js (plain CommonJS so action-items.js, which db/reminders.js requires under bare node, can read it).
import type { LeagueState } from "@/lib/game/types";

export type LineupNeedKind = "unset" | "empty" | "bye" | "idle" | "out";

export interface LineupNeed {
  kind: LineupNeedKind;
  /** Stable across reads, so a problem is told once (the push's key carries it). */
  id: string;
  /** The starter's castaway id (bye, idle, out), his name, and the roster's last name where it gives one. */
  castawayId?: string;
  name?: string;
  last?: string | null;
  /** The slot's label where the game names its slots ("RB", "W/R/T"; empty). */
  slot?: string | null;
  /** The roster's injury code (out): "SUSP" reads suspended. */
  code?: string;
  /** When it can no longer be fixed (ms); null for a week whose games aren't listed yet. */
  lock: number | null;
}

/** A need with its lock known: what a reminder is told of. */
export type LockedNeed = LineupNeed & { lock: number };

export function sportLineup(state: LeagueState): boolean;
export function openWeek(state: LeagueState, now: number): LeagueState["episodes"][number] | null;
/** `seen`: the seat's mark, for whether it can still score (seat-done.js); left out, the state as it stands. */
export function lineupNeeds(state: LeagueState, playerId: string, now: number, seen?: number | null): { episode: number; epId: string; needs: LineupNeed[] } | null;
export function firstLock(needs: LineupNeed[]): number | null;
export function dueNeeds(needs: LineupNeed[], now: number, lead: number, told?: Set<string>): LockedNeed[];
export function needKey(league: string, week: number, needs: LineupNeed[]): string;
export function toldIn(key: string, week: number): string[];
