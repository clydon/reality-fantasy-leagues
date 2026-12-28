import { byName } from "./cast-order.js";
import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";

// A game's people as it lists them to anybody: by what they go by (cast-order.js says why). A game keeps its people in the order the season's rows were in as it was made, and what it settles for somebody (a
// lineup nobody set, a computer player's pick) goes by that, so the game's own list is left as it is, and it's only what's SHOWN that's put in order: here, as it's laid out. A sport's stay as they come.

/** Its people, in the order they're shown. */
export const listed = (view: LeagueState): LeagueState["castaways"] => (StateLogic.StatsLogic.on(view) ? view.castaways : byName(view.castaways));
/** These of them (their ids), in that order. Anybody the game doesn't have comes last. */
export function inOrder(view: LeagueState, ids: readonly string[]): string[] {
  const at = new Map(listed(view).map((c, i) => [c.id, i]));
  return [...ids].sort((a, b) => (at.get(a) ?? 1e9) - (at.get(b) ?? 1e9));
}
