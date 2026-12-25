import type { LeagueState } from "./types";
import StateLogic from "./state-logic.js";

export interface PlayerEventRow {
  episode: number;
  postMerge: boolean;
  castawayName: string;
  label: string;
  points: number;
}

export interface CastawayEventStat {
  type: string;
  label: string;
  /** How many times this castaway has scored this event type, all season. */
  count: number;
  /** Points per occurrence, at the league's current settings. */
  points: number;
}

// A castaway's OWN scoring record -- every event attributed to them, all season, regardless of
// whether their owner actually had them active that episode (unlike playerEventRows below, which is
// an owner's EARNED points and excludes benched episodes). This is what the board grid's points badge
// and expanded stat breakdown show: the castaway's own performance, not any one player's cut of it.
export function castawayEventStats(state: LeagueState, castawayId: string): { total: number; byType: CastawayEventStat[] } {
  const events = StateLogic.formatOf(state).events;
  const counts: Record<string, number> = {};
  let total = 0;
  [...state.episodes]
    .filter((ep) => StateLogic.inPlay(state, ep.number))
    .forEach((ep) => {
      StateLogic.ActiveRosterLogic.episodeEvents(state, ep).forEach((sev) => {
        if (sev.castawayId !== castawayId) return;
        counts[sev.type] = (counts[sev.type] || 0) + (sev.units ?? 1);
        total = StateLogic.roundPoints(total + StateLogic.ActiveRosterLogic.eventPoints(state, sev, ep.number));
      });
    });
  // Same order as the Active Roster Settings list (the format's own catalog order), filtered to only
  // what this castaway has actually done -- a long list of zeroes isn't "each category they've scored".
  const byType = events
    .filter((e) => counts[e.id] > 0)
    .map((e) => ({ type: e.id, label: e.label, count: counts[e.id], points: StateLogic.ActiveRosterLogic.pointsFor(state, e.id) }));
  return { total, byType };
}

// A player's full scoring-event history, oldest first, with the points each one actually paid them.
// Same shape and purpose as bet-rows.ts's playerBetRows: a Scoreboard disclosure, derived on read
// rather than stored.
//
// Only events whose castaway was in THAT episode's lineup for this player are included, which is the
// same rule ActiveRosterEventScoringStrategy.compute applies -- if that rule changes, this has to
// change with it. An event for a benched castaway is deliberately absent rather than listed at 0
// points: it never was this player's event to score.
export function playerEventRows(state: LeagueState, playerId: string): PlayerEventRow[] {
  const rows: PlayerEventRow[] = [];
  const events = StateLogic.formatOf(state).events;
  [...state.episodes]
    // Before the league's start episode nothing scores -- same rule the scoring strategy applies.
    .filter((ep) => StateLogic.inPlay(state, ep.number))
    .sort((a, b) => a.number - b.number)
    .forEach((ep) => {
      const lineup = StateLogic.activeRosterLineupFor(state, ep.id, playerId);
      StateLogic.ActiveRosterLogic.episodeEvents(state, ep).forEach((sev) => {
        if (!lineup.includes(sev.castawayId)) return;
        const def = events.find((e) => e.id === sev.type);
        rows.push({
          episode: ep.number,
          postMerge: ep.postMerge,
          castawayName: StateLogic.getCastaway(state, sev.castawayId)?.name || "?",
          label: def?.label || sev.type,
          points: StateLogic.ActiveRosterLogic.eventPoints(state, sev, ep.number),
        });
      });
    });
  return rows;
}

// Same shape as castawayEventStats, over a chosen set of scoring events (each with the episode it's in: C7, where only that episode's
// card counts).
function statsFrom(state: LeagueState, evs: { type: string; units?: number; episode?: number }[]): { total: number; byType: CastawayEventStat[] } {
  const events = StateLogic.formatOf(state).events;
  const counts: Record<string, number> = {};
  let total = 0;
  for (const ev of evs) {
    counts[ev.type] = (counts[ev.type] || 0) + (ev.units ?? 1);
    total = StateLogic.roundPoints(total + StateLogic.ActiveRosterLogic.eventPoints(state, ev, ev.episode));
  }
  const byType = events
    .filter((e) => counts[e.id] > 0)
    .map((e) => ({ type: e.id, label: e.label, count: counts[e.id], points: StateLogic.ActiveRosterLogic.pointsFor(state, e.id) }));
  return { total, byType };
}

/** One castaway's events in one episode (exits included); `keep`: only those of these types (a still-in Traitor's secret ones left out). */
export function castawayEpisodeStats(state: LeagueState, epId: string, castawayId: string, keep: (type: string) => boolean = () => true) {
  const ep = state.episodes.find((e) => e.id === epId);
  return statsFrom(state, ep ? StateLogic.ActiveRosterLogic.episodeEvents(state, ep).filter((s) => s.castawayId === castawayId && keep(s.type)).map((s) => ({ ...s, episode: ep.number })) : []);
}

/** Everyone a player has had this season: owned now, released since, or ever fielded. */
export function castawaysEverOwned(state: LeagueState, playerId: string) {
  const fielded = new Set(state.episodes.flatMap((ep) => StateLogic.activeRosterLineupFor(state, ep.id, playerId)));
  return state.castaways.filter((c) => c.ownerIds.includes(playerId) || c.formerOwnerId === playerId || fielded.has(c.id));
}

/**
 * Who was on a player's roster for one episode, started or benched. Roster history isn't stored per
 * episode, so it's rebuilt from the mid-season log: picked up after episode N means on the roster
 * from N+1, dropped after episode N means on it through N. Anyone they started that episode counts
 * regardless, and nobody who was already out of the game does.
 */
export function rosterAtEpisode(state: LeagueState, playerId: string, epId: string) {
  const ep = state.episodes.find((e) => e.id === epId);
  if (!ep) return [];
  const started = new Set(StateLogic.activeRosterLineupFor(state, ep.id, playerId));
  // (A move made once a later episode's results were in counts from the one after those, as its points do: ActiveRosterLogic.movesFor.)
  const moves = (state.midSeason.log ?? []).filter((m) => m.playerId === playerId).map((m) => ({ ...m, episode: Math.max(m.episode ?? 0, m.seen ?? 0) }));
  const stints = StateLogic.StintLogic.at(state);
  return castawaysEverOwned(state, playerId).filter((c) => {
    if (started.has(c.id)) return true;
    if (!stints.playedIn(c, ep.number)) return false;
    const addedAfter = Math.max(0, ...moves.filter((m) => m.addedCastawayId === c.id).map((m) => m.episode));
    if (ep.number <= addedAfter) return false;
    const drops = moves.filter((m) => m.droppedCastawayId === c.id && m.episode >= addedAfter).map((m) => m.episode);
    if (drops.length > 0) return ep.number <= Math.min(...drops);
    return c.ownerIds.includes(playerId);
  });
}
