import type { Castaway, LeagueState } from "./types";
import StateLogic from "./state-logic.js";
import { rosterAtEpisode } from "./active-roster-rows";
import { playerBetRows, type PlayerBetRow } from "./bet-rows";
import { momentNamer, nightSays } from "./moment-names";

/** Episodes that have scored for this league, newest first. */
export function scoredEpisodes(state: LeagueState) {
  return [...state.episodes]
    .filter((ep) => StateLogic.inPlay(state, ep.number) && StateLogic.ActiveRosterLogic.episodeEvents(state, ep).length > 0)
    .sort((a, b) => b.number - a.number);
}

/**
 * How one player earned their points in one episode: each starter with its scoring events, the
 * bench with what each would have scored (not counted), and that episode's graded predictions.
 * `total` is lineup + predictions -- the same figure the Scoreboard total adds up for the week.
 */
export interface TeamEpisodeSlot {
  slot: number;
  /** held: it scored; void: it didn't count either way; dropped or empty: nothing in it; waiting: no results yet. */
  status: "held" | "void" | "dropped" | "waiting" | "empty";
  /** The group's name as it was offered, when it has one in the episode's records. */
  group: string | null;
  members: Castaway[];
  points: number;
  why: string[];
}
export interface TeamEpisodeLine {
  c: Castaway;
  /** Each scoring event: its id, its type (the season's event id), its words and its points. */
  items: { id: string; type?: string; label: string; points: number }[];
  points: number;
}
export interface TeamEpisodeBreakdown {
  started: TeamEpisodeLine[];
  benched: TeamEpisodeLine[];
  /** Step A10 part 1, a game with group slots: each slot's line (its group, how it stood, its points), in `lineup` too. */
  slots: TeamEpisodeSlot[];
  bets: PlayerBetRow[];
  /** Round 5 (B2): the captain that episode (score.captain), whose line is already multiplied, and by how much; null without one. */
  captain: string | null;
  captainTimes: number;
  /** The episode's own multiplier (score.times, a twist's): every line is already multiplied by it; 1 without one. */
  times: number;
  lineup: number;
  predictions: number;
  total: number;
}

/** A drafted team where every one of them scores by a sport's stats, no lineup and no best few (lane 6 part 62: the reveal's slide had
 *  their first names and no points, and the show's "All 3 still in" behind it). */
export const wholeTeamScores = (p: { hasRoster?: boolean; counts?: unknown; scores?: unknown }) => !!p.hasRoster && p.counts === "all" && p.scores === "stats";

/** Somebody's results of a night as a lineup's lines, each in its night's own words; what another line says already isn't one, unless it scored. */
export function nightItems<E extends { type: string; units?: number | null }, I extends { label: string; points: number }>(evs: readonly E[], says: ReturnType<typeof nightSays>, item: (e: E) => I): I[] {
  const words = says(evs);
  return evs.flatMap((e, i) => {
    const x = item(e);
    return words[i] === null ? (x.points ? [x] : []) : [{ ...x, label: words[i] }];
  });
}

export function teamEpisodeBreakdown(state: LeagueState, epId: string, playerId: string): TeamEpisodeBreakdown {
  const ep = state.episodes.find((e) => e.id === epId);
  const empty: TeamEpisodeBreakdown = { started: [], benched: [], slots: [], bets: [], captain: null, captainTimes: 1, times: 1, lineup: 0, predictions: 0, total: 0 };
  if (!ep || !StateLogic.inPlay(state, ep.number)) return empty;
  // Each moment in the show's words (BACKLOG 251: one name everywhere), as the castaway's sheet names it.
  const nameOf = momentNamer(state);
  const says = nightSays(state);
  const evs = StateLogic.ActiveRosterLogic.episodeEvents(state, ep);
  const startedIds = StateLogic.activeRosterLineupFor(state, ep.id, playerId);
  const everyone = wholeTeamScores(StateLogic.piecesOf(state));
  const line = (c: Castaway): TeamEpisodeLine => {
    const items = nightItems(
      evs.filter((e) => e.castawayId === c.id),
      says,
      (e) => ({ id: e.id, type: e.type, label: nameOf(e.type), points: StateLogic.ActiveRosterLogic.eventPoints(state, e, ep.number) as number })
    );
    return { c, items, points: StateLogic.roundPoints(items.reduce((t, i) => t + i.points, 0)) };
  };
  const roster = rosterAtEpisode(state, playerId, ep.id);
  const byPoints = (a: TeamEpisodeLine, b: TeamEpisodeLine) => b.points - a.points || a.c.name.localeCompare(b.c.name);
  // A captain, best ball or points that multiply by when (step A9 part 2): each line as the engine counts it, and best ball's
  // counted ones as its starters.
  const combined = StateLogic.ActiveRosterLogic.combines(state) ? StateLogic.ActiveRosterLogic.episodeScore(state, ep, playerId) : null;
  const counted = combined ? new Map(combined.lines.map((l) => [l.castawayId, l])) : null;
  const lineOf = (c: Castaway): TeamEpisodeLine => {
    const l = line(c);
    const x = counted?.get(c.id);
    // The bench at what it would have paid: a doubled night's bench is doubled too (lane 7 part 17: +2.5 under starters at twice theirs,
    // and the bench's pass worked out short).
    const night = combined && !StateLogic.ActiveRosterLogic.bestOf(state) && typeof combined.times === "number" ? combined.times : 1;
    return x ? { ...l, points: x.points } : night !== 1 ? { ...l, points: StateLogic.roundPoints(l.points * night) } : l;
  };
  const starts = (c: Castaway) => everyone || (counted ? !!counted.get(c.id)?.counted : startedIds.includes(c.id));
  const started = roster.filter(starts).map(lineOf).sort(byPoints);
  const benched = roster.filter((c) => !starts(c)).map(lineOf).sort(byPoints);
  const bets = StateLogic.betsOn(state) ? playerBetRows(state, playerId).filter((b) => b.episode === ep.number) : [];
  const lineup = combined ? combined.total : StateLogic.roundPoints(started.reduce((t, s) => t + s.points, 0));
  const predictions = StateLogic.roundPoints(bets.reduce((t, b) => t + b.points, 0));
  // Group slots (A10 part 1): their points are in the engine's total, so each gets its line.
  const named = (id: string | undefined) =>
    id ? [ep.formatGroups?.played?.groups, StateLogic.GroupSlotLogic.record(state, ep.number - 1)?.end.groups].flatMap((g) => g ?? []).find((g) => g.id === id)?.name ?? null : null;
  const slots: TeamEpisodeSlot[] = (combined?.slots ?? []).map((l) => ({
    slot: l.slot,
    status: l.status,
    group: named(l.pick?.id),
    members: l.members.map((id) => state.castaways.find((c) => c.id === id)).filter((c): c is Castaway => !!c),
    points: l.points,
    why: l.why,
  }));
  const captain = combined?.captain ?? null;
  return { started, benched, slots, bets, captain, captainTimes: captain ? StateLogic.ActiveRosterLogic.captainTimes(state) : 1, times: typeof combined?.times === "number" ? combined.times : 1, lineup, predictions, total: StateLogic.roundPoints(lineup + predictions) };
}
