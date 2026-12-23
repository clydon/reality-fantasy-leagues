import type { LeagueState } from "./types";
import StateLogic from "./state-logic.js";

// When a pool's pick is open, for every screen that says so.

/** The episode picks are for, and whether you can still pick for it (not aired, no results yet). */
export function pickWindow(state: LeagueState, now?: number) {
  const ep = StateLogic.pickEmUpcomingEpisode(state);
  const decided = StateLogic.pickEmDecided(ep, state);
  const open = !!ep && !decided && !StateLogic.closedForPlay(ep, now);
  return { ep, open };
}
