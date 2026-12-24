import type { LeagueState } from "@/lib/game/types";
import StateLogic from "@/lib/game/state-logic.js";
import { openWeek, sportLineup } from "@/lib/sports/lineup-due";
import { stampCastProps } from "../cast-props";
import { stampPositionGroups } from "./position-groups";
import { stampStats } from "./score";

/**
 * What a sport's lineup rule (sports/lineup-due.js) reads beyond the air times, stamped for a read that hasn't got it (your moves, the
 * reminder): each player's injury and last name, and the group his position is in (a guard, a batter: without it a place any guard fills was
 * one nobody could, and a full NBA lineup was "3 lineup slots need you" on Home and in a push, 2026-12-23); and where the game puts people out (a cut, a race: KnockoutLogic; a head to head's
 * playoffs, once its open week is one of them), the finals its weeks are scored from, so someone who can't score any more is never told
 * to set a lineup (seat-done.js). Any other game: as it is, nothing asked.
 */
export async function stampLineupDue(state: LeagueState): Promise<LeagueState> {
  if (!sportLineup(state)) return state;
  const s = await stampPositionGroups(await stampCastProps(state));
  return StateLogic.KnockoutLogic.on(s) || inPlayoffs(s) ? stampStats(s, { live: false }) : s;
}

/** Whether a head to head's open week is one of its playoffs' (nobody can be out of them before). */
function inPlayoffs(state: LeagueState): boolean {
  const from = StateLogic.MatchupLogic.on(state) ? StateLogic.MatchupLogic.playoffsFrom(state) : null;
  const open = from === null ? null : openWeek(state, Date.now());
  return from !== null && !!open && open.number >= from;
}
