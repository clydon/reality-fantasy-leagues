import type { LeagueState } from "./types";
import StateLogic from "./state-logic.js";

// What the Pick page (src/components/pick/), Overview's pick section, the episode page and the tab
// bar's Pick badge all read about Eliminator Pool picks, so they agree on when a pick is open and
// what each one did.

/** The episode picks are for, and whether you can still pick for it (not aired, no results yet). */
export function pickWindow(state: LeagueState, now?: number) {
  const ep = StateLogic.pickEmUpcomingEpisode(state);
  const decided = StateLogic.pickEmDecided(ep, state);
  const open = !!ep && !decided && !StateLogic.closedForPlay(ep, now);
  return { ep, open };
}
