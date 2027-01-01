// Show calls' rules (docs/PLAN-show-calls.md step 1; the design: docs/design-round/night-game-journey.md). A call is one question a
// couch (or one person, alone) asks during a show's episode, answered in a tap at each person's own point in it. Pure, so the server,
// the sheet and the tests read one set of rules:
//   - what's offered at a point, worked out from the season's rulebook (Score it's entry shapes), the episode's phase, the groups as
//     it began and what's been scored at your point: never a fixed list (the user, 2026-12-02);
//   - which occurrence a call means (its anchor: a murder asked after the episode's opening one is the next murder);
//   - when it's open for each person (their own clock), how it's decided (the moment someone scores it; research corrects it after;
//     the couch says for its own question), whether it can carry to the next episode, and the night's tally.
import { entryShapes, type Entry, type EntryShapes } from "./formats/rulebook-entry.js";
import { phaseRanges, segmentRange } from "./formats/rulebook-compile.js";
import { momentsFor } from "./formats/rulebook-moments.js";
import type { RulebookBlocks } from "./formats/rulebook-schema";
import { confirmedOf, counting, momentOf, standing as stands, type LiveResult } from "./live-results";
import { shortFlags } from "../stats/words";
import { leaveWords, waysBy, type Way } from "./ways-out";

/** How long a call stays open by default, and the choices: minutes of each person's own clock. */
export const SPANS_MIN = [1, 2, 5] as const;
export const DEFAULT_SPAN_MIN = 2;

/** What a call's answers are: the show's groups, its people, yes or no, choices the maker typed, or the two people it's between. */
export type AnswersKind = "groups" | "people" | "yesNo" | "choices" | "two";
/**
 * What a call asks: who wins a segment, who leaves at one, who does a moment at one (BACKLOG 335: "Who's picked at the Nomination
 * Ceremony?", "Who goes into the Elimination?"), whether anyone does a moment, an over/under on a count, a head to head between two
 * people, or the couch's own question.
 */
export type CallForm = "wins" | "leaves" | "who" | "anyone" | "ou" | "h2h" | "own" | "quote";

/** An over/under's line: a half, so there's no push; its default and its range. A count's is never under 1.5: 0.5 asks what
 *  "Anyone ...?" asks (BACKLOG 335's review, rule 1). */
export const OU_LINE = { def: 2.5, min: 0.5, max: 19.5, count: 1.5 };
/** An over/under's answers for a line, said in its unit when it has one ("Under 45.5 minutes"). */
export const ouOptions = (line: number, unit?: string | null) => [`Under ${line}${unit ? ` ${unit}` : ""}`, `Over ${line}${unit ? ` ${unit}` : ""}`];
/** Your own question's over/under (docs/PLAN-create-a-game.md B0, decision 7; c-own): a half, so nobody ties, up to the minutes an
 *  endurance challenge lasts and past them; counted in minutes, votes or times, or nothing said. The couch says what happened. */
export const OWN_LINE = { def: 2.5, min: 0.5, max: 999.5 };
export const OWN_UNITS = ["minutes", "votes", "times", ""] as const;
/** A unit your own over/under counts in, and its usual line (c-ou's "Your own number · 45 min"): a half, so nobody ties. */
export type OwnUnit = (typeof OWN_UNITS)[number];
export const OWN_UNIT_LINE: Record<OwnUnit, number> = { minutes: 45.5, votes: 3.5, times: 2.5, "": 2.5 };

/**
 * Ask the couch something (docs/PLAN-create-a-game.md B4, the watch along's say it): your words read plainly into your own question,
 * nothing sent. A number in them makes an over/under on it (a whole number becomes the half above it: "lasts 45 min" asks over or
 * under 45.5 minutes; its unit when said), a "who" the cast's faces, anything else Yes or no. No AI makes live calls (BACKLOG 440).
 */
export function readOwn(words: string): { question: string; own: "yesNo" | "people" | "ou"; line: number; unit: OwnUnit } {
  const w = words.trim().replace(/\s+/g, " ");
  const num = /(?:\s+(?:over|under|more than|longer than|at least))?\s+(\d+(?:\.\d+)?)\s*(min(?:ute)?s?|votes?|times?)?\b/i.exec(w);
  if (num) {
    const u = (num[2] ?? "").toLowerCase();
    const unit: OwnUnit = u.startsWith("min") ? "minutes" : u.startsWith("vote") ? "votes" : u.startsWith("time") ? "times" : "";
    const n = Number(num[1]);
    const half = Math.abs(n % 1) === 0.5 ? n : Math.floor(n) + 0.5;
    const question = (w.slice(0, num.index) + w.slice(num.index + num[0].length)).replace(/[\s?.!:]+$/, "").trim();
    return { question: question || w, own: "ou", line: Math.min(OWN_LINE.max, Math.max(OWN_LINE.min, half)), unit };
  }
  return { question: w, own: /^who\b/i.test(w) ? "people" : "yesNo", line: OWN_UNIT_LINE[""], unit: "" };
}
/** Your own question's answers: up to four of your own words. */
export const MAX_OWN_CHOICES = 4;
const ownWords = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/**
 * Your own question, made from the own offer and what the sheet sends: its words, and its answers: Yes or No, up to four of your
 * own, the cast's faces (`people`), or (B0) an over/under (`ou`) on a line in a unit. `{ ask }`, or `{ error }` in words a 400 says.
 */
export function ownAsk(offer: CallAsk, body: { question?: unknown; choices?: unknown; people?: unknown; ou?: unknown; line?: unknown; unit?: unknown }): { ask: CallAsk; error?: undefined } | { ask?: undefined; error: string } {
  const q = ownWords(body.question, 120);
  if (q.length < 3) return { error: "Ask your question in a few words" };
  const question = q.endsWith("?") ? q : `${q}?`;
  if (body.people === true) return { ask: { ...offer, question, answers: "people", options: [] } };
  if (body.ou === true) {
    const line = body.line === undefined ? OWN_LINE.def : Number(body.line);
    if (!Number.isFinite(line) || line < OWN_LINE.min || line > OWN_LINE.max || (line * 2) % 2 !== 1) return { error: `line: a half, ${OWN_LINE.min} to ${OWN_LINE.max}` };
    const unit = body.unit == null ? "" : String(body.unit);
    if (!(OWN_UNITS as readonly string[]).includes(unit)) return { error: `unit: ${OWN_UNITS.filter(Boolean).join(", ")}, or none` };
    // Its question says the line (c-card: "The endurance challenge lasts: over or under 45.5 minutes?"), unless your words already do.
    const said = /over or under|over\/under/i.test(q) ? question : `${q.replace(/[\s?.!:]+$/, "")}: over or under ${line}${unit ? ` ${unit}` : ""}?`;
    return { ask: { ...offer, question: said, answers: "choices", options: ouOptions(line, unit), line, unit: unit || null } };
  }
  const choices = Array.isArray(body.choices) ? [...new Set(body.choices.map((c) => ownWords(c, 40)).filter(Boolean))] : ["Yes", "No"];
  if (choices.length < 2 || choices.length > MAX_OWN_CHOICES) return { error: `Two to ${MAX_OWN_CHOICES} answers` };
  return { ask: { ...offer, question, answers: choices.join() === "Yes,No" ? "yesNo" : "choices", options: choices } };
}
/** A head to head nobody wins (both stayed, the same count): no points either way. Never one of its answers to tap. */
export const EVEN = "Even";

/**
 * What an over/under counts (BACKLOG 335), when it isn't the vote's (the couch says on that one): a moment the rulebook counts in an
 * episode (each person who does it, or each time where it's counted each time), or people leaving by any way out. Over the whole
 * episode ("How many play an idol or advantage tonight?"), so research's results, which carry no times, settle it too; the line
 * starts above what's been counted at the maker's point.
 */
export interface Counted {
  of: "moment" | "out";
  /** The season's ids: the moments (of a moment), the ways out (of leaving). */
  ids: string[];
  /** Counted each time (a person can do it twice a night, as many times as Score it adds it); else once a person a result. */
  eachTime: boolean;
  /** How many at your point (stamped at the maker's when the call's made). */
  sofar: number;
  /** The season's usual number an episode, from research's results so far; null before it has any. */
  usual: number | null;
}

/**
 * A head to head between two people the maker picks (BACKLOG 335), only where the format makes it mean something: who lasts longer
 * (an episode where two or more can leave), who gets more votes at a vote of the cast, who does a moment counted each time more, who
 * gets the higher amount (a judges' score).
 */
export interface Versus {
  by: "lasts" | "votes" | "more" | "score";
  /** The season's ids it reads: the ways out (lasts), the moment (votes: its votes read; more; score). */
  ids: string[];
  segment: string | null;
  /** votes: the vote's ways out (who's out decides it). */
  ways: string[];
}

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
  /** An over/under's line (set in the setup; the offer's is its default). */
  line?: number | null;
  /** Your own over/under's unit (B0): minutes, votes or times; null for none. */
  unit?: string | null;
  /** An over/under on a count: what it counts (absent on the vote's, which the couch says). */
  count?: Counted | null;
  /** A head to head: what decides it (its two people are `options`, chosen in the setup). */
  versus?: Versus | null;
  /** Who does a moment: more than one can be right (everyone picked at the Nomination Ceremony). */
  many?: boolean;
  /** The segment in the show's own words, with "the" where its rulebook says it so ("Tribal Council", "the Round Table"). */
  segmentAt?: string | null;
  /** How many times an episode it usually happens this season (research's results), for the most frequent first; null: unknown,
   *  or every episode (a segment's winner, who leaves). */
  usual?: number | null;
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
  /** Whom it names, and how many times each (a moment counted each time): what an over/under has counted so far. */
  people?: string[];
  units?: number | null;
  slot?: string | null;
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
  /** The season's usual numbers an episode so far (research's results): by the season's moment id, and people leaving. */
  usual?: { moments?: Record<string, number>; out?: number | null } | null;
  /** For somebody watching behind (BACKLOG 1094): what's come up on the season before this episode, moments and ways out by the season's ids. Its rules may have been written with the whole of it read, so
   *  nothing that hasn't come up yet is offered, but for what's in every episode by them, or in every one of the stage it's in. Absent on the night: nobody knows more than the rules do. */
  been?: { moments: ReadonlySet<string>; ways: ReadonlySet<string> } | null;
  /** How many are in the game as the episode began (a head to head on a count compares two of them). */
  people?: number | null;
  /** The show's research says who says each episode's title quote reliably (formats/episode-facts.js factProblem): Title quote is
   *  offered (the gallery pass, part 3: the old Title quote game, now one of the watch along's calls). */
  quote?: boolean;
}

const list = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : []);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const lowerFirst = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);

type Seg = { id: string; name: string; often?: string; phase?: string; from?: string; until?: string; decidedBy?: string; decides?: string };

/** Whether a segment runs this episode: one of a single phase only in it (the finale only on the last episode), one of several while they're on. */
function inPhase(seg: Seg, ctx: OffersCtx, ranges: ReturnType<typeof phaseRanges>): boolean {
  if (seg.often === "onePhase" ? !seg.phase : !seg.from && !seg.until) return true;
  if (seg.often === "onePhase" && seg.phase === "finale") return ctx.lastEpisode != null && ctx.episode === ctx.lastEpisode;
  const r = segmentRange(seg as Parameters<typeof segmentRange>[0], ranges);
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

/* ---- A moment in a call's words ---- */

// A moment's label, said of tonight: "Played an idol or advantage" → "plays an idol or advantage" (who) and "play ..." (how many);
// "At risk at the Nomination Ceremony" → "'s at risk at ..." and "are at risk at ...". The labels are the rulebook's own verb phrases
// (past tense, as research records them), so a few common verbs are turned to tonight's; any other stays as it's written.
const VERBS: Record<string, [string, string]> = {
  sat: ["sits", "sit"], got: ["gets", "get"], went: ["goes", "go"], won: ["wins", "win"], earned: ["earns", "earn"], played: ["plays", "play"],
  had: ["has", "have"], led: ["leads", "lead"], gave: ["gives", "give"], turned: ["turns", "turn"], served: ["serves", "serve"],
  learned: ["learns", "learn"], voted: ["votes", "vote"], did: ["does", "do"], made: ["makes", "make"], found: ["finds", "find"],
  lost: ["loses", "lose"], cried: ["cries", "cry"], received: ["gets", "get"], formed: ["forms", "form"], started: ["starts", "start"],
  completed: ["completes", "complete"], accepted: ["accepts", "accept"], arrived: ["arrives", "arrive"], used: ["uses", "use"],
  skipped: ["skips", "skip"], took: ["takes", "take"], broke: ["breaks", "break"], beat: ["beats", "beat"], quit: ["quits", "quit"],
};
const IS_WORDS = new Set(["in", "on", "at", "out", "put", "named", "sent", "chosen", "given", "taken", "left"]);

/**
 * The label as "Who ___?" and "How many ___ tonight?" take it; null for anything that isn't a verb phrase about someone (a sentence,
 * "A guest complains ...", "Crew members continue ..."; a role's condition, "As a Traitor, ..."), which the calls say as it's written.
 */
export function phraseOf(label: string, question?: string | null): { one: string; many: string } | null {
  const words = label.trim().split(/\s+/);
  const first = (words[0] ?? "").toLowerCase();
  const rest = words.slice(1).join(" ");
  const tail = (s: string, many: boolean) => s.replace(/\band survived\b/, many ? "and survive" : "and survives").trim();
  const v = VERBS[first];
  if (v) return { one: tail(`${v[0]} ${rest}`, false), many: tail(`${v[1]} ${rest}`, true) };
  if (IS_WORDS.has(first) || /(ed|en)$/.test(first) || (!!question && /\bwho (was|were)\b/i.test(question) && /^[a-z]+$/.test(first) && /(ed|en|t)$/.test(first)))
    return { one: tail(`'s ${first} ${rest}`, false), many: tail(`are ${first} ${rest}`, true) };
  // Already tonight's ("Cries on camera").
  if (first.length > 3 && /[^s]s$/.test(first) && words.length > 1) return { one: tail(`${first} ${rest}`, false), many: tail(`${first.replace(/ies$/, "y").replace(/([^s])s$/, "$1")} ${rest}`, true) };
  return null;
}
const whoAsks = (p: { one: string }) => `Who${p.one.startsWith("'") ? "" : " "}${p.one}?`;

/** A label longer than this doesn't go in a question (BACKLOG 335's review: "never put a long label in a question"). */
export const LONG_LABEL = 36;

/**
 * A segment in its show's own words (the review's rule 5: data, never a show's own rule in code): "the Round Table" where the
 * rulebook's text says it with "the", "Tribal Council" where it says it without ("at Tribal Council", "goes to Tribal Council"), and
 * `said: false` where it never says it after a word that would show which ("Reward challenge"), so the question doesn't need one.
 */
export function segmentWords(text: string, name: string): { words: string; said: boolean } {
  const n = name.replace(/^the\s+/i, "");
  if (/^the\s/i.test(name)) return { words: `the ${n}`, said: true };
  const re = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const withThe = (text.match(new RegExp(`\\bthe\\s+${re}\\b`, "gi")) ?? []).length;
  const bare = (text.match(new RegExp(`\\b(?:at|to|in|into|from|for|before|after|during|skips?|wins?|won|lose|loses|lost)\\s+${re}\\b`, "gi")) ?? []).length;
  return { words: withThe > bare ? `the ${n}` : n, said: withThe + bare > 0 };
}

/* ---- Counting, for an over/under and a head to head ---- */

/** A result as counting reads it. */
type Countable = Pick<Scored, "kind" | "moment" | "method" | "people" | "units">;

/** What one result adds to a count: each person it names (times each, for a moment counted each time), or the people who left. */
function countIn(c: Pick<Counted, "of" | "ids" | "eachTime">, r: Countable): number {
  const people = r.people?.length ?? 0;
  if (c.of === "out") return r.kind === "elimination" && !!r.method && c.ids.includes(r.method) ? people : 0;
  if (r.kind !== "event" || !c.ids.includes(r.moment)) return 0;
  return c.eachTime ? (r.units ?? 1) * Math.max(1, people) : Math.max(1, people);
}

/** How many at your point: each result scored once (two answers in one slot, the first). */
export function countSoFar(c: Pick<Counted, "of" | "ids" | "eachTime">, scored: Scored[]): number {
  const slots = new Set<string>();
  let n = 0;
  for (const s of scored) {
    if (s.slot) {
      if (slots.has(s.slot)) continue;
      slots.add(s.slot);
    }
    n += countIn(c, s);
  }
  return n;
}

/** An over/under's starting line: the season's usual number to the half, else `def`, always above what's been counted already. */
export function lineFor(sofar: number, usual: number | null | undefined, def: number): number {
  return Math.min(OU_LINE.max, Math.max(sofar + 0.5, usual != null && Number.isFinite(usual) ? Math.floor(usual) + 0.5 : def));
}

/**
 * What the sheet offers at your point, in the order For now leads with: each segment still to come that names a winner (in the
 * rulebook's order), then who leaves (the next one, once it's happened at your point) and the over/under on its votes, then who does
 * a moment at a segment still to come, the over/unders on what the rulebook counts in an episode, the head to heads the format makes
 * mean something, whether anyone does an any-time moment, then your own question. Never a segment the episode doesn't have
 * (another phase's, the finale's before the finale), never one already scored at your point, groups as answers only while there are
 * two or more. A show with nothing to call: your own only. Everything from the rulebook (BACKLOG 335: every show gets the calls its
 * format supports and none it doesn't).
 */
export function callOffers(ctx: OffersCtx): CallAsk[] {
  const blocks = (isObj(ctx.blocks) ? ctx.blocks : {}) as Partial<RulebookBlocks>;
  const own: CallAsk = { id: "own", form: "own", question: "", answers: "yesNo", options: ["Yes", "No"], segment: null, segmentName: null, entry: null, scoreMoment: null, moments: [], ways: [], next: false, settler: "couch" };
  const shapes: EntryShapes = entryShapes(blocks);
  const ranges = blocks.season ? phaseRanges(blocks as RulebookBlocks, ctx.phaseStarts ?? {}) : {};
  const segs = new Map(list(blocks.segments as Seg[] | undefined).filter(isObj).map((s) => [s.id, s]));
  const grouped = ctx.groups.length >= 2;
  const momentOn = new Map(momentsFor(blocks as RulebookBlocks).map((m) => [m.id, m]));
  /** What says a moment happened besides itself: the one that stands in for it. */
  const standIns = (id: string) => [...momentOn.values()].filter((m) => m.instead === id).map((m) => m.id);
  // Results name the season's own ids: the offers do too, so a call and the results that answer it meet on them.
  const ev = (m: string) => ctx.aliases?.events?.[m] ?? m;
  const ex = (w: string) => ctx.aliases?.exits?.[w] ?? w;
  const base = { answers: "people" as AnswersKind, options: [] as string[], entry: null as string | null, scoreMoment: null as string | null, moments: [] as string[], ways: [] as string[], next: false };
  const wins: CallAsk[] = [];
  const leaves: CallAsk[] = [];
  const ous: CallAsk[] = [];
  const whos: CallAsk[] = [];
  const counts: CallAsk[] = [];
  const versus: CallAsk[] = [];
  const text = JSON.stringify(blocks);
  const at = (seg: Seg) => segmentWords(text, seg.name);
  const twistName = new Map(list(blocks.twists as { id: string; name: string }[] | undefined).filter(isObj).map((t) => [t.id, t.name]));
  const usualOf = (m: string): number | null => ctx.usual?.moments?.[ev(m)] ?? null;
  // A moment a call can ask about (the review of BACKLOG 335): one someone can see happen (never one its rulebook says recaps report
  // patchily, rule 6) whose words read alone (its short name not flagged by the column check, BACKLOG 360, and its label not too long
  // for a question, rule 3).
  const met = (m: string) => !ctx.been || ctx.been.moments.has(ev(m));
  const known = (seg: Seg, e?: Entry) =>
    !ctx.been || seg.often !== "someEpisodes" || (e ? e.moments.some(met) : false) || shapes.segments.some((s) => s.id === seg.id && s.entries.some((x: Entry) => x.moments.some(met) || (x.wayOut ?? []).some((w) => ctx.been!.ways.has(ex(w))))) || waysBy(blocks, seg.id).some((w) => ctx.been!.ways.has(ex(w.id)));
  const askable = (m: string): boolean => {
    const mo = momentOn.get(m) as (ReturnType<typeof momentsFor>[number] & { reliability?: string; short?: string }) | undefined;
    if (!mo || mo.off || mo.reliability === "patchy") return false;
    const chip = mo.from.segment ? (segs.get(mo.from.segment)?.name ?? "") : mo.from.twist ? (twistName.get(mo.from.twist) ?? "") : "Any time";
    return mo.label.length <= LONG_LABEL && !shortFlags(mo.short ?? mo.label, mo.label, chip).length;
  };
  // An over/under on what an entry counts (a moment each person does, or each time), and a head to head on one counted for two.
  const countOffer = (e: Entry, seg: Seg | null) => {
    const m = e.moments[0];
    if (!askable(m)) return;
    const eachTime = e.type === "count" || e.type === "tally" || e.type === "tallyWho";
    const label = momentOn.get(m)?.label ?? e.label;
    // Someone's deed ("Played an idol or advantage"), not the episode's ("The charter gratuity amount is revealed").
    const deed = phraseOf(label, momentOn.get(m)?.ask?.question);
    const usual = usualOf(m);
    // Rule 1: only where the season's usual makes a line of 1.5 or more; below that it asks what "Anyone ...?" asks. People are
    // counted only for someone's deed (how many do it), never a moment of the episode's.
    if (usual != null && Math.floor(usual) >= 1 && (eachTime || deed)) {
      const c: Counted = { of: "moment", ids: [ev(m)], eachTime, sofar: 0, usual };
      c.sofar = countSoFar(c, ctx.scored);
      const line = lineFor(c.sofar, c.usual, 1.5);
      counts.push({
        ...base, id: `ou:${m}`, form: "ou", question: !eachTime && deed ? `How many ${deed.many} tonight?` : `${label}: how many times tonight?`, answers: "choices", options: ouOptions(line),
        segment: seg?.id ?? null, segmentName: seg?.name ?? null, moments: c.ids, settler: settlerOf(blocks, [m]), line, count: c, usual,
      });
    }
    // Rule 2: who does it more, of two, only on someone's deed counted each time for them, and only where one person's usual (the
    // season's an episode over everyone in) makes "more" likely to have a winner: half a time an episode or more each, so two of
    // them are level (mostly at none) under half the time.
    const each = usual != null && ctx.people ? usual / ctx.people : null;
    if ((e.type === "count" || e.type === "tallyWho") && deed && each != null && each >= 0.5)
      versus.push({
        ...base, id: `h2h:more:${m}`, form: "h2h", question: `${label}: who does it more tonight?`, answers: "two",
        segment: seg?.id ?? null, segmentName: seg?.name ?? null, moments: [ev(m)], settler: settlerOf(blocks, [m]), versus: { by: "more", ids: [ev(m)], segment: seg?.id ?? null, ways: [] }, usual,
      });
  };
  let leaving = 0;
  for (const shape of shapes.segments) {
    const seg = segs.get(shape.id);
    if (!seg || !inPhase(seg, ctx, ranges) || !known(seg)) continue;
    const ways = waysBy(blocks, seg.id).map((w) => ex(w.id));
    if (ways.length) leaving++;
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
        // In the show's words (rule 5): "Who wins the Daily challenge?"; where its rulebook never says which, no article to guess:
        // "Who wins tonight's Reward challenge?".
        const w = at(seg);
        wins.push({
          id: `wins:${seg.id}`, form: "wins", question: `Who wins ${w.said ? w.words : `tonight's ${seg.name}`}?`, answers: asGroups ? "groups" : "people", options: asGroups ? [...ctx.groups] : [],
          segment: seg.id, segmentName: seg.name, entry: e.key, scoreMoment: own[0] ?? null, moments, ways: [], next: false, settler: settlerOf(blocks, e.moments), segmentAt: w.words,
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
      if (seg.decidedBy === "vote" && !scoredHere && shape.entries.some((x: Entry) => x.type === "votes"))
        ous.push({
          id: `ou:${seg.id}`, form: "ou", question: `Votes against whoever's ${words}: over or under ${OU_LINE.def}?`, answers: "choices", options: ouOptions(OU_LINE.def),
          segment: seg.id, segmentName: seg.name, entry: null, scoreMoment: null, moments: [], ways, next: false, settler: "couch", line: OU_LINE.def, segmentAt: at(seg).words,
        });
      leaves.push({
        id: `leaves:${seg.id}`, form: "leaves", question: `Who's ${words}${scoredHere ? " next" : ""}?`, answers: "people", options: [],
        segment: seg.id, segmentName: seg.name, entry: e?.key ?? null, scoreMoment: null, moments: [], ways, next: scoredHere > 0, settler: "research", segmentAt: at(seg).words,
      });
    }
    if (scoredHere) continue;
    // Who does a moment the rulebook names at this segment (BACKLOG 335 step 2): picked, saved, chosen, sat out, blamed; who goes into a
    // head to head only some take part in (the Challenge's Elimination, Survivor's fire-making). Never its winner (Who wins asks that).
    const winIds = new Set([`${seg.id}Won`, `${seg.id}GroupWon`, `${seg.id}First`, `${seg.id}Second`, `${seg.id}Third`, `${seg.id}Last`, `${seg.id}Lost`]);
    for (const e of shape.entries) {
      const named = e.type === "save" ? e.moments : e.type === "any" || e.type === "exactly" || e.type === "one" ? e.moments.slice(0, 1) : [];
      for (const m of named) {
        if (winIds.has(m) || /Votes$|Majority$/.test(m) || !askable(m)) continue;
        const mo = momentOn.get(m);
        // (One somebody named by hand is this season's own: behind, only once it's come up.)
        if (mo?.from.custom && !met(m)) continue;
        const p = phraseOf(mo?.label ?? e.label, mo?.ask?.question);
        if (!p) continue;
        const scoreable = e.type === "any" || e.type === "one";
        whos.push({
          ...base, id: `who:${m}`, form: "who", question: whoAsks(p), segment: seg.id, segmentName: seg.name, entry: scoreable ? e.key : null, scoreMoment: scoreable ? m : null,
          moments: [ev(m)], settler: settlerOf(blocks, [m]), many: e.type !== "one", segmentAt: at(seg).words, usual: usualOf(m),
        });
      }
      if (e.type === "faceOff" && (seg as { takesPart?: string }).takesPart === "atRisk") {
        const ms = e.moments.filter((m) => m === `${seg.id}Won` || m === `${seg.id}Lost`);
        whos.push({ ...base, id: `who:${seg.id}`, form: "who", question: `Who goes into ${at(seg).words}?`, segment: seg.id, segmentName: seg.name, moments: ms.map(ev), ways, settler: settlerOf(blocks, ms), many: true, segmentAt: at(seg).words });
      }
      if (e.type === "any" || e.type === "count" || e.type === "tally" || e.type === "tallyWho") countOffer(e, seg);
      // Who gets more votes, of two: a vote of the cast, read vote by vote (Score it's), decided once it's said who's out.
      if (e.type === "votes") {
        const read = e.moments.find((m) => m.endsWith("SurvivedVotes")) ?? `${e.key}SurvivedVotes`;
        versus.push({
          ...base, id: `h2h:votes:${seg.id}`, form: "h2h", question: `Who gets more votes at ${at(seg).words}?`, answers: "two", segment: seg.id, segmentName: seg.name,
          moments: [ev(read)], ways, settler: "research", versus: { by: "votes", ids: [ev(read)], segment: seg.id, ways }, segmentAt: at(seg).words,
        });
      }
      // Who gets the higher number (a judges' score), of two.
      if (e.type === "amount" && e.moments.length && askable(e.moments[0])) {
        const m = e.moments[0];
        versus.push({
          ...base, id: `h2h:score:${m}`, form: "h2h", question: `${e.label.replace(/^Each\s+(\w)/i, (_: string, c: string) => c.toUpperCase())}: who's higher tonight?`, answers: "two", segment: seg.id, segmentName: seg.name,
          moments: [ev(m)], settler: settlerOf(blocks, [m]), versus: { by: "score", ids: [ev(m)], segment: seg.id, ways: [] }, segmentAt: at(seg).words,
        });
      }
    }
  }
  // How many leave tonight: only where two or more can (two segments sending someone home this episode); and, there, who of two
  // lasts longer. Survivor's Tribal alone has neither; The Traitors' murder and Round Table have both.
  const out = list(blocks.waysOut as Way[] | undefined).filter((w) => isObj(w) && w.means === "out").map((w) => ex(w.id));
  if (leaving >= 2 && out.length) {
    const c: Counted = { of: "out", ids: out, eachTime: false, sofar: 0, usual: ctx.usual?.out ?? null };
    c.sofar = countSoFar(c, ctx.scored);
    // Never under 1.5 (rule 1): two segments can send someone home, so "over 0.5" would only ask whether anyone goes.
    const line = Math.max(1.5, lineFor(c.sofar, c.usual, 1.5));
    counts.unshift({ ...base, id: "ou:out", form: "ou", question: "How many go home tonight?", answers: "choices", options: ouOptions(line), segment: null, segmentName: null, ways: out, settler: "research", line, count: c, usual: c.usual });
    versus.unshift({ ...base, id: "h2h:lasts", form: "h2h", question: "Who lasts longer tonight?", answers: "two", segment: null, segmentName: null, ways: out, settler: "research", versus: { by: "lasts", ids: out, segment: null, ways: out } });
  }
  // Any time: the counted moments no segment holds (a twist's, each time someone cries).
  const twisty = new Set(momentsFor(blocks as RulebookBlocks).filter((m) => !!m.from.twist).map((m) => m.id));
  for (const e of shapes.anyTime) {
    if (!e.moments.length) continue;
    if (e.type === "any" && e.moments.every((m) => twisty.has(m))) countOffer(e, null);
    else if (e.type === "count" || e.type === "tally" || e.type === "tallyWho") countOffer(e, null);
  }
  // Anyone: a twist's moment (an idol, a shield, a journey), yes or no: what can happen any time in an episode. Never a way out
  // (a who-leaves question) or a moment of the season's end. Every one offered before BACKLOG 335 stays offered (the user,
  // 2026-12-05): they read fine as questions and sit under All calls, so the review's rules 3 and 6 are the new kinds' only.
  const anyone: CallAsk[] = shapes.anyTime
    .filter((e: Entry) => (e.type === "any" || e.type === "one") && e.moments.length && e.moments.every((m) => twisty.has(m)) && e.moments.some(met) && !momentOn.get(e.moments[0])?.instead)
    .map((e: Entry) => ({
      id: `anyone:${e.moments[0]}`, form: "anyone" as const, question: `Anyone ${lowerFirst(momentOn.get(e.moments[0])?.asks ?? e.label)}?`, answers: "yesNo" as const, options: ["Yes", "No"],
      segment: null, segmentName: null, entry: e.key, scoreMoment: e.moments[0], moments: [e.moments[0], ...standIns(e.moments[0])].map(ev), ways: [], next: false, settler: settlerOf(blocks, e.moments.slice(0, 1)), usual: usualOf(e.moments[0]),
    }));
  // The season's most frequent first within each kind (rule 4: a chip shows its first four), the rulebook's order among equals.
  // How many go home leads its kind: two segments send someone home every episode it's offered on.
  const key = (x: CallAsk) => (x.id === "ou:out" ? Infinity : (x.usual ?? -1));
  const often = (xs: CallAsk[]) => xs.map((x, i) => [x, i] as const).sort(([a, i], [b, j]) => key(b) - key(a) || i - j).map(([x]) => x);
  // Who says the title quote (the gallery pass, part 3): asked of the cast, settled by research's episode fact, never scored live.
  const quote: CallAsk[] = ctx.quote
    ? [{ ...base, id: "quote", form: "quote", question: "Who says the title quote?", segment: null, segmentName: null, settler: "research" }]
    : [];
  return [...wins, ...leaves, ...quote, ...ous, ...often(whos), ...often(counts), ...versus, ...often(anyone), own];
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

/** Whether somebody may be told a call's words, as a line's (said.ts): one made from what's offered says nothing of what's happened, so it's there
 *  before they start; a question its maker typed may say anything, so it's heard at its moment on their own clock, or once they've seen the episode. */
export const mayHear = (call: Pick<ShowCall, "madeAtMs"> & { ask: Pick<CallAsk, "form"> }, p: { mine: boolean; seen: boolean; atMs: number | null }): boolean =>
  call.ask.form !== "own" || p.mine || p.seen || (p.atMs !== null && p.atMs >= call.madeAtMs);

/** When it closes on everyone's clock, ms into the episode. */
export const closesAtMs = (call: Pick<ShowCall, "madeAtMs" | "spanMs">) => call.madeAtMs + call.spanMs;

/** From when somebody may say what happened, on their own clock: once it's closed there. Ended by its maker it's closed for everybody, so from where it was made. */
export const sayFromMs = (call: Pick<ShowCall, "madeAtMs" | "spanMs" | "ended">) => (call.ended ? call.madeAtMs : closesAtMs(call));

/* ---- How it's decided ---- */

/** A community result as a call reads it: `callId` when it was scored from the call's shortcut or card. */
export type CallResult = LiveResult & { callId?: string | null };

/**
 * Research's word on a call's anchored occurrence: who (or Yes / No, one of a head to head's two, Even), everyone it was (who does a
 * moment, where more than one can be), how many (an over/under on a count), not shown in this episode, or it couldn't tell.
 */
export interface ResearchWord {
  answer?: string | null;
  answers?: string[] | null;
  count?: number | null;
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
  /** The answer that counts, as it's said ("Ann, Bob" where several are right), or null while undecided. */
  answer: string | null;
  /** Every answer that's right (empty while undecided, or for a head to head nobody wins: Even). */
  answers: string[];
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

/** The episode's end on a person's clock: an over/under is Under, a head to head on a count decided, once they reach it. */
export interface EpisodeEnd {
  atMs: number;
  reached: boolean;
}

/** What decisionOf reads beyond the results: the episode's end, and the viewer's clock (who does a moment names only who reached it). */
export interface DecideOpts {
  end?: EpisodeEnd | null;
  upTo?: number;
  /** The moment of the viewer's clock a result is at, where that isn't its own (two-copies.ts). */
  reach?: (r: CallResult) => number;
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
  if (r.kind === "elimination") return (call.ask.form === "leaves" || call.ask.form === "who") && !!r.method && call.anchor.ways.includes(r.method);
  if (call.ask.form === "leaves" || !call.anchor.moments.includes(r.moment)) return false;
  return call.ask.form === "anyone" || !call.anchor.segment || r.segment === call.anchor.segment;
}

/** An over/under's line: the one it was made with (an older call's from its answers). */
export const lineOf = (ask: Pick<CallAsk, "line" | "options">): number => ask.line ?? (Number(String(ask.options[0] ?? "").replace(/^Under /, "")) || OU_LINE.def);

const none: Decision = { answer: null, answers: [], source: null, atMs: null, corrected: null, notShown: false, split: false };
/** Decided live, one answer (Even: nobody's). */
const scoredAs = (answer: string, atMs: number, more: Partial<Decision> = {}): Decision => ({ ...none, answer, answers: answer === EVEN ? [] : [answer], source: "score", atMs, ...more });

/** An over/under on a count: Over the moment the count passes the line, Under once you reach the episode's end without it. */
function countDecision(call: ShowCall, results: CallResult[], end: EpisodeEnd | null): Decision {
  const c = call.ask.count!;
  const line = lineOf(call.ask);
  const keep = counting(results);
  const items = results.filter((r) => keep.has(r.id) && countIn(c, r) > 0).sort((a, b) => momentOf(a) - momentOf(b));
  let n = 0;
  for (const r of items) {
    n += countIn(c, r);
    if (n > line) return scoredAs(`Over ${line}`, Math.max(momentOf(r), call.madeAtMs));
  }
  return end?.reached ? scoredAs(`Under ${line}`, Math.max(end.atMs, call.madeAtMs)) : none;
}

/**
 * A head to head between its two: who lasts longer (the first of them to leave loses; neither, or both at once, is Even), who gets
 * more votes (once it's said who's out at that vote), who does a moment more (at the episode's end), the higher number (once both
 * have one).
 */
function versusDecision(call: ShowCall, results: CallResult[], end: EpisodeEnd | null): Decision {
  const v = call.ask.versus!;
  const [a, b] = call.ask.options;
  const keep = counting(results);
  const after = results.filter((r) => keep.has(r.id) && momentOf(r) > call.anchor.afterMs).sort((x, y) => momentOf(x) - momentOf(y));
  const names = (r: LiveResult, p: string) => r.people.includes(p);
  const pick = (x: number, y: number, at: number) => scoredAs(x === y ? EVEN : x > y ? a : b, at);
  if (v.by === "lasts") {
    const first = after.find((r) => r.kind === "elimination" && !!r.method && v.ids.includes(r.method) && (names(r, a) || names(r, b)));
    if (first) return scoredAs(names(first, a) && names(first, b) ? EVEN : names(first, a) ? b : a, momentOf(first));
    return end?.reached ? scoredAs(EVEN, Math.max(end.atMs, call.madeAtMs)) : none;
  }
  const of = (p: string, rs: LiveResult[]) => rs.filter((r) => r.kind === "event" && v.ids.includes(r.moment) && names(r, p));
  if (v.by === "votes") {
    const out = after.find((r) => r.kind === "elimination" && !!r.method && v.ways.includes(r.method));
    if (!out) return none;
    const votes = (p: string) => Math.max(0, ...of(p, after).map((r) => r.votes ?? 0));
    return pick(votes(a), votes(b), momentOf(out));
  }
  if (v.by === "score") {
    const [ra, rb] = [of(a, after), of(b, after)];
    if (!ra.length || !rb.length) return none;
    const amount = (rs: LiveResult[]) => rs.reduce((m, r) => Math.max(m, r.units ?? 0), 0);
    return pick(amount(ra), amount(rb), Math.max(...[...ra, ...rb].map(momentOf)));
  }
  if (!end?.reached) return none;
  const times = (p: string) => of(p, results.filter((r) => keep.has(r.id))).reduce((n, r) => n + (r.units ?? 1), 0);
  return pick(times(a), times(b), Math.max(end.atMs, call.madeAtMs));
}

/** Research's word as answers: a count against the line, everyone it named, or its one answer. */
function researchAnswers(call: ShowCall, w: ResearchWord): string[] | null {
  if (call.ask.form === "ou" && typeof w.count === "number") {
    const line = lineOf(call.ask);
    return [w.count > line ? `Over ${line}` : `Under ${line}`];
  }
  if (w.answers?.length) return [...w.answers];
  return w.answer ? [w.answer] : null;
}
const sameAnswers = (x: string[], y: string[]) => x.length === y.length && x.every((a) => y.includes(a));
const saidAs = (answers: string[]) => (answers.length ? answers.join(", ") : EVEN);

/**
 * How a call stands: decided the moment someone scores it (no draft: the user, 2026-12-02), from a result scored from the call
 * itself first, else the first matching result after the maker's point; two different answers standing are a split and the most
 * recently confirmed counts. Who does a moment where several can: everyone scored up to your clock (`upTo`), decided at the first.
 * An over/under on a count: Over the moment the count passes the line, Under at the episode's end (`end`). A head to head: as its
 * kind (versusDecision). The couch's own question and the vote's over/under: what its people said, the most recent confirmed.
 * Research's word on the anchored occurrence, once in, replaces it (`corrected` when it differs); research saying it wasn't shown
 * leaves it undecided.
 */
export function decisionOf(call: ShowCall, results: CallResult[], research: ResearchWord | null = null, said: Said[] = [], early = false, opts: DecideOpts = {}): Decision {
  const end = opts.end ?? null;
  const form = call.ask.form;
  let live: Decision = none;
  // The couch's own question and the vote's over/under: what the couch said (research's word replaces it below).
  if (form === "own" || (form === "ou" && !call.ask.count)) {
    if (said.length) {
      const last = said.reduce((a, b) => (b.confirmedAt > a.confirmedAt ? b : a));
      live = { ...none, answer: last.answer, answers: [last.answer], source: "couch", atMs: Math.max(...said.filter((s) => s.answer === last.answer).map((s) => s.atMs)), split: new Set(said.map((s) => s.answer)).size > 1 };
    }
  } else if (form === "ou") live = countDecision(call, results, end);
  else if (form === "h2h") live = versusDecision(call, results, end);
  else {
    const ours = results.filter((r) => about(call, r));
    const keep = counting(ours);
    const standing = ours.filter((r) => keep.has(r.id) || r.callId === call.id);
    const explicit = standing.filter((r) => r.callId === call.id);
    const pool = explicit.length ? explicit : standing;
    if (pool.length && form === "who" && call.ask.many) {
      // Everyone scored for it, as far as your clock reaches (never a name scored ahead of you): decided at the first.
      const first = Math.min(...pool.map(momentOf));
      const seen = pool.filter((r) => momentOf(r) <= first || (opts.reach ?? momentOf)(r) <= (opts.upTo ?? Infinity)).sort((x, y) => momentOf(x) - momentOf(y));
      const answers = [...new Set(seen.flatMap((r) => r.people))];
      if (answers.length) live = { ...none, answer: answers.join(", "), answers, source: "score", atMs: first };
    } else if (pool.length) {
      // The first occurrence after the maker's point; within it, the most recently confirmed answer.
      const first = Math.min(...pool.map(momentOf));
      const at = pool.filter((r) => momentOf(r) - first <= 120_000);
      const r = at.reduce((a, b) => (confirmedOf(b) > confirmedOf(a) ? b : a));
      // Two answers still standing for the same occurrence: a split (Which is right?), even though only one counts.
      const answers = new Set(ours.filter((x) => stands(x) && Math.abs(momentOf(x) - first) <= 120_000).map((x) => answerOf(call, x)).filter(Boolean));
      const answer = answerOf(call, r);
      if (answer) live = scoredAs(answer, momentOf(r), { split: answers.size > 1 });
    }
  }
  if (!research || research.unsure) return live;
  // Early (before the final run), research only confirms: it decides what nobody scored, never overrules the couch or says it
  // wasn't shown (the user, 2026-12-02). From the final run it corrects silently.
  if (research.notShown) return live.answer || early ? live : { ...none, notShown: true };
  const word = researchAnswers(call, research);
  if (!word) return live;
  const answers = word.filter((a) => a !== EVEN);
  const even = word.includes(EVEN);
  const agrees = live.answer != null && (even ? live.answer === EVEN : sameAnswers(live.answers, answers));
  if (live.answer && !agrees) return early ? live : { ...live, answer: saidAs(answers), answers, source: "research", corrected: { was: live.answer }, split: false };
  if (live.answer) return live;
  return { ...none, answer: saidAs(answers), answers, source: "research" };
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

/** The answers that are right for a decision (an older decision has only its one answer). */
export const rightOf = (d: Pick<Decision, "answer"> & { answers?: string[] }): string[] => (d.answers?.length ? d.answers : d.answer && d.answer !== EVEN ? [d.answer] : []);

/** Calls tonight: each person's right calls among the decided ones, most first (ties by name order of first appearance). */
export function tally(calls: { id: string; decision: Pick<Decision, "answer"> & { answers?: string[] } }[], answers: Answer[]): { userId: string; points: number }[] {
  const right = new Map<string, number>();
  for (const a of answers) {
    if (a.takenBack) continue;
    if (!right.has(a.userId)) right.set(a.userId, 0);
    const c = calls.find((x) => x.id === a.callId);
    if (c && rightOf(c.decision).includes(a.answer)) right.set(a.userId, right.get(a.userId)! + 1);
  }
  return [...right].map(([userId, points]) => ({ userId, points })).sort((a, b) => b.points - a.points);
}
