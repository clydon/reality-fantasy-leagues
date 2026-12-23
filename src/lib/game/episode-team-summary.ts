import type { LeagueState } from "./types";
import StateLogic from "./state-logic.js";

/**
 * The latest episode that's scored for this league. Run on a viewer's state, which is already spoiler-trimmed, so "latest" is only ever
 * one they may see.
 */
export function latestScoredEpisode(state: LeagueState) {
  return (
    [...state.episodes]
      .filter((ep) => StateLogic.inPlay(state, ep.number) && StateLogic.ActiveRosterLogic.episodeEvents(state, ep).length > 0)
      .sort((a, b) => b.number - a.number)[0] ?? null
  );
}
