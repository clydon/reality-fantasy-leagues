import { tableOf } from "./game-view";
import * as Spec from "./game-spec/index.js";
import type { Receipt } from "./scoring-page";
import { baseWorth, setWorth, type EffectRow, type PointsBase, type PointsDraft, type PointsEffect, type SavedPoints } from "./scoring-worth";
import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";

// Changing a game's points (docs/design-round/scoring-spec.md, "Release 2"): the sets somebody can start from, what a game keeps of what
// they chose, and what it would do to everybody. A game holds only the numbers that aren't the show's (settings.eventPoints), so one
// nobody has changed holds nothing and scores as it always did. Pure: the reads and writes are server/game-points.ts.

/** Whether the game counts this at all, whatever its number (only some moments can count: score.only). */
const countsIn = (state: LeagueState) => {
  const only = Spec.onlyAt(StateLogic.gameOf(state)) as string[] | undefined;
  return (id: string) => !only || only.includes(id);
};

/**
 * The settings a draft leaves the game with: only what isn't the show's own number, what they started from (for something the show adds
 * later) and the saved name they're exactly. Numbers for things this show doesn't have now are kept while the game's own points are what's
 * being changed (a couch can switch one back on), and go with the rest where another set takes their place.
 */
export function settingsFor(state: LeagueState, draft: PointsDraft, saved: SavedPoints | null): Pick<LeagueState["settings"], "eventPoints" | "pointsSet"> {
  const show = StateLogic.defaultEventPoints(state);
  const set = draft.set === null ? null : (saved ?? (draft.set as PointsBase));
  const counts = countsIn(state);
  const held = state.settings.eventPoints ?? {};
  const next: Record<string, number> = set === null ? { ...held } : {};
  if (set !== null) for (const id of Object.keys(show)) next[id] = counts(id) ? setWorth(set, id, show[id]) : (held[id] ?? show[id]);
  Object.assign(next, draft.points);
  for (const id of Object.keys(next)) if (next[id] === show[id]) delete next[id];
  const base = set === null ? (state.settings.pointsSet?.base ?? "show") : typeof set === "string" ? set : set.base;
  const asSaved = saved !== null && Object.keys(draft.points).every((id) => draft.points[id] === setWorth(saved, id, show[id]));
  return { eventPoints: next, pointsSet: asSaved ? { base, id: saved.id, name: saved.name } : base !== "show" ? { base } : undefined };
}

/** The game with a draft's points in, through the engine's own check. What it was refused for, or null. */
export function applyPoints(state: LeagueState, draft: PointsDraft, saved: SavedPoints | null): string | null {
  const next = settingsFor(state, draft, saved);
  const refused = StateLogic.updateSettings(state, "eventPoints", next.eventPoints);
  if (refused.length) return refused[0].problem;
  if (next.pointsSet) state.settings.pointsSet = next.pointsSet;
  else delete state.settings.pointsSet;
  return null;
}

/** Whether anything scores: a game needs at least one thing that does. */
export const anythingScores = (state: LeagueState) => Object.keys(StateLogic.defaultEventPoints(state)).some((id) => StateLogic.ActiveRosterLogic.pointsFor(state, id) !== 0);

export interface PointChange {
  id: string;
  from: number;
  to: number;
}
/** What's worth something else in `after`, the biggest change first. */
export function pointChanges(before: LeagueState, after: LeagueState): PointChange[] {
  const A = StateLogic.ActiveRosterLogic;
  return Object.keys(StateLogic.defaultEventPoints(after))
    .map((id) => ({ id, from: A.pointsFor(before, id), to: A.pointsFor(after, id) }))
    .filter((x) => x.from !== x.to)
    .sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));
}

/**
 * The show's rules changed under a game that's been scored: the numbers it was playing by stay its own, so nothing anybody's been told
 * moves until the game's own people move it (docs/design-round/scoring-spec.md, "To settle in 2"). `was`: what the show gave before.
 * Something the show has added starts at what the game's points came from: nothing after Clear all, no less than nothing with No negative
 * points. Returns what it held. A game nothing's been scored in follows the show.
 */
export function holdPoints(state: LeagueState, was: Record<string, number>): string[] {
  const now = StateLogic.defaultEventPoints(state);
  const held = state.settings.eventPoints ?? {};
  const base = state.settings.pointsSet?.base ?? "show";
  const played = state.episodes.some((e) => StateLogic.episodeHasResults(e));
  const add: Record<string, number> = {};
  for (const [id, n] of Object.entries(now)) {
    if (typeof held[id] === "number") continue;
    const own = id in was ? (played ? was[id] : n) : baseWorth(base, n);
    if (own !== n) add[id] = own;
  }
  if (Object.keys(add).length) StateLogic.updateSettings(state, "eventPoints", { ...held, ...add });
  return Object.keys(add);
}

// ---------- what a change would do ----------

/** Everybody's place and points, as the game's own table has them. */
export function standingsOf(view: LeagueState): Map<string, { place: number; total?: number }> {
  const by = StateLogic.gameOf(view).rank.by;
  if (by === "coop") return new Map();
  return new Map(tableOf(view, "", () => null).map((r) => [r.playerId, { place: r.place, ...(by === "total" ? { total: r.total } : {}) }]));
}
const FULL = 12;
/** `before` and `after`: the game as one reader may see it, with the points it has and with a draft's. */
export function effectOf(before: LeagueState, after: LeagueState, playerId: string | null, receipts: { before: Receipt[]; after: Receipt[] }): PointsEffect {
  const was = standingsOf(before);
  const all = [...standingsOf(after)].map(([id, r]): EffectRow => ({ playerId: id, place: r.place, from: was.get(id)?.place ?? r.place, ...(r.total !== undefined ? { total: r.total, was: was.get(id)?.total ?? r.total } : {}) }));
  const you = playerId ? all.find((r) => r.playerId === playerId) : undefined;
  const at = you ? all.indexOf(you) : -1;
  const rows = all.length <= FULL ? all : all.filter((_, i) => i < 5 || (at >= 0 && Math.abs(i - at) <= 1));
  const eps = receipts.after.map((r) => ({ ep: r.ep, now: r.total, was: receipts.before.find((b) => b.ep === r.ep)?.total ?? 0 }));
  const ep = eps.findLast((e) => e.now !== e.was) ?? eps.at(-1);
  return { ...(ep ? { ep } : {}), ...(you ? { you } : {}), rows, more: all.length - rows.length };
}
