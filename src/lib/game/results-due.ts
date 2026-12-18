import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";

/** When an episode's final results are in for players (final-results.js: 12:00 noon the day after it airs, the season's zone). */
export type FinalAtOf = (n: number) => string | null;

// What an episode's results ask of someone across their games on a season (docs/PLAN-new-design.md steps 2 and 8):
// the next episode to reveal (its results are in past their mark) and the morning update (the episode they revealed
// early whose final scores are in now). The show space's Episodes read (season-episodes.ts) and the hub's status line
// and Up next (/api/me/home) both work it out here, so they always agree. Pure, for the tests. It says only that
// results are in and at which stage, never what they are: that's not a spoiler.

/** What results-due reads of a game: the last episode with results, and each episode's stage (a game's state, or a card's: cards.ts). */
export interface Staged {
  latest: number;
  stage: (n: number) => "early" | "final" | null;
}

/** A game's state as results-due reads it. */
export const stagedOf = (s: LeagueState): Staged => ({
  latest: StateLogic.SpoilerLogic.latestWithResults(s),
  stage: (n) => StateLogic.resultsStage(s.episodes.find((e) => e.number === n)),
});

/** An episode's stage across these games: early if any of them only has its early results; null when none has any. */
export function stageAcross(states: LeagueState[], n: number): "early" | "final" | null {
  return stagedAcross(states.map(stagedOf), n);
}

export function stagedAcross(games: Staged[], n: number): "early" | "final" | null {
  let stage: "early" | "final" | null = null;
  for (const g of games) {
    const st = g.stage(n);
    if (st === "early") return "early";
    if (st) stage = "final";
  }
  return stage;
}

/** The last episode with results in any of these games. */
export const latestIn = (states: LeagueState[]) => Math.max(0, ...states.map((s) => StateLogic.SpoilerLogic.latestWithResults(s)));

export interface ResultsDue {
  /** The first episode past your mark whose results are in, how far they are, and when its final results are in. */
  reveal: { episode: number; stage: "early" | "final"; finalAt: string | null } | null;
  /** The episode you revealed early whose final scores have landed since. */
  final: { episode: number; finalAt: string | null } | null;
}

/**
 * `mark`: the last episode you've seen (Infinity when you see everything as it lands); `earlySeen`: show_follows'
 * early_seen, the episode you revealed while only its early results were in.
 */
export function resultsDue(states: LeagueState[], mark: number, earlySeen: number | null | undefined, finalAtOf: FinalAtOf = () => null): ResultsDue {
  return resultsDueOf(states.map(stagedOf), mark, earlySeen, finalAtOf);
}

/** resultsDue over what it reads of each game (a state's, or a card's). */
export function resultsDueOf(games: Staged[], mark: number, earlySeen: number | null | undefined, finalAtOf: FinalAtOf = () => null): ResultsDue {
  let reveal: ResultsDue["reveal"] = null;
  if (Number.isFinite(mark)) {
    const latest = Math.max(0, ...games.map((g) => g.latest));
    for (let n = mark + 1; n <= latest && !reveal; n++) {
      const stage = stagedAcross(games, n);
      if (stage) reveal = { episode: n, stage, finalAt: finalAtOf(n) };
    }
  }
  const final = earlySeen && earlySeen <= mark && stagedAcross(games, earlySeen) === "final" ? { episode: earlySeen, finalAt: finalAtOf(earlySeen) } : null;
  return { reveal, final };
}
