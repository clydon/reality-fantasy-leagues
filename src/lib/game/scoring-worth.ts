// What a set of points gives each thing (docs/design-round/scoring-spec.md, "Release 2"), said the same on the page while somebody's
// choosing and by the server as it saves (scoring-sets.ts). No imports: a phone gets this without the engine's scoring sums.

/** The show's own points; the same with nothing taking any off; nothing scoring, to count things one at a time. */
export type PointsBase = "show" | "nominus" | "clear";
/** What a show's points are called, the one place it's written (the user, 2026-12-25: the usual ones are "Default", "Survivor's own" could be
 *  confusing): on Scoring, in Start a game, on a game's settings and wherever a game says which points it's on. A sport's kinds are
 *  sports/fantasy.ts's (Standard, Half PPR, PPR, Your own). */
export const POINTS_NAMES: Record<PointsBase | "own", string> = { show: "Default", nominus: "No negatives", clear: "Starting from nothing", own: "This game’s own" };
export type SetKey = PointsBase | `saved:${string}`;
/** Points somebody saved with a name: a number for everything the show had then, and what they started from, for what it adds later. */
export interface SavedPoints {
  id: string;
  name: string;
  base: PointsBase;
  points: Record<string, number>;
}
/** What somebody's choosing: a set to start from (null: the game's own as they stand) and the numbers they've changed since. */
export interface PointsDraft {
  set: SetKey | null;
  points: Record<string, number>;
}
export const LEAST = -100;
export const MOST = 100;
/** What − and + move a number by (a show's things only: a sport's table is its own editor's). */
export const STEP = 1;

/** What a base gives something the show gives `show`. */
export const baseWorth = (base: PointsBase, show: number) => (base === "clear" ? 0 : base === "nominus" ? Math.max(0, show) : show);
/** What a set gives one thing. */
export const setWorth = (set: PointsBase | SavedPoints, id: string, show: number) => (typeof set === "string" ? baseWorth(set, show) : Object.prototype.hasOwnProperty.call(set.points, id) ? set.points[id] : baseWorth(set.base, show));

/** Somebody's place and points before and after a change. */
export interface EffectRow {
  playerId: string;
  place: number;
  from: number;
  /** Their points, where points are what the game's won on. */
  total?: number;
  was?: number;
}
export interface PointsEffect {
  /** The last episode of yours it moves, else your last one. */
  ep?: { ep: number; was: number; now: number };
  you?: EffectRow;
  /** Everyone, or in a big game the top and those round you. */
  rows: EffectRow[];
  more: number;
}
/** What a set was, as it's told to people: a saved name, one of the ready-made ones, or null (a number here and there). */
export type SetSaid = { to: PointsBase } | { name: string } | null;
