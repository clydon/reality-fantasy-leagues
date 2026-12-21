import type { LeagueState } from "@/lib/game/types";
import StateLogic from "@/lib/game/state-logic.js";
import { sportLineup } from "@/lib/sports/lineup-due";
import { stampCastProps } from "../cast-props";
import { stampStats } from "./score";

/**
 * What a sport's lineup rule (sports/lineup-due.js) reads beyond the air times, stamped for a read that hasn't got it (your moves, the
 * reminder): each player's injury and last name; and where the game knocks people out (a cut, a race: KnockoutLogic), the finals its
 * weeks are scored from, so someone out is never told to set a lineup. Any other game: as it is, nothing asked.
 */
export async function stampLineupDue(state: LeagueState): Promise<LeagueState> {
  if (!sportLineup(state)) return state;
  const s = await stampCastProps(state);
  return StateLogic.KnockoutLogic.on(s) ? stampStats(s, { live: false }) : s;
}
