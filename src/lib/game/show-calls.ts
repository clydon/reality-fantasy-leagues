// Show calls' rules (docs/PLAN-show-calls.md step 1; the design: docs/design-round/night-game-journey.md). A call is one question a
// couch (or one person, alone) asks during a show's episode, answered in a tap at each person's own point in it. Pure, so the server,
// the sheet and the tests read one set of rules:
//   - what's offered at a point, worked out from the season's rulebook (Score it's entry shapes), the episode's phase, the groups as
//     it began and what's been scored at your point: never a fixed list (the user, 2026-12-02);
//   - which occurrence a call means (its anchor: a murder asked after the episode's opening one is the next murder);
//   - when it's open for each person (their own clock), how it's decided (the moment someone scores it; research corrects it after;
//     the couch says for its own question), whether it can carry to the next episode, and the night's tally.
import { entryShapes, type Entry, type EntryShapes } from "./formats/rulebook-entry.js";
import { phaseRanges } from "./formats/rulebook-compile.js";
import { momentsFor } from "./formats/rulebook-moments.js";
import type { RulebookBlocks } from "./formats/rulebook-schema";
import { confirmedOf, counting, momentOf, standing as stands, type LiveResult } from "./live-results";

/** How long a call stays open by default, and the choices: minutes of each person's own clock. */
export const SPANS_MIN = [1, 2, 5] as const;
export const DEFAULT_SPAN_MIN = 2;

/** What a call's answers are: the show's groups, its people, yes or no, or choices the maker typed. */
export type AnswersKind = "groups" | "people" | "yesNo" | "choices";
/** What a call asks: who wins a segment, who leaves at one, whether anyone does a moment, or the couch's own question. */
export type CallForm = "wins" | "leaves" | "anyone" | "ou" | "own";

/** An over/under's line: a half, so there's no push; its default and its range. */
export const OU_LINE = { def: 2.5, min: 0.5, max: 19.5 };
/** An over/under's answers for a line. */
export const ouOptions = (line: number) => [`Under ${line}`, `Over ${line}`];

/**
 * Groups' names on their buttons without a word every one of them shares ("Blue Team", "Gray Team", "Orange Team": Blue, Gray,
 * Orange), as the swatch and the question already say what they are. Unchanged when that would leave a name empty or one left.
 */
export function shortGroupNames(names: string[]): Map<string, string> {
  const words = names.map((n) => n.trim().split(/\s+/));
  const shared = names.length >= 2 ? words[0].filter((w) => words.every((ws) => ws.some((x) => x.toLowerCase() === w.toLowerCase()))).map((w) => w.toLowerCase()) : [];
  const short = words.map((ws) => ws.filter((w) => !shared.includes(w.toLowerCase())).join(" "));
  const ok = shared.length > 0 && short.every((s) => !!s) && new Set(short.map((s) => s.toLowerCase())).size === names.length;
  return new Map(names.map((n, i) => [n, ok ? short[i] : n]));
}

/** One thing the sheet offers at a point, and what a call made from it asks. */
export interface CallAsk {
  /** Stable for the offer: `wins:<segment>`, `leaves:<segment>`, `anyone:<moment>`, `own`. */
  id: string;
  form: CallForm;
  /** In the show's words: "Who wins Immunity challenge?", "Who's murdered next?", "Anyone played an idol or advantage?". */
  question: string;
  answers: AnswersKind;
  /** The groups to choose from (groups), or the maker's own (choices); people come from the cast as the episode began. */
  options: string[];
  segment: string | null;
  segmentName: string | null;
  /** Score it's entry a result for it is made with, and the rulebook's moment id Score it's write takes for it (a shortcut's). */
  entry: string | null;
  scoreMoment: string | null;
  /** The season's event ids that answer it (a win, a moment); empty for leaves (its ways out answer it). */
  moments: string[];
  /** The ways out that answer it (leaves). */
  ways: string[];
  /** It already happened once at your point: this is the next one ("Who's murdered next?"). */
  next: boolean;
  /** Who settles it when nobody scores it: research, or the couch (a moment research answers patchily, the couch's own question). */
  settler: "research" | "couch";
}

/** Which occurrence a call means: the first matching one after the maker's point; `nth` is its place in the episode for research. */
export interface Anchor {
  segment: string | null;
  moments: string[];
  ways: string[];
  nth: number;
  afterMs: number;
}

/** A result scored at your point, as the offers read it. */
export interface Scored {
  segment: string | null;
  kind: "event" | "elimination";
  moment: string;
  method?: string | null;
}

export interface OffersCtx {
  blocks: Partial<RulebookBlocks> | null | undefined;
  episode: number;
  /** The season's last episode, when known (a segment of the finale is only offered on it). */
  lastEpisode?: number | null;
  /** The season's confirmed phase starts (rulebooks.phase_starts). */
  phaseStarts?: Record<string, number>;
  /** The groups as the episode began (distinct, non-empty). */
  groups: string[];
  /** What's been scored at your point (the results reaching you, and yours). */
  scored: Scored[];
  /** The season's own ids for the rulebook's moments and ways out (results are scored under these: Score it's `aliases`). */
  aliases?: { events?: Record<string, string>; exits?: Record<string, string> } | null;
}

const list = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : []);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const lowerFirst = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);

type Seg = { id: string; name: string; often?: string; phase?: string; decidedBy?: string; decides?: string };
type Way = { id: string; name: string; means?: string; cause?: unknown };

/** The segment's ways out (someone leaves because of it), from the rulebook's own blocks. */
function waysBy(blocks: Partial<RulebookBlocks>, segment: string): Way[] {
  return list(blocks.waysOut as Way[] | undefined).filter((w) => isObj(w) && w.means === "out" && isObj(w.cause) && (w.cause as { segment?: unknown }).segment === segment);
}

/** "Voted out" → "voted out"; "Banished as a Faithful" and "Banished as a Traitor" → "banished". */
function leaveWords(ways: Way[]): string | null {
  const words = [...new Set(ways.map((w) => lowerFirst(String(w.name || "").replace(/\s+as\s+(a|an|the)?\s*\S.*$/i, "").trim())).filter(Boolean))];
  return words.length === 1 ? words[0] : null;
}

/** Whether a segment runs this episode: one of a single phase only in it (the finale only on the last episode). */
function inPhase(seg: Seg, ctx: OffersCtx, ranges: ReturnType<typeof phaseRanges>): boolean {
  if (seg.often !== "onePhase" || !seg.phase) return true;
  if (seg.phase === "finale") return ctx.lastEpisode != null && ctx.episode === ctx.lastEpisode;
  const r = ranges[seg.phase];
  return !!r && ctx.episode >= r.from && (r.until == null || ctx.episode <= r.until);
}

/** A moment research answers patchily, or the league answers, is the couch's to settle. */
function settlerOf(blocks: Partial<RulebookBlocks>, moments: string[]): "research" | "couch" {
  const notes = (blocks.momentNotes ?? {}) as Record<string, { reliability?: string; answeredBy?: string; off?: boolean }>;
  return moments.some((m) => notes[m]?.answeredBy === "league" || notes[m]?.reliability === "patchy") ? "couch" : "research";
}

/** How many times this segment (or its ways out) was scored at your point. */
function timesScored(scored: Scored[], segment: string, ways: string[]): number {
  return scored.filter((s) => s.segment === segment || (s.kind === "elimination" && !!s.method && ways.includes(s.method))).length;
}

/**
 * What the sheet offers at your point, in the order For now leads with: each segment still to come that names a winner (in the
 * rulebook's order), then who leaves (the next one, once it's happened at your point), then whether anyone does an any-time moment,
 * then your own question. Never a segment the episode doesn't have (another phase's, the finale's before the finale), never a winner
 * already scored at your point, groups as answers only while there are two or more. A show with nothing to call (a talk show):
 * your own only.
 */
export function callOffers(ctx: OffersCtx): CallAsk[] {
  const blocks = (isObj(ctx.blocks) ? ctx.blocks : {}) as Partial<RulebookBlocks>;
  const own: CallAsk = { id: "own", form: "own", question: "", answers: "yesNo", options: ["Yes", "No"], segment: null, segmentName: null, entry: null, scoreMoment: null, moments: [], ways: [], next: false, settler: "couch" };
  const shapes: EntryShapes = entryShapes(blocks);
  const ranges = blocks.season ? phaseRanges(blocks as RulebookBlocks, ctx.phaseStarts ?? {}) : {};
  const segs = new Map(list(blocks.segments as Seg[] | undefined).filter(isObj).map((s) => [s.id, s]));
  const grouped = ctx.groups.length >= 2;
  // Results name the season's own ids: the offers do too, so a call and the results that answer it meet on them.
  const ev = (m: string) => ctx.aliases?.events?.[m] ?? m;
  const ex = (w: string) => ctx.aliases?.exits?.[w] ?? w;
  const wins: CallAsk[] = [];
  const leaves: CallAsk[] = [];
  const ous: CallAsk[] = [];
  for (const shape of shapes.segments) {
    const seg = segs.get(shape.id);
    if (!seg || !inPhase(seg, ctx, ranges)) continue;
    const ways = waysBy(blocks, seg.id).map((w) => ex(w.id));
    const scoredHere = timesScored(ctx.scored, seg.id, ways);
    // Who wins: a segment whose rulebook records a win (its `<segment>Won`, a group's `<segment>GroupWon`, a full order's
    // `<segment>First`), as groups while there are groups.
    const won = (e: Entry) => [`${seg.id}Won`, `${seg.id}GroupWon`, `${seg.id}First`].some((m) => e.moments.includes(m));
    if (!scoredHere) {
      const groupEntry = shape.entries.find((e: Entry) => e.type === "group" && won(e));
      const personEntry = shape.entries.find((e: Entry) => won(e) && (e.type === "order" || e.type === "one" || e.type === "faceOff" || (e.type === "group" && !!e.orOne)));
      const e = grouped && groupEntry ? groupEntry : !grouped ? personEntry : groupEntry ?? personEntry;
      if (e) {
        const asGroups = grouped && e.type === "group";
        const own = e.moments.filter((m) => [`${seg.id}Won`, `${seg.id}GroupWon`, `${seg.id}First`].includes(m));
        const moments = own.map(ev);
        wins.push({
          id: `wins:${seg.id}`, form: "wins", question: `Who wins ${seg.name.replace(/^The /, "the ")}?`, answers: asGroups ? "groups" : "people", options: asGroups ? [...ctx.groups] : [],
          segment: seg.id, segmentName: seg.name, entry: e.key, scoreMoment: own[0] ?? null, moments, ways: [], next: false, settler: settlerOf(blocks, e.moments),
        });
      }
    }
    // Who leaves: a segment that sends someone home (not a head to head: its winner's question already asks it), offered as the
    // next one once it's happened at your point.
    const words = seg.decidedBy === "headToHead" ? null : leaveWords(waysBy(blocks, seg.id));
    if (words) {
      // Scored live only from an entry Score it records the way out with (a vote's `out`); else research settles it.
      const e = shape.entries.find((x: Entry) => !!x.wayOut?.length) ?? null;
      // An over/under on the vote (a segment decided by the cast's votes): settled by what the couch says and research's count.
      if (seg.decidedBy === "vote" && !scoredHere)
        ous.push({
          id: `ou:${seg.id}`, form: "ou", question: `Votes against whoever's ${words}: over or under ${OU_LINE.def}?`, answers: "choices", options: ouOptions(OU_LINE.def),
          segment: seg.id, segmentName: seg.name, entry: null, scoreMoment: null, moments: [], ways, next: false, settler: "couch",
        });
      leaves.push({
        id: `leaves:${seg.id}`, form: "leaves", question: `Who's ${words}${scoredHere ? " next" : ""}?`, answers: "people", options: [],
        segment: seg.id, segmentName: seg.name, entry: e?.key ?? null, scoreMoment: null, moments: [], ways, next: scoredHere > 0, settler: "research",
      });
    }
  }
  // Anyone: a twist's moment (an idol, a shield, a journey), yes or no: what can happen any time in an episode. Never a way out
  // (a who-leaves question) or a moment of the season's end.
  const twistMoments = new Set(momentsFor(blocks as RulebookBlocks).filter((m) => !!m.from.twist).map((m) => m.id));
  const anyone: CallAsk[] = shapes.anyTime
    .filter((e: Entry) => (e.type === "any" || e.type === "one") && e.moments.length && e.moments.every((m) => twistMoments.has(m)))
    .map((e: Entry) => ({
      id: `anyone:${e.moments[0]}`, form: "anyone" as const, question: `Anyone ${lowerFirst(e.label)}?`, answers: "yesNo" as const, options: ["Yes", "No"],
      segment: null, segmentName: null, entry: e.key, scoreMoment: e.moments[0], moments: e.moments.slice(0, 1).map(ev), ways: [], next: false, settler: settlerOf(blocks, e.moments.slice(0, 1)),
    }));
  return [...wins, ...leaves, ...ous, ...anyone, own];
}

/** The occurrence a call made at `atMs` means: the first after it, the (n+1)th of the episode when it happened n times by then. */
export function anchorOf(ask: Pick<CallAsk, "segment" | "moments" | "ways">, scored: Scored[], atMs: number): Anchor {
  const n = ask.segment ? timesScored(scored, ask.segment, ask.ways) : scored.filter((s) => ask.moments.includes(s.moment)).length;
  return { segment: ask.segment, moments: [...ask.moments], ways: [...ask.ways], nth: n + 1, afterMs: atMs };
}

/* ---- Open for whom, and when ---- */

/** A call as the rules read it. */
export interface ShowCall {
  id: string;
  ask: CallAsk;
  anchor: Anchor;
  /** The maker's clock when they made it, ms into the episode. */
  madeAtMs: number;
  spanMs: number;
  /** Ended by its maker (gone for everyone), or let go after the episode. */
  ended?: boolean;
}

/** Where a person is: their clock in the live view (ms into the episode), or null when they aren't in it; whether they've started. */
export interface Point {
  atMs: number | null;
  started: boolean;
}

/** Not reached yet (it reaches you at its moment), open, or closed, on your own clock. */
export type Openness = "notYet" | "open" | "closed";

/**
 * A call is open from the maker's moment for its span of each person's own clock (everyone at the same point of the episode).
 * Someone not in the live view answers it any time before they start watching; once they've started without the live view, it's
 * closed for them.
 */
export function openFor(call: Pick<ShowCall, "madeAtMs" | "spanMs" | "ended">, p: Point): Openness {
  if (call.ended) return "closed";
  if (p.atMs == null) return p.started ? "closed" : "open";
  if (p.atMs < call.madeAtMs) return "notYet";
  return p.atMs < call.madeAtMs + call.spanMs ? "open" : "closed";
}

/** When it closes on everyone's clock, ms into the episode. */
export const closesAtMs = (call: Pick<ShowCall, "madeAtMs" | "spanMs">) => call.madeAtMs + call.spanMs;

/* ---- How it's decided ---- */

/** A community result as a call reads it: `callId` when it was scored from the call's shortcut or card. */
export type CallResult = LiveResult & { callId?: string | null };

/** Research's word on a call's anchored occurrence: who (or Yes / No), not shown in this episode, or it couldn't tell. */
export interface ResearchWord {
  answer?: string | null;
  notShown?: boolean;
  unsure?: boolean;
}

/** The couch saying what happened, for its own question. */
export interface Said {
  userId: string;
  answer: string;
  confirmedAt: number;
  atMs: number;
}

export interface Decision {
  /** The answer that counts, or null while undecided. */
  answer: string | null;
  source: "score" | "research" | "couch" | null;
  /** The episode moment it was decided at (it reaches each person covered once their clock passes it); null: research's, after. */
  atMs: number | null;
  /** Research changed what was scored live. */
  corrected: { was: string } | null;
  /** Research says the anchored occurrence wasn't in this episode. */
  notShown: boolean;
  /** Two answers stand (Which is right?): the one counting is the most recently confirmed. */
  split: boolean;
}

/** What a result answers, for this call: the group, the person, or Yes. */
function answerOf(call: ShowCall, r: LiveResult): string | null {
  if (call.ask.form === "anyone") return "Yes";
  if (call.ask.answers === "groups") return r.group ?? null;
  return r.people[0] ?? null;
}

/** A result is about this call: scored from it, or the same moment (or way out) after the maker's point. */
function about(call: ShowCall, r: CallResult): boolean {
  if (r.callId) return r.callId === call.id;
  if (momentOf(r) <= call.anchor.afterMs) return false;
  if (call.ask.form === "leaves") return r.kind === "elimination" && !!r.method && call.anchor.ways.includes(r.method);
  if (r.kind !== "event" || !call.anchor.moments.includes(r.moment)) return false;
  return call.ask.form === "anyone" || !call.anchor.segment || r.segment === call.anchor.segment;
}

/**
 * How a call stands: decided the moment someone scores it (no draft: the user, 2026-12-02), from a result scored from the call
 * itself first, else the first matching result after the maker's point; two different answers standing are a split and the most
 * recently confirmed counts. The couch's own question: what its people said, the most recent confirmed. Research's word on the
 * anchored occurrence, once in, replaces it (`corrected` when it differs); research saying it wasn't shown leaves it undecided.
 */
export function decisionOf(call: ShowCall, results: CallResult[], research: ResearchWord | null = null, said: Said[] = [], early = false): Decision {
  const none: Decision = { answer: null, source: null, atMs: null, corrected: null, notShown: false, split: false };
  let live: Decision = none;
  // The couch's own question and an over/under: what the couch said (research's word replaces it below).
  if (call.ask.form === "own" || call.ask.form === "ou") {
    if (said.length) {
      const last = said.reduce((a, b) => (b.confirmedAt > a.confirmedAt ? b : a));
      live = { ...none, answer: last.answer, source: "couch", atMs: Math.max(...said.filter((s) => s.answer === last.answer).map((s) => s.atMs)), split: new Set(said.map((s) => s.answer)).size > 1 };
    }
  } else {
    const ours = results.filter((r) => about(call, r));
    const keep = counting(ours);
    const standing = ours.filter((r) => keep.has(r.id) || r.callId === call.id);
    const explicit = standing.filter((r) => r.callId === call.id);
    const pool = explicit.length ? explicit : standing;
    if (pool.length) {
      // The first occurrence after the maker's point; within it, the most recently confirmed answer.
      const first = Math.min(...pool.map(momentOf));
      const at = pool.filter((r) => momentOf(r) - first <= 120_000);
      const r = at.reduce((a, b) => (confirmedOf(b) > confirmedOf(a) ? b : a));
      // Two answers still standing for the same occurrence: a split (Which is right?), even though only one counts.
      const answers = new Set(ours.filter((x) => stands(x) && Math.abs(momentOf(x) - first) <= 120_000).map((x) => answerOf(call, x)).filter(Boolean));
      live = { ...none, answer: answerOf(call, r), source: "score", atMs: momentOf(r), split: answers.size > 1 };
    }
  }
  if (!research || research.unsure) return live;
  // Early (before the final run), research only confirms: it decides what nobody scored, never overrules the couch or says it
  // wasn't shown (the user, 2026-12-02). From the final run it corrects silently.
  if (research.notShown) return live.answer || early ? live : { ...none, notShown: true };
  if (!research.answer) return live;
  if (live.answer && live.answer !== research.answer) return early ? live : { ...live, answer: research.answer, source: "research", corrected: { was: live.answer }, split: false };
  if (live.answer) return live;
  return { ...none, answer: research.answer, source: "research" };
}

/** Whether a call can carry to the next episode once research says it wasn't shown: only one on someone leaving (the rulebook's way out). */
export const carries = (call: Pick<ShowCall, "ask">): boolean => call.ask.form === "leaves";

/* ---- The night's tally ---- */

export interface Answer {
  callId: string;
  userId: string;
  answer: string;
  takenBack?: boolean;
}

/** Calls tonight: each person's right calls among the decided ones, most first (ties by name order of first appearance). */
export function tally(calls: { id: string; decision: Decision }[], answers: Answer[]): { userId: string; points: number }[] {
  const right = new Map<string, number>();
  for (const a of answers) {
    if (a.takenBack) continue;
    if (!right.has(a.userId)) right.set(a.userId, 0);
    const c = calls.find((x) => x.id === a.callId);
    if (c?.decision.answer && c.decision.answer === a.answer) right.set(a.userId, right.get(a.userId)! + 1);
  }
  return [...right].map(([userId, points]) => ({ userId, points })).sort((a, b) => b.points - a.points);
}
