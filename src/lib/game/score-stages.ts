import type { Entry, EntryShapes } from "./formats/rulebook-entry.js";
import { nthOfSlot, voteOfSlot, type Seen } from "./live-results";

// Score it by stage (docs/PLAN-watch-along-split.md W4): the episode's stages from the show's rulebook (Survivor's Reward, Immunity,
// Vote out), each asking its outcome, and Other moments. Pure, for the screens (src/new/show/score-stages.tsx) and the tests. A
// stage says what you've seen in it and nothing else: no time, tick or count from a result you haven't seen (an early Tribal
// would give itself away by its time alone), and "next" never skips a stage for a result you haven't seen.

type Segment = EntryShapes["segments"][number];

/** The Score it read's parts a stage needs (src/lib/server/score-it.ts). */
export interface StageSource {
  shapes: EntryShapes;
  /** The season's phases on at this episode (a stage of one phase shows only in it). */
  phases?: string[];
  /** The parts that run through some of the phases and aren't on at this episode (rulebook-compile.js segmentRange). */
  off?: string[];
  /** The show's groups as the episode began: while there are any, a stage's group win is its outcome. */
  groups: { name: string }[];
}

/** One answer an outcome takes: Score it by stage asks these; any other stage opens the full Score it on its own moments. */
const ASKS = new Set(["group", "one", "order", "faceOff", "votes", "exactly"]);

export interface Stage {
  id: string;
  /** As the stages row, the sheet's title and the bar's "next:" name it ("Reward", "Vote out"). */
  name: string;
  /** The segment's own name, under the title ("Tribal Council"). */
  segName: string;
  /** The entry it asks (who won it, who went home), or null: the stage opens the full Score it on its moments. */
  outcome: Entry | null;
  /** Its other entries (Chosen to join a reward, Sat out a challenge): listed in Other moments, never covered. */
  extras: Entry[];
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/**
 * A stage's name as a person says it: the segment's less its "challenge" or "ceremony" ("Reward", "Immunity"), and a vote that sends
 * someone home by the show's own word for it ("Banishment"), or "Vote out", unless its name already says vote ("Eviction Vote").
 */
export function stageName(seg: Pick<Segment, "name" | "entries">): string {
  const sendsHome = seg.entries.find((e) => e.type === "votes" && e.wayOut?.length);
  if (sendsHome && !/\bvot/i.test(seg.name)) return sendsHome.out?.noun ?? "Vote out";
  return cap(seg.name.replace(/\s+(challenge|competition|ceremony)$/i, ""));
}

/** The entry a stage asks: its group's win while the show has groups, else its first that isn't a group's (or takes one). */
export function stageOutcome(seg: Segment, hasGroups: boolean): Entry | null {
  const asks = seg.entries.filter((e) => ASKS.has(e.type));
  const lead = hasGroups ? (asks.find((e) => e.type === "group") ?? asks[0]) : (asks.find((e) => e.type !== "group" || e.orOne) ?? null);
  return lead ?? null;
}

/** The episode's stages, in the rulebook's order: segments with something to score, a phase's only while it's on. */
export function stagesOf(src: StageSource): Stage[] {
  const on = new Set(src.phases ?? []);
  const off = new Set(src.off ?? []);
  return src.shapes.segments
    .filter((s) => s.entries.length && !off.has(s.id) && (s.often !== "onePhase" || (s.phase ? on.has(s.phase) : true)))
    .map((s) => {
      const outcome = stageOutcome(s, src.groups.length > 0);
      // The outcome's other half (a group's win, or each person's: Survivor's Immunity) isn't an extra: it's the same question.
      const halves = new Set([s.id, `${s.id}Group`]);
      return { id: s.id, name: stageName(s), segName: s.name, outcome, extras: s.entries.filter((e) => e !== outcome && !(outcome && halves.has(e.key))) };
    });
}

/** What you've seen in a stage: yours and the ones you've opened, research's included, never a covered one or one proved wrong. */
export function seenIn(stage: Pick<Stage, "id">, results: Pick<Seen, "covered" | "verdict" | "result" | "at" | "mine">[]): typeof results {
  return results.filter((r) => !r.covered && r.result && r.verdict !== "contradicts" && r.result.segment === stage.id).sort((a, b) => a.at - b.at);
}

/** What a stage's tile says: ✓ and the time of the latest you've seen in it (its outcome's first), else nothing. */
export function stageMark(stage: Stage, results: Parameters<typeof seenIn>[1]): { at: number } | null {
  const seen = seenIn(stage, results);
  if (!seen.length) return null;
  const outcome = seen.filter((r) => r.result!.entry === stage.outcome?.key);
  return { at: (outcome.length ? outcome : seen)[(outcome.length ? outcome : seen).length - 1].at };
}

/** The next stage: the first you've seen nothing in (a covered result never counts: it would say which stage it was). */
export function nextStage(stages: Stage[], results: Parameters<typeof seenIn>[1]): Stage | null {
  return stages.find((s) => s.outcome && !seenIn(s, results).length) ?? null;
}

/** The vote-outs you've seen at a vote stage, one per vote, for "✓ Kristin at 41:12" and the vote you're on. */
export function votesSeen(stage: Stage, results: Parameters<typeof seenIn>[1]) {
  return seenIn(stage, results).filter((r) => r.result!.kind === "elimination" && r.result!.entry === stage.outcome?.key && voteOfSlot(r.result!.slot) != null);
}

/* ---- A stage twice in one episode, or a mistake fixed (BACKLOG 569) ---- */

/** What a save lands as: its toast's words ("2nd immunity tonight", "Replaced Cristian"), and one of yours it replaced (Undo puts it back). */
export type Landing = { note?: string; restore?: string };

/** Whether a stage's outcome is a vote's (who went home), else a moment's winner. */
const isVote = (e: Entry) => e.type === "votes" && !!e.wayOut?.length;

/**
 * What you've seen of a stage's outcome tonight, one a time it happened, oldest first: Vote 1 and Vote 2, Immunity 1 and Immunity
 * 2 (a finale's two challenges). Yours and the ones you've opened, never a covered one; a vote's read (got votes) isn't one.
 */
export function timesSeen(stage: Pick<Stage, "id" | "outcome">, results: Parameters<typeof seenIn>[1]) {
  const e = stage.outcome;
  if (!e) return [];
  const kind = isVote(e) ? "elimination" : "event";
  return seenIn(stage, results).filter((r) => r.result!.entry === e.key && r.result!.kind === kind && (kind === "event" || voteOfSlot(r.result!.slot) != null));
}

/** Which time tonight a seen result was (1 for the first). */
export const nthOf = (r: Pick<Seen, "result">) => nthOfSlot(r.result?.slot);

/** "2nd", "3rd": which time tonight, as a person says it. */
export function ordinal(n: number): string {
  const t = n % 100;
  return `${n}${t >= 11 && t <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** Another of a stage, said as what it adds ("Another immunity", "Another vote"): the stage's own name, a person's way. */
export function anotherOf(stage: Pick<Stage, "name" | "outcome">): string {
  if (stage.outcome && isVote(stage.outcome)) return "Another vote";
  return `Another ${stage.name.toLowerCase()}`;
}

/**
 * The two things a new answer can be once a stage has one tonight (the user, 2026-12-19: "additive or replacing a score (fixing a
 * mistake)"): another time it happened (the next one tonight), or a fix of the latest you've seen (yours, someone's, or research's).
 * `lead` names the one to lead with, only when the episode's own shape says so (a finale this show has had two of: ScoreIt.twice);
 * else they're equal. Null: nothing seen yet, so a new answer is simply the first.
 */
export function addOrFix(stage: Pick<Stage, "id" | "name" | "outcome">, results: Parameters<typeof seenIn>[1] & { names?: string[] }[], twice: string[] = []) {
  const seen = timesSeen(stage, results) as (Parameters<typeof seenIn>[1][number] & { id?: string; names?: string[]; research?: true })[];
  if (!seen.length) return null;
  const at = Math.max(...seen.map(nthOf));
  const latest = seen.filter((r) => nthOf(r) === at).sort((a, b) => a.at - b.at).pop()!;
  const lead: "add" | "fix" | null = stage.outcome && twice.includes(stage.outcome.key) && at === 1 ? "add" : null;
  return {
    /** The next time tonight: the add's `nth` (or `vote`). */
    next: at + 1,
    /** The one a fix replaces: its time tonight, who it names, and whose it is. */
    latest,
    nth: at,
    whose: latest.mine ? null : latest.research ? null : (latest.names?.[0] ?? null),
    lead,
    another: `${anotherOf(stage)}`,
    tonight: `${ordinal(at + 1)} tonight`,
  };
}

/**
 * Other moments: every kind the show scores at any time, then each stage's others, every time, so the list gives nothing away
 * (no covers here: a covered name behind "Found an idol" would say one was found). The ways out (a quit, a medical exit) last.
 */
export function otherMoments(src: StageSource, stages: Stage[], waysOut: Set<string>): Entry[] {
  const any = src.shapes.anyTime.filter((e) => e.type !== "member");
  const exits = any.filter((e) => waysOut.has(e.key));
  const rest = [...any.filter((e) => !waysOut.has(e.key)), ...stages.flatMap((s) => s.extras.filter((e) => ["any", "one", "count", "lands", "tally", "tallyWho"].includes(e.type)))];
  // What a usual episode has first, what comes once a season last, by the rulebook's own word for it; said of none, their order stands.
  const often = (e: Entry) => (e.happens === "everyEpisode" ? 0 : e.happens === "onceASeason" ? 2 : 1);
  return [...rest.map((e, i) => ({ e, i })).sort((a, b) => often(a.e) - often(b.e) || a.i - b.i).map((x) => x.e), ...exits];
}

/** A clock's place on the slider's track: only the stages you've seen, by their time, never one you haven't. */
export function landmarks(stages: Stage[], results: Parameters<typeof seenIn>[1], upTo: number): { name: string; at: number }[] {
  return stages
    .map((s) => ({ name: s.name, mark: stageMark(s, results) }))
    .filter((x): x is { name: string; mark: { at: number } } => !!x.mark && x.mark.at <= upTo)
    .map((x) => ({ name: x.name, at: x.mark.at }));
}

/* ---- Covered until you say (docs/PLAN-watch-along-split.md W5) ---- */

/** When a part usually comes: the middle of its times on earlier episodes, or null with fewer than two to go on. */
export function usualOf(times: number[]): number | null {
  const xs = times.filter((t) => Number.isFinite(t) && t >= 0).sort((a, b) => a - b);
  if (xs.length < 2) return null;
  const mid = xs.length >> 1;
  return xs.length % 2 ? xs[mid] : Math.round((xs[mid - 1] + xs[mid]) / 2);
}

/** How far earlier than usual a result has to be before the second gate says so in red: under half its usual time, and 5 minutes. */
export const HEADS_UP_MS = 5 * 60_000;
/** A Heads up: this result is far earlier than its part usually comes on this show (the curiosity gate: "there hasn't been one yet"). */
export function headsUp(at: number, usual: number | null): boolean {
  return usual != null && at < usual / 2 && usual - at >= HEADS_UP_MS;
}

/**
 * The chat held behind a covered result (the user, 2026-12-04, round 5: whoever timed it): the moment of the earliest result
 * still covered that has reached you, or null. Everything from it on but your own waits behind one line until you've seen it
 * (a line at its very moment may be about it).
 */
export function heldFrom(results: { at: number; covered: boolean }[], upTo: number): number | null {
  const covered = results.filter((r) => r.covered && r.at <= upTo).map((r) => r.at);
  return covered.length ? Math.min(...covered) : null;
}
