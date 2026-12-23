import type { Castaway, Episode, LeagueState } from "./types";
import StateLogic from "./state-logic.js";

// What the Lineup page (src/components/lineup/), Overview's "Starting this week" and the tab bar's
// Lineup badge all read about Active Roster lineups, so they agree on what "set" means.

/**
 * A player's lineup for one episode: who's starting, who's on the bench, and whether it's "set" --
 * every slot they can fill is filled (late in a season someone may own fewer survivors than slots).
 */
export function lineupStatus(state: LeagueState, ep: Episode, playerId: string) {
  const activeSlots = StateLogic.ActiveRosterLogic.activeSlots(state);
  const lineupIds = StateLogic.activeRosterLineupFor(state, ep.id, playerId);
  const starters = lineupIds.map((id) => StateLogic.getCastaway(state, id)).filter((c): c is Castaway => !!c);
  // Everyone still in the game on the roster who isn't starting.
  const bench = state.castaways.filter((c) => c.ownerIds.includes(playerId) && c.status !== "eliminated" && !lineupIds.includes(c.id));
  const need = Math.min(activeSlots, starters.length + bench.length);
  return {
    starters,
    bench,
    need,
    activeSlots,
    empty: Math.max(0, activeSlots - starters.length),
    set: starters.length >= need,
    /** Not set for this episode: the last one they chose is standing in (ActiveRosterLogic.lineupFor). */
    carried: StateLogic.ActiveRosterLogic.lineupIsCarried(state, ep.id, playerId) && starters.length > 0,
  };
}

/** "+2" / "-3" / "0" for a points value that can be negative. */
export function signed(n: number) {
  return n > 0 ? `+${n}` : String(n);
}
