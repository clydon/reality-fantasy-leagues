import type { Castaway, LeagueState } from "./types";
import StateLogic from "./state-logic.js";

// A drafted team, and what each of it has scored so far where a place is the point (Outlast): 1 for playing, 1 more for everybody
// they outlast. Read from the viewer's spoiler-trimmed state, so none of it can run ahead of their reveal.

/** A team in the order it's shown: still in first (by name), then who's out, most recent first. */
export function teamOrder(roster: Castaway[]): Castaway[] {
  const inGame = roster.filter((c) => c.status !== "eliminated").sort((a, b) => a.name.localeCompare(b.name));
  const out = roster.filter((c) => c.status === "eliminated").sort((a, b) => (b.placementOrder ?? 0) - (a.placementOrder ?? 0));
  return [...inGame, ...out];
}

/** A castaway's Classic points so far: 1 + every elimination they've outlasted (final once out). */
export function castawayPoints(state: LeagueState, c: Castaway): number {
  return StateLogic.EliminationOrderScoringStrategy.castawayPoints(state, c);
}
