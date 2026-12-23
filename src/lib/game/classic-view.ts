import type { Castaway, LeagueState } from "./types";
import StateLogic from "./state-logic.js";

// What Classic's screens (Overview's Standings and Your Team, the Episodes list, an episode's page)
// read about a team and the boot order, so they agree with each other and with the scoring
// (EliminationOrderScoringStrategy): a castaway earns 1 point plus 1 for every elimination they
// outlast, counted as it happens (so whoever goes out keeps their place in the boot order), and a
// right prediction pays its points when somebody else guessed too.
// Everything reads the viewer's spoiler-trimmed state, so none of it can run ahead of their reveal.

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
