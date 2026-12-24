// A season's people once its groups are over (Survivor's merge), for what the reads show (PLAN-tonight-a2 part 4): the rulebook's phase
// that ends them says so (rulebook-compile.js groupsEndAt), whatever research recorded. A merge's own moves are often never accepted
// (Survivor 51's were rejected, so every read still said Toka, Savu and Dina at the finale), or a game holds them and its season doesn't.
//
// The season's phases that end its groups come from its rulebook: stamped on a league's state per read (server/cast-props.ts `groupsOver`,
// never saved), or read for a season's facts (server/season-stats.ts). Nothing is scored from here: a state given is never changed, and
// onOneGroup's copy is for its people's groups alone.
import { phaseGroups, phaseRanges } from "./formats/rulebook-compile.js";
import type { RulebookBlocks } from "./formats/rulebook-schema";
import { tribeAtEpisode } from "./episode-recap";
import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";

/** A phase that ends the groups: its name, its first episode (null: nobody has confirmed it) and the last before new groups are made
 *  (null: none are). */
export interface GroupsOver {
  name: string;
  from: number | null;
  until: number | null;
  /** The phases after it that change nobody's group, whose names say where the season is by then ("The Final", days into being on their own). */
  then?: { name: string; from: number }[];
}

/** The one group's colour when nothing recorded names it. */
const PLAIN = "#6b778f";

/** The phases that end the groups in a season's rulebook, with where each starts. */
export function groupsOverOf(blocks: Partial<RulebookBlocks> | null | undefined, phaseStarts: Record<string, number> | null | undefined): GroupsOver[] {
  const phases = blocks?.season?.phases ?? [];
  const ranges = blocks ? phaseRanges(blocks as RulebookBlocks, phaseStarts ?? {}) : {};
  const makes = phases.filter((p) => phaseGroups(p) || (p.changes ?? []).includes("groupsReshuffle")).flatMap((p) => ranges[p.id]?.from ?? []);
  return phases
    .filter((p) => phaseGroups(p) === null)
    .map((p) => {
      const from = ranges[p.id]?.from ?? null;
      const next = from === null ? [] : makes.filter((n) => n > from);
      const until = next.length ? Math.min(...next) - 1 : null;
      const then = from === null ? [] : phases.filter((x) => phaseGroups(x) === undefined).flatMap((x) => ((n) => (n && n > from && (until === null || n <= until) ? [{ name: x.name || x.id, from: n }] : []))(ranges[x.id]?.from));
      return { name: p.name || p.id, from, until, ...(then.length ? { then } : {}) };
    });
}

/**
 * The phase that ended the groups as of the last episode with results in `state` (a viewer's copy, so never one past their mark): its
 * name and first episode, and where the season is by now (`name`: that phase's, or the last to begin since). One nobody has confirmed starts at the
 * first episode the results themselves say is after it (`postMerge`).
 */
export function groupsOverIn(state: LeagueState, over: GroupsOver[] | null | undefined): { name: string; from: number; phase: string } | null {
  if (!over?.length) return null;
  const last = StateLogic.SpoilerLogic.latestWithResults(state);
  const said = Math.min(...state.episodes.filter((e) => e.postMerge && e.number <= last).map((e) => e.number));
  const on = over
    .map((o) => ({ ...o, from: o.from ?? (Number.isFinite(said) ? said : null) }))
    .filter((o): o is GroupsOver & { from: number } => o.from !== null && o.from <= last && (o.until === null || last <= o.until))
    .sort((a, b) => a.from - b.from);
  // (By where the season is by then: the last phase to begin since.)
  const now = on[0]?.then?.filter((x) => x.from <= last).sort((a, b) => b.from - a.from)[0];
  return on.length ? { name: now?.name ?? on[0].name, from: on[0].from, phase: on[0].name } : null;
}

/**
 * `state` with everyone who was still in for that episode on one group from it: the group its recorded moves made, else one named for
 * the phase. The state itself when the groups stand, nobody's in one (a show without them, tribes held back), they're on one already,
 * or they were moved to none (everyone for themselves).
 */
export function onOneGroup(state: LeagueState, over: GroupsOver[] | null | undefined): LeagueState {
  const ended = groupsOverIn(state, over);
  if (!ended) return state;
  const number = new Map(state.episodes.map((e) => [e.id, e.number]));
  const here = state.castaways.filter((c) => c.status !== "eliminated" || (number.get(c.exitEpisodeId ?? "") ?? 0) >= ended.from);
  const now = here.map((c) => tribeAtEpisode(state, c, Infinity));
  if (!now.some(Boolean) || new Set(now).size === 1) return state;
  // The group its moves made: one somebody is on now that nobody was going into it.
  const before = new Set(here.map((c) => tribeAtEpisode(state, c, ended.from - 1)));
  const made = now.find((t) => t && !before.has(t));
  const tribes = [...state.tribes];
  let group = tribes.find((t) => t.id === made) ?? tribes.find((t) => t.name.trim().toLowerCase() === ended.phase.trim().toLowerCase());
  if (!group) tribes.push((group = { id: `over-${ended.from}`, name: ended.name, color: PLAIN }));
  const ids = new Set(here.map((c) => c.id));
  const to = group.id;
  return {
    ...state,
    tribes,
    castaways: state.castaways.map((c) => (ids.has(c.id) ? { ...c, startTribeId: c.startTribeId === undefined ? c.tribeId || null : c.startTribeId, tribeId: to } : c)),
    episodes: state.episodes.map((e) => {
      if (e.number < ended.from) return e;
      const kept = (e.groups ?? []).filter((g) => !ids.has(g.castawayId));
      return { ...e, groups: e.number === ended.from ? [...kept, ...[...ids].map((castawayId) => ({ castawayId, tribeId: to }))] : kept };
    }),
  };
}

const kept = new WeakMap<LeagueState, LeagueState>();
/** A viewer's copy as its people's groups are shown (onOneGroup by the phases stamped on it), worked out once a copy. */
export function shownGroups(view: LeagueState): LeagueState {
  const over = (view as LeagueState & { groupsOver?: GroupsOver[] }).groupsOver;
  if (!over?.length) return view;
  let v = kept.get(view);
  if (!v) kept.set(view, (v = onOneGroup(view, over)));
  return v;
}
