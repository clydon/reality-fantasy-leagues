import StateLogic from "./state-logic.js";
import { applyDecision, type CastRef, type DecisionFact } from "./decision-apply";
import type { LeagueState } from "./types";
import { LATE_MS } from "./watch-along";

// Community scoring's rules (docs/PLAN-community-scoring.md): a live draft score while a couch watches. Pure, so the server
// (src/lib/server/live-results.ts), the screens and the tests read one set of rules.
//
// A result is what someone scored at a moment of the episode: a moment (the season's event id) for one or more people, or a way
// out (an elimination's method). Everyone who adds the same one agrees with it (no doubling), and it belongs at the latest
// moment any of them gave (B1: never before it happened). A result in a `slot` has one answer: the segment's winner, who went
// home, the nominees as a set. Two different answers in one slot are a split, and the most recently confirmed counts (B1b, with
// approach B: adding your own confirms it, as does tapping a side). It reaches each person once their own clock is 30 s past its
// moment (their own at once), covered until they tap it, never once they've hidden it. Once research's results for the episode
// are in, a result they contradict stops counting and never reaches anyone who hasn't seen it; one they agree with reaches later
// viewers as research's (the user, 2026-11-28). The draft standings are the engine's own scoring of a copy of the league with
// the counting results added as facts (applyDecision, computeScores): never written into a league, never a final score.

export type WatchMode = "stream" | "live";

/** One person's adding or confirming of a result. */
export interface LiveTap {
  userId: string;
  /** Where their clock was, ms into the episode. */
  at: number;
  mode: WatchMode;
  /** When they did it (ms since 1970): the latest confirmation counts in a split. */
  confirmedAt: number;
  takenBack?: boolean;
}

export interface LiveResult {
  id: string;
  /** Score it's entry it was made with (formats/rulebook-entry.js entryShapes). */
  entry: string;
  /** An event: a moment for each of `people`; an elimination: `people` left by way of `method`. */
  kind: "event" | "elimination";
  /** The season's event id (an event), or '' (an elimination). */
  moment: string;
  method?: string | null;
  /** Canonical names, sorted. */
  people: string[];
  segment: string | null;
  /** One answer per slot (the winner, who went home, the nominees): null for an entry whose answers add up (cried, got votes). */
  slot: string | null;
  /** For a moment counted each time: how many times, for each of `people` (1 a result). */
  units?: number | null;
  taps: LiveTap[];
}

/** Two adds are the same result: the same moment or way out, the same people, the same segment. */
export function sameResult(a: Pick<LiveResult, "kind" | "moment" | "method" | "people" | "segment">, b: Pick<LiveResult, "kind" | "moment" | "method" | "people" | "segment">): boolean {
  return a.kind === b.kind && a.moment === b.moment && (a.method ?? null) === (b.method ?? null) && (a.segment ?? null) === (b.segment ?? null)
    && a.people.length === b.people.length && [...a.people].sort().every((p, i) => p === [...b.people].sort()[i]);
}

/** A moment counted each time: adds of the same one this close together (ms) are one happening, agreed; further apart, another. */
export const EACH_TIME_WINDOW_MS = 120_000;

const live = (r: LiveResult) => r.taps.filter((t) => !t.takenBack);
/** Its moment: the latest of the taps that agree (B1). */
export function momentOf(r: LiveResult): number {
  const ts = live(r).map((t) => t.at);
  return ts.length ? Math.max(...ts) : Infinity;
}
/** When it was last confirmed (B1b): its latest tap. */
export function confirmedOf(r: LiveResult): number {
  const ts = live(r).map((t) => t.confirmedAt);
  return ts.length ? Math.max(...ts) : -Infinity;
}
/** Still standing: someone hasn't taken it back. */
export const standing = (r: LiveResult): boolean => live(r).length > 0;

/**
 * Where a new add goes: the result it agrees with (the same one; for a moment counted each time, only one within the window),
 * or null for a new result. `eachTime`: the moment is counted each time.
 */
export function agreesWith(results: LiveResult[], add: Pick<LiveResult, "kind" | "moment" | "method" | "people" | "segment"> & { at: number }, eachTime = false): LiveResult | null {
  const same = results.filter((r) => standing(r) && sameResult(r, add));
  if (!eachTime) return same[0] ?? null;
  return same.find((r) => Math.abs(momentOf(r) - add.at) <= EACH_TIME_WINDOW_MS) ?? null;
}

/** The answer that counts in each slot: the most recently confirmed of its standing results (B1b). */
export function counting(results: LiveResult[]): Set<string> {
  const out = new Set<string>();
  const bySlot = new Map<string, LiveResult[]>();
  for (const r of results.filter(standing)) {
    if (!r.slot) out.add(r.id);
    else bySlot.set(r.slot, [...(bySlot.get(r.slot) ?? []), r]);
  }
  for (const rs of bySlot.values()) out.add(rs.reduce((a, b) => (confirmedOf(b) > confirmedOf(a) ? b : a)).id);
  return out;
}

/** The slots with more than one answer standing: a split, both shown as one line. */
export function splits(results: LiveResult[]): Map<string, string[]> {
  const bySlot = new Map<string, string[]>();
  for (const r of results.filter((x) => standing(x) && x.slot)) bySlot.set(r.slot!, [...(bySlot.get(r.slot!) ?? []), r.id]);
  return new Map([...bySlot].filter(([, ids]) => ids.length > 1));
}

/* ---- Research's results, once they're in ---- */

/** Research's results for the episode, as its facts: an event for someone, or who went home and how. */
export interface ResearchFact {
  kind: "event" | "elimination";
  castawayName: string;
  eventType?: string | null;
  method?: string | null;
}

/** What research's results say of a draft result: it agrees, it contradicts it, or it's not research's to say. */
export type Verdict = "agrees" | "contradicts" | "open";

/**
 * Judged on what research answers: `answered`, the event types research asks (a moment the league answers, a talk show's, stays
 * the couch's). Research's results not in (`facts` null): open.
 */
export function verdictOf(r: LiveResult, facts: ResearchFact[] | null, answered: Set<string>): Verdict {
  if (!facts) return "open";
  if (r.kind === "event" && !answered.has(r.moment)) return "open";
  const has = (name: string) =>
    facts.some((f) => f.kind === r.kind && f.castawayName === name && (r.kind === "event" ? f.eventType === r.moment : (f.method ?? null) === (r.method ?? null)));
  return r.people.every(has) ? "agrees" : "contradicts";
}

/* ---- What reaches each person ---- */

export interface Viewer {
  userId: string;
  /** Where their clock is, ms into the episode. */
  at: number;
  /** Watching together: what the others add reaches them at once (watch-along.ts). */
  together?: boolean;
  /** The results they've opened, and the ones they've hidden. */
  revealed: Set<string>;
  hidden: Set<string>;
}

export interface Seen {
  id: string;
  at: number;
  /** Who added it (their user ids), for the cover's faces. */
  by: string[];
  covered: boolean;
  /** Shown only uncovered: what it is. */
  result?: Pick<LiveResult, "entry" | "kind" | "moment" | "method" | "people" | "segment" | "units">;
  /** In a split with these, and whether this side is the one that counts. */
  split?: string[];
  counts: boolean;
  /** Research's: agrees (shown as research's), or open. */
  verdict: Verdict;
  mine: boolean;
}

/**
 * What reaches a viewer now: their own through their clock, the couch's once their clock is 30 s past its moment (together, at
 * once); never one they've hidden, nor one research contradicts that they hadn't seen (a later viewer gets research's version).
 * `seenBefore`: the ids they'd already been sent (a contradicted one they saw live stays, marked, so it can be corrected).
 */
export function reaching(results: LiveResult[], viewer: Viewer, research: ResearchFact[] | null, answered: Set<string>, seenBefore: Set<string> = new Set()): Seen[] {
  const counts = counting(results);
  const split = splits(results);
  const out: Seen[] = [];
  for (const r of results.filter(standing)) {
    if (viewer.hidden.has(r.id)) continue;
    const mine = live(r).some((t) => t.userId === viewer.userId);
    const at = momentOf(r);
    if (at > viewer.at - (mine || viewer.together ? 0 : LATE_MS)) continue;
    const verdict = verdictOf(r, research, answered);
    if (verdict === "contradicts" && !seenBefore.has(r.id)) continue;
    const covered = !mine && !viewer.revealed.has(r.id);
    const sides = r.slot ? split.get(r.slot) : undefined;
    out.push({
      id: r.id, at, by: [...new Set(live(r).map((t) => t.userId))], covered, mine, verdict,
      counts: counts.has(r.id) && verdict !== "contradicts",
      ...(covered ? {} : { result: { entry: r.entry, kind: r.kind, moment: r.moment, method: r.method ?? null, people: r.people, segment: r.segment, units: r.units ?? null } }),
      ...(sides ? { split: sides.filter((id) => id !== r.id) } : {}),
    });
  }
  return out.sort((a, b) => a.at - b.at);
}

/* ---- The draft standings ---- */

/** A result as the season's facts (one per person), as research's would be: what applyDecision applies. */
export function factsOf(r: LiveResult, episode: number, postMerge: boolean): DecisionFact[] {
  return r.people.map((name) => ({
    episode_number: episode, post_merge: postMerge, kind: r.kind, castaway_name: name,
    method: r.kind === "elimination" ? r.method ?? "" : "", event_type: r.kind === "event" ? r.moment : "",
    jury_votes: null, units: r.kind === "event" && r.units != null ? String(r.units) : null, applied: null,
  }));
}

/**
 * A league's draft standings for an episode, from what someone can count: research's own scoring once the episode has results
 * (the draft is then research's), else the engine's scoring of a copy with the counting results added (applyDecision, then
 * computeScores). `results`: the ones this viewer has uncovered or added (every number moves only from a result they can see).
 */
export function draftStandings(state: LeagueState, episode: number, results: LiveResult[], cast: CastRef = [], postMerge = false): { draft: boolean; rows: ReturnType<typeof StateLogic.computeScores> } {
  const ep = (state.episodes || []).find((e) => e.number === episode);
  if (ep && StateLogic.episodeHasResults(ep)) return { draft: false, rows: StateLogic.computeScores(state) };
  const copy = structuredClone(state) as LeagueState;
  const counts = counting(results);
  // One fact a person and moment, as research reports one: a moment counted each time adds up its happenings (units).
  const facts = new Map<string, DecisionFact>();
  for (const r of results.filter((x) => counts.has(x.id))) {
    for (const f of factsOf(r, episode, postMerge)) {
      const key = `${f.kind}|${f.event_type}|${f.method}|${f.castaway_name}`;
      const had = facts.get(key);
      if (had && had.units != null && f.units != null) had.units = String(Number(had.units) + Number(f.units));
      else if (!had) facts.set(key, f);
    }
  }
  for (const f of facts.values()) applyDecision(copy, f, cast);
  return { draft: true, rows: StateLogic.computeScores(copy) };
}
