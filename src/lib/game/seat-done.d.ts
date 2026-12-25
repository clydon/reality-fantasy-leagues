// Types for seat-done.js (plain CommonJS so the reminder job can require it under bare node).
import type { LeagueState, WaiverPeriod } from "./types";

/** Why a seat can't score any more. */
export type SeatDone = "cut" | "lives" | "playoffs";

/** Null while it can still score. `seen`: the seat's mark, for the playoffs (left out: the state as it stands). */
export function seatDone(state: LeagueState, playerId: string | null, seen?: number | null): SeatDone | null;

/** What a seat is asked to replace in a waiver week: nothing once it can't score any more. */
export function askedToReplace(
  state: LeagueState,
  playerId: string,
  period: WaiverPeriod | null | undefined,
  seen?: number | null
): { count: number; lossIds: string[]; outIds: string[]; nobodyFree?: true };

/** What a seat is asked to pick somebody new for, in a game that replaces as you go. `view`: its own copy after `after`. */
export function askedToPick(view: LeagueState, playerId: string, after: number): { count: number; lossIds: string[]; outIds: string[]; nobodyFree?: true };
