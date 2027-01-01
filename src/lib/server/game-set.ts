import type { PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import { MAX_BENCH, MAX_STARTERS, MAX_TEAM, WAIVER_HOURS } from "@/lib/game/game-spec/index.js";
import type { Question } from "@/lib/game/game-spec/index.js";
import type { LockState, OutWay } from "@/lib/game/game-taps";
import { questionChoices } from "@/lib/game/question-choices";
import type { LeagueState } from "@/lib/game/types";
import { contextOf, leagueBook } from "./answers";
import { endedThrough } from "./calls";
import type { EpisodeLockUndo, LockFlags, QuestionsUndo } from "./change-log";
import { HttpError, pool } from "./db";
import { refused } from "./game-writes";
import { settleIn, type SeasonPhase } from "./phase-starts";
import { latestAired, seasonSchedules, type SeasonSchedule } from "./schedule";
import { rescopePool } from "./sports/scope";

// Each thing whoever runs a game can set in it while it's going, and what it can be set to: how many play, how long it runs, when moves are due, who can come in, what happens when
// somebody of yours is out, which questions it asks. One way to do each, on a game that's been locked for it (withLeagueLock); its settings page (game-board.ts) and an Undo
// (league-changes.ts) both come here. Nobody loses points they have by any of it: it counts from the next episode.

/** A game whose rules don't change for the season (StateLogic.GhostLogic.lockedDown). */
export const FROZEN = "Frozen for the season: nothing in it changes till it’s unfrozen.";
/** What that holds still: a game's settings and its points. A run of waivers goes on. An Undo asks too. */
export const FROZEN_FIELDS = new Set(["activeSlots", "benchSlots", "teamSize", "allowLateJoiners", "joinMode", "endEpisode", "endPhase", "startEpisode", "startPhase", "newMoments", "hideStartersUntilLock", "eventPoints"]);

// ---------- how long it runs ----------

/** Where a game is on its season: from its start to its last episode (null: the season's end); whether that's in, when its end doesn't change; and till then, what it can end or start with
 *  instead. Numbers only: a later episode's title can be a quote from it. */
export interface GameSpan {
  /** Null while it waits for its stage of the season (`phase`). */
  from: number | null;
  to: number | null;
  over: boolean;
  /** Its first episode has aired, or has results: its start stays. */
  started: boolean;
  /** The episodes still to come it can end with, from its start; and start with, up to its end. */
  ends: number[];
  starts: number[];
  /** It starts, or ends, when a stage of the season does; and the stages still to come it could. Each with its first episode, once data says. */
  phase: { id: string; name: string } | null;
  endPhase: { id: string; name: string } | null;
  phases: { id: string; name: string; at: number | null }[];
  endPhases: { id: string; name: string; at: number | null }[];
}
export function spanOf(s: LeagueState, schedule: SeasonSchedule | undefined, phases: SeasonPhase[]): GameSpan {
  const type = StateLogic.piecesOf(s);
  // One scored outside its state (Weekly Calls, Bingo) has played what's aired.
  const outside = !!type.hasCalls || !!type.hasBingo;
  const played = outside ? latestAired(schedule) : StateLogic.SpoilerLogic.latestWithResults(s);
  const end = StateLogic.endEpisode(s);
  const over = outside ? endedThrough(schedule, played, end) : StateLogic.gameOver(s);
  const from = StateLogic.startEpisode(s);
  const listed = (schedule?.episodes ?? []).map((e) => e.number);
  const gone = Math.max(played, latestAired(schedule));
  const started = from !== null && gone >= from;
  const named = (id: string | null) => (id ? { id, name: phases.find((p) => p.id === id)?.name ?? id } : null);
  const phase = named(StateLogic.startPhase(s));
  const startAt = phase ? phases.findIndex((p) => p.id === phase.id) : -1;
  const ahead = phases.filter((p) => !p.first && (p.from === null || p.from > gone)).map((p) => ({ id: p.id, name: p.name, at: p.from }));
  return {
    from,
    to: end,
    over,
    started,
    ends: from === null ? [] : listed.filter((n) => n >= from && n > played),
    starts: started ? [] : listed.filter((n) => n > gone && (end === null || n <= end)),
    phase,
    endPhase: named(StateLogic.endPhase(s)),
    phases: started || over ? [] : ahead,
    endPhases: over ? [] : ahead.filter((p) => p.id !== phase?.id && phases.findIndex((x) => x.id === p.id) > startAt && (from === null || p.at === null || p.at > from)),
  };
}

// ---------- its lineup ----------

/** Whether a game has a lineup to set: starters or a bench (a sport's one-game draft has neither; its whole team counts). */
export const hasLineup = (s: LeagueState) => StateLogic.ActiveRosterLogic.activeSlots(s) + StateLogic.ActiveRosterLogic.benchSlots(s) > 0;
/** A sport's lineup is its places: how many play is theirs to say, not a number of its own. */
export const placed = (s: LeagueState) => ((StateLogic.gameOf(s).count as { slots?: unknown[] } | null)?.slots ?? []).length > 0;
/** The episodes whose lineups can still be set. */
export const unlocked = (s: LeagueState) => s.episodes.filter((e) => !StateLogic.ActiveRosterLogic.isLineupLocked(s, e.id));
/** Every lineup still to be played (or carried into one that is), down to how many play: its first ones. */
export function fitLineups(s: LeagueState): void {
  if (!StateLogic.piecesOf(s).hasActiveRoster || !hasLineup(s) || placed(s)) return;
  const n = StateLogic.ActiveRosterLogic.activeSlots(s);
  for (const ep of unlocked(s)) {
    for (const p of s.players) {
      const lineup = StateLogic.activeRosterLineupFor(s, ep.id, p.id);
      if (lineup.length > n) ep.lineups = { ...(ep.lineups ?? {}), [p.id]: lineup.slice(0, n) };
    }
  }
}

// ---------- the one that's on, by hand ----------

/** The lock on its current episode's lineups or picks: shut at its start unless whoever runs it said otherwise (closedForPlay). Null where it has neither, or that one's results are in: it
 *  stays shut then. */
export function lockOf(s: LeagueState): { episode: number; what: "lineups" | "picks"; state: LockState; closed: boolean; airsAt: string | null; aired: boolean; late: boolean } | null {
  const type = StateLogic.piecesOf(s);
  if (!type.hasWeeklyPicks && !(type.hasActiveRoster && hasLineup(s))) return null;
  const ep = StateLogic.currentEpisode(s);
  if (!ep || StateLogic.episodeHasResults(ep) || (type.hasWeeklyPicks && StateLogic.pickEmDecided(ep, s))) return null;
  return {
    episode: ep.number,
    what: type.hasActiveRoster ? "lineups" : "picks",
    state: ep.lineupsLocked ? "locked" : ep.openPastAir ? "open" : "auto",
    closed: StateLogic.closedForPlay(ep),
    airsAt: ep.airsAt ?? null,
    aired: StateLogic.hasAired(ep),
    // Rule 2: a sport's game locks at kickoff for everyone, whatever its pace, so it's never open to whoever hasn't watched.
    late: StateLogic.GhostLogic.pace(s) === "live" && !StateLogic.GhostLogic.kicksOff(s),
  };
}
const flagsOf = (ep: { lineupsLocked?: boolean; openPastAir?: boolean }): LockFlags => ({ lineupsLocked: !!ep.lineupsLocked, openPastAir: !!ep.openPastAir });
/** An episode's lock as an Undo has it. */
export function setLockFlags(ep: { lineupsLocked?: boolean; openPastAir?: boolean }, f: LockFlags): void {
  if (f.lineupsLocked) ep.lineupsLocked = true;
  else delete ep.lineupsLocked;
  if (f.openPastAir) ep.openPastAir = true;
  else delete ep.openPastAir;
}
/** Shut early, open to everybody once it's aired (a couch that sat down late), or back to the game's own rule. What puts it back; null: it was so already. */
export function applyLock(s: LeagueState, to: LockState): EpisodeLockUndo | null {
  if (to !== "auto" && to !== "locked" && to !== "open") throw new HttpError(400, "It’s on its own rule, shut, or open to everybody");
  const lock = lockOf(s);
  const ep = StateLogic.currentEpisode(s);
  if (!lock || !ep) throw new HttpError(409, "It’s shut for good: its results are in");
  const before = flagsOf(ep);
  const after: LockFlags = { lineupsLocked: to === "locked", openPastAir: to === "open" && lock.aired };
  if (before.lineupsLocked === after.lineupsLocked && before.openPastAir === after.openPastAir) return null;
  setLockFlags(ep, after);
  return { type: "episodeLock", episodeId: ep.id, before, after };
}

// ---------- when moves are due ----------

/** Till each of you has watched it (or the next one airs), or for everybody as it airs. Never on a game at your own pace, which waits for each of you already; a game in stages sets it once,
 *  and its stages follow (stages.ts seatStage). */
export function applyPace(s: LeagueState, mode: "live" | "strict"): void {
  const problem = StateLogic.GhostLogic.setPace(s, mode);
  if (problem) throw new HttpError(409, problem);
}

// ---------- who can come in ----------

/** How somebody new comes in, as it's set: one nobody has set comes as its kind does (GhostLogic.joinMode, which says "nobody" of any game that takes nobody any more, whatever it's set to). */
export function joinSet(s: LeagueState): "open" | "ask" | "locked" {
  const { joinMode, allowLateJoiners } = s.settings as { joinMode?: "open" | "ask" | "locked"; allowLateJoiners?: boolean };
  if (joinMode) return joinMode;
  return allowLateJoiners === false ? "locked" : StateLogic.GhostLogic.sharedJoin(s) || !StateLogic.DraftLogic.isStarted(s) ? "open" : "ask";
}

// ---------- somebody of yours is out ----------

/** What happens then: a new one at once, one once your team's short, everybody filled up when a later stage starts, or after an episode halfway where the season has no stage to wait for (`stage`: which; with one swap: the couch's own
 *  Outlast), or nothing. `phases` and `schedule`: where that stage starts, settled now if it's known. */
export function applyOut(s: LeagueState, way: OutWay, stage: string | { episode: number } | null, phases: SeasonPhase[], schedule: SeasonSchedule | undefined): void {
  const W = StateLogic.WaiverLogic;
  if (!W.supported(s)) throw new HttpError(409, "Nobody comes in for anybody in this game");
  if (way === "refill" && !(stage && typeof stage === "object") && !phases.some((p) => p.id === stage && !p.first)) throw new HttpError(409, "There’s no later stage of the season to fill up at");
  const was = !!W.startsAt(s);
  const set: Record<string, unknown> =
    way === "refill"
      ? { ...(stage && typeof stage === "object" ? { waiverStartPhase: null, waiverStartEpisode: stage.episode } : { waiverStartPhase: stage, waiverStartEpisode: null }), replaceRule: "never", waiverWindows: { swaps: 1 }, freeAgencyEnabled: false, autoFill: false }
      : way === "none"
        ? { waiverStartPhase: null, waiverStartEpisode: null, replaceRule: "never", waiverWindows: { swaps: 0 } }
        : // Off the refill, what it had turned off is on again, as any other game has it.
          { waiverStartPhase: null, waiverStartEpisode: null, replaceRule: way, ...(was ? { waiverWindows: { swaps: 0 }, freeAgencyEnabled: true, autoFill: true } : {}) };
  for (const [k, v] of Object.entries(set)) refused(StateLogic.updateSettings(s, k, v));
  settleIn(s, phases, schedule);
}
/** How long before the next games a sport's waivers can close, while a week of them is open: not one that's gone by already, which would run them there and then, for good. Null: any. */
export function hoursNow(s: LeagueState, now = Date.now()): number[] | null {
  const W = StateLogic.WaiverLogic;
  const week = W.current(s);
  if (!week || week.phase !== "open") return null;
  const g = StateLogic.gameOf(s) as unknown as { extras?: { waivers?: { hours?: number } | false } };
  const waivers = g.extras?.waivers || {};
  const by = (hours: number) => Date.parse(W.schedule({ ...s, settings: { ...s.settings, waiverProcessHours: hours, ...("game" in s.settings ? { game: { ...g, extras: { ...g.extras, waivers: { ...waivers, hours } } } } : {}) } } as LeagueState, week).processAt);
  return WAIVER_HOURS.filter((h) => h === waivers.hours || by(h) > now);
}
/** A sport's waivers: who's first, and how long before they close. A show's game, which replaces people as you go: who goes first, how many swaps each and how often. */
export function applyWaiver(s: LeagueState, control: string, v: unknown): void {
  const W = StateLogic.WaiverLogic;
  if (!W.supported(s)) throw new HttpError(409, StateLogic.GhostLogic.kicksOff(s) ? "This game doesn’t use waivers" : "Nobody comes in for anybody in this game");
  // (One that never swapped opens every third: that's how often it comes round till somebody says otherwise. One that fills up at a stage swaps then.)
  const windows = control === "swaps" ? { swaps: Number(v), ...(W.windows(s).schedule === "manual" && !W.startsAt(s) ? { schedule: "every" } : {}) } : control === "often" ? { schedule: v } : null;
  if (windows) refused(StateLogic.updateSettings(s, "waiverWindows", windows));
  else refused(StateLogic.updateSettings(s, control === "hours" ? "waiverProcessHours" : "replenishOrderBy", v));
}

// ---------- its questions ----------

/** A game of questions' own questions, and what the show's moments can ask (by the rules it plays by), with the show's ctx. `told`: as far as whoever's
 *  offered them has got (known-rules.ts); all of them where it only checks what was sent. */
export async function sheetQuestions(s: LeagueState, leagueId: string, seasonId: string, told = Infinity) {
  const book = await leagueBook(leagueId, seasonId, told);
  const ctx = contextOf(book);
  // The spec's own (step C7: a question on the card is one, not its lines: AnswerLogic.questions makes those).
  const own = StateLogic.gameOf(s).ask as Question[];
  return { own, offered: questionChoices(book, ctx), ctx };
}
/** The questions a game asks, of its own and what the season can ask, in this order; and by an Undo, exactly as they were. Till it starts: after that, answers are in. */
export async function setQuestions(s: LeagueState, leagueId: string, seasonId: string, ids: string[]): Promise<string[]> {
  const schedule = (await seasonSchedules([seasonId])).get(seasonId);
  if (!StateLogic.piecesOf(s).hasQuestions) throw new HttpError(409, "Only a game of questions has questions to change");
  if (StateLogic.GhostLogic.lockedDown(s)) throw new HttpError(409, FROZEN);
  if (spanOf(s, schedule, []).started) throw new HttpError(409, "Its questions are set: the game has started, and answers are in");
  const { own, offered, ctx } = await sheetQuestions(s, leagueId, seasonId);
  const toEnd = StateLogic.endEpisode(s) === null;
  const all = [...own, ...offered.filter((c) => !own.some((q) => q.id === c.question.id) && (toEnd || !c.season)).map((c) => c.question)];
  const unknown = ids.find((id) => !all.some((q) => q.id === id));
  if (unknown) throw new HttpError(400, `"${unknown}" isn't one of its questions`);
  const ask = [...new Set(ids)].map((id) => all.find((q) => q.id === id)!);
  if (!ask.length) throw new HttpError(400, "A game of questions asks at least one");
  refused(StateLogic.setGame(s, { ...StateLogic.gameOf(s), ask }, { ctx }), 409);
  return ask.map((q) => q.id);
}

/** And exactly as they were: an Undo's (change-log.ts QuestionsUndo). Lines from before the questions themselves were kept have only their ids. */
export async function questionsBack(s: LeagueState, leagueId: string, seasonId: string, { before, whole }: Pick<QuestionsUndo, "before" | "whole">): Promise<void> {
  if (!whole) return void (await setQuestions(s, leagueId, seasonId, before));
  // (Once it's on, one that was put in goes only while nobody has answered it: game-safe.ts.)
  const back = new Set((whole as Question[]).map((q) => q.id));
  const gone = (StateLogic.gameOf(s).ask as Question[]).filter((q) => !back.has(q.id)).map((q) => q.id);
  if (spanOf(s, (await seasonSchedules([seasonId])).get(seasonId), []).started && gone.length) {
    const { rows } = await pool.query("SELECT EXISTS (SELECT 1 FROM game_answers WHERE league_id = $1 AND question = ANY($2)) AS answered", [leagueId, gone]);
    if (rows[0].answered) throw new HttpError(409, "Somebody has answered it already");
  }
  const { ctx } = await sheetQuestions(s, leagueId, seasonId);
  refused(StateLogic.setGame(s, { ...StateLogic.gameOf(s), ask: whole as Question[] }, { ctx }), 409);
}

// ---------- the rest, by its field ----------

export interface SetWith {
  seasonId: string;
  schedule: SeasonSchedule | undefined;
  /** The stages of the season the game plays by, all of them. */
  phases: SeasonPhase[];
  client?: PoolClient;
}
/** Some of a game's settings, each checked against how it stands now: `s` is locked for it. Throws (and nothing's kept) when one of them can't be. */
export async function applySettings(s: LeagueState, set: Record<string, unknown>, { seasonId, schedule, phases }: SetWith): Promise<void> {
  const drafted = StateLogic.DraftLogic.isStarted(s);
  const spanned = ["endEpisode", "endPhase", "startEpisode", "startPhase"].some((k) => k in set);
  const before = spanned ? spanOf(s, schedule, phases) : null;
  for (const [k, v] of Object.entries(set)) {
    // How long it runs (step 6 of docs/PLAN-sports-data.md): only before its end is reached, and only to an episode still to come, from its start, that the listing has (null: the
    // season's end), in place of a stage it ended at.
    if (k === "endEpisode") {
      const now = spanOf(s, schedule, phases);
      if (now.over) throw new HttpError(409, "It’s over: its last episode is in");
      if (v !== null && !now.ends.includes(v as number)) throw new HttpError(400, "Pick an episode still to come, from where it starts");
      if (StateLogic.endPhase(s)) refused(StateLogic.updateSettings(s, "endPhase", undefined));
      refused(StateLogic.updateSettings(s, k, v));
      continue;
    }
    // Or until a stage of the season still to come starts (Settings Round 3b, A15; A12 part 1's endPhase): its last episode is the one before that stage's first, settled now when that's known.
    if (k === "endPhase") {
      const now = spanOf(s, schedule, phases);
      if (now.over) throw new HttpError(409, "It’s over: its last episode is in");
      if (typeof v !== "string" || !now.endPhases.some((p) => p.id === v)) throw new HttpError(400, "Pick a stage of the season still to come, after where it starts");
      refused(StateLogic.updateSettings(s, "endEpisode", null));
      refused(StateLogic.updateSettings(s, k, v));
      settleIn(s, phases, schedule);
      continue;
    }
    // Where it starts (step A3 of docs/PLAN-start-a-game-gpt.md): only before its first episode airs. Nothing before it scores; its draft can happen first.
    if (k === "startEpisode" || k === "startPhase") {
      const now = spanOf(s, schedule, phases);
      if (now.started) throw new HttpError(409, "It’s started: its first episode has aired, so its start stays");
      if (k === "startEpisode" ? !now.starts.includes(v as number) : !now.phases.some((p) => p.id === v)) throw new HttpError(400, "Pick a start still to come, up to where it ends");
      refused(StateLogic.updateSettings(s, k, v));
      // At a stage it waits for it, and plays from where data says it starts (phase-starts.ts).
      if (k === "startPhase") settleIn(s, phases, schedule);
      continue;
    }
    // Lane 6 part 5: starters kept from the others until the lineup locks (week-view.ts), on or off at once: a lineup already locked shows as it did.
    if (k === "hideStartersUntilLock") {
      if (typeof v !== "boolean") throw new HttpError(400, "hideStartersUntilLock is true or false");
      if (!StateLogic.piecesOf(s).hasActiveRoster || s.settings.bestBall === true) throw new HttpError(409, "Only a game with starters has them to hide");
      if (v) s.settings.hideStartersUntilLock = true;
      else delete s.settings.hideStartersUntilLock;
      continue;
    }
    // Settings Round 3b (A17): when the show adds a moment mid-season: from the start, from the next episode, or the players vote. Moments it already gained keep how they count.
    if (k === "newMoments") {
      if (v !== "start" && v !== "next" && v !== "vote") throw new HttpError(400, "newMoments: start, next or vote");
      if (!s.settings.rulebook) throw new HttpError(409, "This game doesn't score the show's moments");
      s.settings.newMoments = v;
      continue;
    }
    // Who can come in (step 9): open, ask or locked. Where each castaway is one team's, nobody walks in once it's drafting: whoever runs it lets them.
    if (k === "joinMode") {
      if (v !== "open" && v !== "ask" && v !== "locked") throw new HttpError(400, "Who can join is open, ask or locked");
      if (v === "open" && drafted && !StateLogic.GhostLogic.sharedJoin(s)) throw new HttpError(400, "Each castaway is on one team here, so new players need your OK");
      refused(StateLogic.updateSettings(s, k, v));
      continue;
    }
    const n = Number(v);
    if (!["activeSlots", "benchSlots", "teamSize"].includes(k)) throw new HttpError(400, `${k} isn’t one of a game’s settings`);
    if (!Number.isInteger(n)) throw new HttpError(400, `${k} must be a whole number`);
    const now = Number((s.settings as unknown as Record<string, number>)[k]);
    // The team is what everyone drafted: once the draft has started its size doesn't move, so more who play come off the bench (or go back to it).
    if ((k === "benchSlots" || k === "teamSize") && drafted) {
      if (n !== now && !(k === "benchSlots" && "activeSlots" in set)) throw new HttpError(409, "That’s set at the draft");
      continue;
    }
    // The limits are the game spec's (one set, for every write); its validator holds them too, and lets a league already past one come down.
    if (k === "activeSlots") {
      const roster = StateLogic.rosterSize(s);
      if (n < 1 || (drafted && n > roster)) throw new HttpError(400, drafted ? `Play 1 to ${roster}, your whole team` : `Play 1 to ${MAX_STARTERS}`);
    }
    if (k === "benchSlots" && n < 0) throw new HttpError(400, `Sit 0 to ${MAX_BENCH}`);
    if (k === "teamSize" && n < 1) throw new HttpError(400, `1 to ${MAX_TEAM} on a team`);
    if (k === "activeSlots" && !StateLogic.piecesOf(s).hasActiveRoster) throw new HttpError(409, "Nobody sets a lineup in this game");
    // Drafted, the team stays as it is and whoever plays comes off its bench: one change to the spec's count. A lineup's places (cast properties, chunk 5) stay while they still add up;
    // otherwise the plain count.
    if (k === "activeSlots" && drafted) {
      const was = StateLogic.gameOf(s).count as { slots?: { n: number }[]; upTo?: string } | null;
      const slots = was && Array.isArray(was.slots) && was.slots.reduce((t, x) => t + x.n, 0) === n ? { slots: was.slots } : {};
      refused(StateLogic.setGame(s, { ...StateLogic.gameOf(s), count: { start: n, ...slots, ...(was?.upTo ? { upTo: was.upTo } : {}) } as never }));
    } else refused(StateLogic.updateSettings(s, k, n));
    // Fewer from the next episode: a lineup already set for it (or carried into it) keeps its first ones.
    if (k === "activeSlots" && n < now) fitLineups(s);
  }
  // Whose players it picks from follows how long it runs (sports/scope.ts, the user's 2026-11-21): one game of a team's season picks from both teams in it, and the rest of the season from
  // the team's own. A pool its maker limited stays as it is.
  if (before) {
    const g = StateLogic.gameOf(s) as unknown as Record<string, unknown>;
    const next = await rescopePool(g, seasonId, before, spanOf(s, schedule, phases));
    if (next !== g) refused(StateLogic.setGame(s, next as never));
  }
}
