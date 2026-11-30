import type { PlayWindow } from "./window";

// An over/under's line for a part of a game (docs/PLAN-make-a-game.md step 2; the journey's round 2: "the line from data we have:
// the game's line, halved for a half; a player's season average"): what a whole game's number comes to over the part, as a half
// point so nobody pushes. Pure: the sheet and the server share it.

/** Where a game stands, for a part from a moment (the next drive, 2 minutes after Start): its period and how much of it is left
 *  (0 to 1: a clock's time left over the period's length; baseball's, 1 at the top of an inning, 0.5 at its middle). */
export interface GameNow {
  period: number;
  left: number;
}

/**
 * How much of a regulation game a part covers, 0 to 1: its periods' share (a half is 0.5, a quarter 0.25; baseball's by half
 * innings: from the bottom of the 6th to the end is 7 of 18); from a moment, what's left of regulation from `now`. Extra time isn't
 * counted (a line's for regulation).
 */
export function partShare(regulation: number, part: PlayWindow, now?: GameNow | null): number {
  const halves = (period: number, half?: "top" | "bottom") => (period - 1) * 2 + (half === "bottom" ? 1 : 0);
  const f = part.from;
  const t = part.to;
  // In half-period steps, so a baseball half inning is exact and everything else is whole periods.
  const total = regulation * 2;
  let from: number;
  if (f.kind === "start") from = 0;
  else if (f.kind === "period") from = halves(f.period, f.half);
  else if (now) from = Math.max(0, (now.period - 1) * 2 + (1 - Math.min(1, Math.max(0, now.left))) * 2);
  else return 0;
  // A call's window (a drive, the next score) is a moment of the game, not a share of it: no line from it.
  if (t.kind !== "end" && t.kind !== "period") return 0;
  const to = t.kind === "end" ? total : t.half ? halves(t.period, t.half) + 1 : t.period * 2;
  return Math.max(0, Math.min(1, (Math.min(to, total) - from) / total));
}

/** A line from a whole game's number (a player's average a game, the game's own total), over `share` of it: the half point under
 *  its share (74.6 yards over a half is 37.5; a 43.5 total is 21.5), never below a half. */
export function lineFor(perGame: number, share: number): number {
  const x = perGame * share;
  if (!Number.isFinite(x) || x <= 0) return 0.5;
  return Math.max(0.5, Math.floor(x) + 0.5);
}
