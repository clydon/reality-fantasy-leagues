import StateLogic from "./state-logic.js";
import { applyDecision, inTurn, type CastRef, type DecisionFact } from "./decision-apply";
import type { EntryShapes } from "./formats/rulebook-entry.js";
import type { LeagueState } from "./types";
import { LATE_MS } from "./watch-along";

// Community scoring's rules (docs/PLAN-community-scoring.md): a live draft score while a couch watches. Pure, so the server
// (src/lib/server/live-results.ts), the screens and the tests read one set of rules.
//
// A result is what someone scored at a moment of the episode: a moment (the season's event id) for one or more people, or a way
// out (an elimination's method). Everyone who adds the same one agrees with it (no doubling), and it belongs at the latest
// moment any of them gave (B1: never before it happened). A result in a `slot` has one answer: the segment's winner, who went
// home, the nominees as a set. Two different answers in one slot are a split, and the most recently confirmed counts (B1b, with
// approach B: adding your own confirms it, as does tapping a side). Each tap reaches a person once their own clock is 30 s past
// its moment (their own, and one made in their together session, at once), and someone else's result reaches them once its
// latest tap has; covered until they tap it, never once they've hidden it. Once research's results for the episode
// are in, a result they contradict stops counting and never reaches anyone who hasn't seen it; one they agree with reaches later
// viewers as research's (the user, 2026-11-28). The draft standings are the engine's own scoring of a copy of the league with
// the counting results added as facts (applyDecision, computeScores): never written into a league, never a final score.

export type WatchMode = "stream" | "live";

/** One person's adding or confirming of a result. */
export interface LiveTap {
  userId: string;
  /** Where their clock was, ms into the episode; read for somebody on another kind of copy, where that is on theirs (two-copies.ts), and `minute` is its own. */
  at: number;
  minute?: number;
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
  /** For a moment counted each time: how many times, for each of `people` (1 a result); for an amount, the number. */
  units?: number | null;
  /** A group's win: the group (its `people` are its members at that episode, as the season's groups had them when it was added). */
  group?: string | null;
  /** Who then on whom: whom `people` played it on, and the moment it records for them. */
  on?: string[];
  onMoment?: string | null;
  /** A team's member, on a show of teams of two: which of its two did it, by first name. It scores nothing. */
  member?: string | null;
  /** Votes, vote by vote: how many votes its one person got, as whoever tapped them counted. */
  votes?: number | null;
  taps: LiveTap[];
}

/** What makes two adds the same result. */
export type ResultKey = Pick<LiveResult, "kind" | "moment" | "method" | "people" | "segment" | "group" | "on" | "member" | "votes" | "units"> & { slot?: string | null };
const sameSet = (a: string[] = [], b: string[] = []) => a.length === b.length && [...a].sort().every((p, i) => p === [...b].sort()[i]);

/**
 * Two adds are the same result: the same moment or way out, the same segment, the same people (for a group's win, the same
 * group, whoever its members were taken to be), and the same whom, member, count of votes and number (an amount's); and, where
 * both say it, the same slot (who went home at the second vote isn't who went home at the first).
 */
export function sameResult(a: ResultKey, b: ResultKey): boolean {
  if (a.kind !== b.kind || a.moment !== b.moment || (a.method ?? null) !== (b.method ?? null) || (a.segment ?? null) !== (b.segment ?? null)) return false;
  if (a.slot !== undefined && b.slot !== undefined && (a.slot ?? null) !== (b.slot ?? null)) return false;
  if ((a.group ?? null) !== (b.group ?? null) || (a.member ?? null) !== (b.member ?? null) || (a.votes ?? null) !== (b.votes ?? null) || !sameSet(a.on, b.on)) return false;
  if (a.units != null && b.units != null && a.units !== b.units) return false;
  return a.group ? true : sameSet(a.people, b.people);
}

/* ---- What one add records ---- */

/**
 * What an add names: nobody, maybe one, one, any, exactly `count`, a group (or one, `groupOrOne`), a team and its member, who then
 * whom, one and their votes, one and a number; or who went home at a vote (`out`: one, two at one vote, or nobody, said as such).
 */
export type Wants = "none" | "oneOrNone" | "one" | "any" | "exactly" | "group" | "groupOrOne" | "member" | "whom" | "votes" | "amount" | "out";

/** The most of one stage a night: Score it numbers each vote-out of the night (the first, the second...), and each win of a
 *  one-answer moment (a finale's two immunity challenges: BACKLOG 569), one answer each. */
export const VOTES_A_NIGHT = 9;
/** Who went home at a vote has one answer per vote of the night: the first's slot is `${entry}:out`, a later one's `${entry}:out:2`. */
export const outSlot = (entry: string, vote = 1) => `${entry}:out${vote > 1 ? `:${vote}` : ""}`;
/** Which vote of the night a slot is (1 for the first), or null for a slot that isn't a vote's. */
export function voteOfSlot(slot: string | null | undefined): number | null {
  const m = /:out(?::(\d+))?$/.exec(slot ?? "");
  return m ? Number(m[1] ?? 1) : null;
}
/**
 * A one-answer moment has one answer per time it happens tonight (BACKLOG 569: the finale's two immunity challenges), as the vote
 * does: the first's slot is `${entry}:${moment}` (the slot it always had), a later one's `${entry}:${moment}:2`.
 */
export const momentSlot = (entry: string, moment: string, nth = 1) => `${entry}:${moment}${nth > 1 ? `:${nth}` : ""}`;
/** Which of the night a one-answer slot is (1 for the first): a vote's or a moment's. */
export function nthOfSlot(slot: string | null | undefined): number {
  const vote = voteOfSlot(slot);
  if (vote != null) return vote;
  const m = /^[^:]+:[^:]+:(\d+)$/.exec(slot ?? "");
  return m ? Number(m[1]) : 1;
}

/** What an add records, from its Score it entry, before its names are checked against the cast. */
export interface LiveRecord {
  entry: string;
  kind: "event" | "elimination";
  moment: string;
  method: string | null;
  onMoment: string | null;
  segment: string | null;
  /** The one answer it gives (a split when two differ), per person when `slotByPerson` (`${slot}:${name}`); null: answers add up. */
  slot: string | null;
  slotByPerson: boolean;
  /** A moment counted each time (adds two minutes apart are two happenings). */
  eachTime: boolean;
  wants: Wants;
  count?: number;
}

const ONE_ANSWER = new Set(["one", "faceOff", "exactly", "order", "save", "group"]);
const EACH_TIME = new Set(["count", "tally", "tallyWho"]);
const WANTS: Record<string, Wants> = { lands: "none", tally: "none", tallyWho: "oneOrNone", one: "one", faceOff: "one", order: "one", save: "one", any: "any", count: "any", exactly: "exactly", amount: "amount" };

/**
 * What one add records, as one of Score it's entries (formats/rulebook-entry.js), in the season's own event ids (`aliases`):
 * its moment or way out, its segment, the answer it gives, and what it names. An error is [status, words].
 */
export function liveRecord(
  shapes: EntryShapes,
  aliases: { events?: Record<string, string>; exits?: Record<string, string> } | null | undefined,
  waysOut: { id: string; name: string }[],
  body: { entry?: unknown; moment?: unknown; out?: unknown; way?: unknown; vote?: unknown; nth?: unknown }
): { record: LiveRecord } | { error: [number, string] } {
  const all = [...shapes.segments.flatMap((s) => s.entries.map((e) => ({ e, segment: s.id as string | null }))), ...shapes.anyTime.map((e) => ({ e, segment: null as string | null }))];
  const found = all.find((x) => x.e.key === body.entry);
  if (!found) return { error: [400, "That isn't something this show scores"] };
  const { e, segment } = found;
  const ev = (m: string) => aliases?.events?.[m] || m;
  const exitName = (id: string) => aliases?.exits?.[id] || waysOut.find((w) => w.id === id)?.name || id;
  const record = (r: Omit<LiveRecord, "entry" | "segment" | "method" | "onMoment" | "slotByPerson" | "eachTime"> & Partial<LiveRecord>) => ({
    record: { entry: e.key, segment, method: null, onMoment: null, slotByPerson: false, eachTime: false, ...r },
  });
  // Who went home: a way out on its own (quit, taken out), or the one a vote causes (`out`).
  if (waysOut.some((w) => w.id === e.key)) return record({ kind: "elimination", moment: "", method: exitName(e.key), slot: `${e.key}:out`, wants: "one" });
  // A vote's: one answer for each vote of the night (`vote`, the first by default), which may be two people sent home at once, or
  // nobody (an idol, a tie broken another way): docs/PLAN-watch-along-split.md W4.
  if (body.out === true) {
    if (!e.wayOut?.length) return { error: [400, "Nobody goes home from that"] };
    const vote = body.vote === undefined || body.vote === null ? 1 : Number(body.vote);
    if (!Number.isInteger(vote) || vote < 1 || vote > VOTES_A_NIGHT) return { error: [400, `vote: which vote of the night, 1 to ${VOTES_A_NIGHT}`] };
    // Which of its ways, where it has several: the one said, else the first.
    const way = typeof body.way === "string" && e.wayOut.includes(body.way) ? body.way : e.wayOut[0];
    return record({ kind: "elimination", moment: "", method: exitName(way), slot: outSlot(e.key, vote), wants: e.type === "votes" ? "out" : "one" });
  }
  // A vote read: how many its one person has now, as you've counted them (vote by vote): they got votes.
  if (e.type === "votes") {
    const got = e.moments.find((m) => m.endsWith("SurvivedVotes")) ?? `${e.key}SurvivedVotes`;
    return record({ kind: "event", moment: ev(got), slot: `${e.key}:votes`, slotByPerson: true, wants: "votes" });
  }
  // Which member of a team did it: recorded under its question, scoring nothing.
  if (e.type === "member") return record({ kind: "event", moment: e.records?.[0] ?? e.key, slot: `${e.key}:member`, slotByPerson: true, wants: "member" });
  // Who played it, then on whom: the first moment for them, the second for whoever it was played on.
  if (e.type === "whom") return record({ kind: "event", moment: ev(e.moments[0]), onMoment: e.moments[1] ? ev(e.moments[1]) : null, slot: null, wants: "whom" });
  const moment = typeof body.moment === "string" && e.moments.includes(body.moment) ? body.moment : e.moments.length === 1 && body.moment === undefined ? e.moments[0] : null;
  if (!moment) return { error: [400, "That isn't one of its moments"] };
  const wants: Wants | undefined = e.type === "group" ? (e.orOne ? "groupOrOne" : "group") : WANTS[e.type];
  if (!wants) return { error: [409, "That one can't be scored live yet"] };
  // A one-answer moment's: one answer for each time it happens tonight (`nth`, the first by default): BACKLOG 569.
  const nth = body.nth === undefined || body.nth === null ? 1 : Number(body.nth);
  if (ONE_ANSWER.has(e.type) && (!Number.isInteger(nth) || nth < 1 || nth > VOTES_A_NIGHT)) return { error: [400, `nth: which time tonight, 1 to ${VOTES_A_NIGHT}`] };
  return record({
    kind: "event", moment: ev(moment), wants, ...(e.type === "exactly" ? { count: e.count } : {}),
    slot: ONE_ANSWER.has(e.type) ? momentSlot(e.key, moment, nth) : e.type === "amount" ? `${e.key}:${moment}` : null, slotByPerson: e.type === "amount", eachTime: EACH_TIME.has(e.type),
  });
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
export function agreesWith(results: LiveResult[], add: ResultKey & { at: number }, eachTime = false): LiveResult | null {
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

/** What judging needs beyond research's results: each person's group at the episode, as research has them (a swap tonight included). */
export interface Judging {
  groupOf?: Map<string, string | null>;
  /** Research says nobody left this episode (a night with no exit): a result of someone leaving is then wrong. */
  noExit?: boolean;
  /** Research's results are early (before the final run, noon the day after: final-results.js): they can agree, never overrule. */
  early?: boolean;
}

/**
 * Judged on what research answers: `answered`, the event types research asks (a moment the league answers, a talk show's, stays
 * the couch's). Research's results not in (`facts` null): open. Research in but saying nothing about the moment (early results
 * without it: the user, 2026-12-02, "at the time I'm watching it's only early results in, that might not even have the immunity
 * winner"): open too, the couch's until research says; only what research says about it can prove it wrong. Someone leaving:
 * wrong once research has who left, or says nobody did. A group's win agrees when everyone research gave it to is in that group;
 * a count of votes when its person got votes or went home (research's counts aren't results); who then on whom on each moment
 * research asks; a team's member never (it's a question's answer, not a result).
 */
export function verdictOf(r: LiveResult, facts: ResearchFact[] | null, answered: Set<string>, ctx: Judging = {}): Verdict {
  const v = judged(r, facts, answered, ctx);
  // Early results miss things (the user, 2026-12-02: "I can assure you Devin was chosen in the reward"): until the final run they
  // can only agree; what they'd contradict stays the couch's draft.
  return v === "contradicts" && ctx.early ? "open" : v;
}

function judged(r: LiveResult, facts: ResearchFact[] | null, answered: Set<string>, ctx: Judging): Verdict {
  if (!facts || r.member) return "open";
  const got = (name: string, type: string) => facts.some((f) => f.kind === "event" && f.castawayName === name && f.eventType === type);
  // Research says something about this moment: someone has it.
  const says = (type: string) => facts.some((f) => f.kind === "event" && f.eventType === type);
  if (r.kind === "elimination") {
    // Nobody went home at that vote: right when research says nobody left, or nobody by that way out; wrong once it has someone.
    if (!r.people.length) {
      if (ctx.noExit) return "agrees";
      return facts.some((f) => f.kind === "elimination" && (f.method ?? null) === (r.method ?? null)) ? "contradicts" : "open";
    }
    if (!ctx.noExit && !facts.some((f) => f.kind === "elimination")) return "open";
    return r.people.every((name) => facts.some((f) => f.kind === "elimination" && f.castawayName === name && (f.method ?? null) === (r.method ?? null))) ? "agrees" : "contradicts";
  }
  if (r.on?.length) {
    const by = answered.has(r.moment) && says(r.moment);
    const to = !!r.onMoment && answered.has(r.onMoment) && says(r.onMoment);
    if (!by && !to) return "open";
    return (!by || r.people.every((n) => got(n, r.moment))) && (!to || r.on.every((n) => got(n, r.onMoment!))) ? "agrees" : "contradicts";
  }
  if (!answered.has(r.moment)) return "open";
  if (r.votes != null) {
    if (r.people.every((n) => got(n, r.moment) || facts.some((f) => f.kind === "elimination" && f.castawayName === n))) return "agrees";
    return says(r.moment) ? "contradicts" : "open";
  }
  if (!says(r.moment)) return "open";
  if (r.group && ctx.groupOf) {
    const who = facts.filter((f) => f.kind === "event" && f.eventType === r.moment).map((f) => f.castawayName);
    return who.length && who.every((n) => ctx.groupOf!.get(n) === r.group) ? "agrees" : "contradicts";
  }
  return r.people.every((n) => got(n, r.moment)) ? "agrees" : "contradicts";
}

/* ---- What reaches each person ---- */

export interface Viewer {
  userId: string;
  /** Where their clock is, ms into the episode. */
  at: number;
  /**
   * Watching together: who's in their session now and when it began (ms since 1970). What those people add in it reaches them at
   * once, on the one clock, as their reactions do (watch-along.ts SAID_TOGETHER); anyone else's still 30 s after.
   */
  together?: { people: Set<string>; since: number } | null;
  /** The results they've opened, and the ones they've hidden. */
  revealed: Set<string>;
  hidden: Set<string>;
  /** What a friend scored comes as their word, at your own moment (docs/design-round/watch-along-one-spec.md, "What's known"): `told`, with Me too beside it. Only what you say yourself settles anything for you, so till then it's still covered for your games. */
  told?: boolean;
}

/** How long after its moment a tap reaches this viewer: at once if it's theirs or made in their together session, else LATE_MS. */
export function tapDelay(t: LiveTap, viewer: Pick<Viewer, "userId" | "together">): number {
  const together = viewer.together && viewer.together.people.has(t.userId) && t.confirmedAt >= viewer.together.since;
  return t.userId === viewer.userId || together ? 0 : LATE_MS;
}

export interface Seen {
  id: string;
  at: number;
  /** Who added it (their user ids), for the cover's faces. */
  by: string[];
  covered: boolean;
  /** Shown only uncovered: what it is (its slot: which vote of the night a vote-out was, `voteOfSlot`). */
  result?: Pick<LiveResult, "entry" | "kind" | "moment" | "method" | "people" | "segment" | "units" | "group" | "on" | "onMoment" | "member" | "votes" | "slot">;
  /** Somebody else's word for it, where yours isn't in: what they said happened. It counts for nothing of yours. */
  told?: NonNullable<Seen["result"]>;
  /** One of research's results nobody scored (researchItems): research's, so it agrees and counts, and nobody added it. */
  research?: true;
  /** Research's, timed by someone's mark outside your couch (W6): "Marked at 31:05 by someone", never who. */
  marked?: true;
  /** In a split with these, and whether this side is the one that counts. */
  split?: string[];
  counts: boolean;
  /** Research's: agrees (shown as research's), or open. */
  verdict: Verdict;
  mine: boolean;
}

/**
 * What reaches a viewer now. Each tap reaches them once their clock is past its moment and its delay (tapDelay); someone else's
 * result once its latest tap has (B1: never before its moment), and theirs from their own tap, with what of the couch's has
 * reached them (someone agreeing ahead of their clock never takes theirs away, nor shows early). Never one they've hidden, nor
 * one research contradicts that they hadn't seen (a later viewer gets research's version). `seenBefore`: the ids they'd already
 * been sent (a contradicted one they saw live stays, marked, so it can be corrected). Splits and the answer that counts are among
 * what has reached them: an answer still ahead of their clock is no side yet (it would tell them early that someone disagrees),
 * and one research proved wrong never counts.
 */
export function reaching(results: LiveResult[], viewer: Viewer, research: ResearchFact[] | null, answered: Set<string>, seenBefore: Set<string> = new Set(), ctx: Judging = {}): Seen[] {
  const verdicts = new Map(results.map((r) => [r.id, verdictOf(r, research, answered, ctx)]));
  const known = (t: LiveTap) => t.at + tapDelay(t, viewer) <= viewer.at;
  const reached: LiveResult[] = [];
  for (const r of results) {
    if (!standing(r) || viewer.hidden.has(r.id)) continue;
    const taps = live(r);
    const mine = taps.some((t) => t.userId === viewer.userId && known(t));
    // Someone else's waits for its latest tap (B1), unless they've opened it already: then someone agreeing later can't spoil
    // anything, and it stays (at the taps that have reached them).
    if (!mine && !(viewer.revealed.has(r.id) ? taps.some(known) : taps.every(known))) continue;
    if (verdicts.get(r.id) === "contradicts" && !seenBefore.has(r.id)) continue;
    // As it stands for them: only the taps that have reached them (all of them, unless it's theirs).
    reached.push({ ...r, taps: taps.filter(known) });
  }
  const isMine = (r: LiveResult) => r.taps.some((t) => t.userId === viewer.userId);
  // (A friend's word against yours doesn't take yours away: it's there beside Me too, and yours counts for you till you say otherwise.)
  const own = viewer.told ? reached.filter((r) => isMine(r) || viewer.revealed.has(r.id)) : reached;
  const counts = counting(own.filter((r) => verdicts.get(r.id) !== "contradicts"));
  const split = splits(own);
  return reached
    .map((r): Seen => {
      const mine = isMine(r);
      const covered = !mine && !viewer.revealed.has(r.id);
      const sides = r.slot && !(viewer.told && covered) ? split.get(r.slot) : undefined;
      return {
        id: r.id, at: momentOf(r), by: [...new Set(live(r).map((t) => t.userId))], covered, mine, verdict: verdicts.get(r.id)!,
        counts: counts.has(r.id),
        ...(covered ? (viewer.told ? { told: whatItIs(r) } : {}) : { result: whatItIs(r) }),
        ...(sides ? { split: sides.filter((id) => id !== r.id) } : {}),
      };
    })
    .sort((a, b) => a.at - b.at);
}

/** What a result is, once it's shown. */
export function whatItIs(r: LiveResult): NonNullable<Seen["result"]> {
  return {
    entry: r.entry, kind: r.kind, moment: r.moment, method: r.method ?? null, people: r.people, segment: r.segment, units: r.units ?? null, slot: r.slot,
    ...(r.group ? { group: r.group } : {}), ...(r.on?.length ? { on: r.on, onMoment: r.onMoment ?? null } : {}),
    ...(r.member ? { member: r.member } : {}), ...(r.votes != null ? { votes: r.votes } : {}),
  };
}

/* ---- Score it by stage (docs/PLAN-watch-along-split.md W4) ---- */

/** What a stage of the episode decides, as Score it by stage asks it: a moment (who won it), or who went home at a vote. */
export interface Outcome {
  entry: string;
  kind: "event" | "elimination";
  /** An event's: the season's event id (an order's first place). */
  moment: string | null;
  /** An elimination's: its way out, in the words results carry ("Voted Out"). */
  method: string | null;
  /** Every way out the vote has, where it's more than one (banished as a Traitor, as a Faithful). */
  methods?: string[];
  /** Who went home at a vote (an elimination), else a moment's winner. Either way one answer each time it happens tonight. */
  byVote: boolean;
  /** How many people one answer names: a pick of N's N, a group's win 0 (its members, by group), else 1. */
  per: number;
}

/** A stage's outcome from one of Score it's entries: a vote's is who went home; a face-off's and the rest, who won it (its first moment). */
export function outcomeOf(
  e: { key: string; type: string; moments: string[]; wayOut?: string[]; count?: number },
  aliases: { events?: Record<string, string>; exits?: Record<string, string> } | null | undefined,
  waysOut: { id: string; name: string }[]
): Outcome {
  if (e.type === "votes" && e.wayOut?.length) {
    const all = e.wayOut.map((id) => aliases?.exits?.[id] || waysOut.find((w) => w.id === id)?.name || id);
    return { entry: e.key, kind: "elimination", moment: null, method: all[0], ...(all.length > 1 ? { methods: all } : {}), byVote: true, per: 1 };
  }
  const m = e.moments[0] ?? e.key;
  return { entry: e.key, kind: "event", moment: aliases?.events?.[m] || m, method: null, byVote: false, per: e.type === "exactly" ? (e.count ?? 2) : e.type === "group" ? 0 : 1 };
}

/** A result Score it by stage can show you: one the couch scored that has reached you, or one of research's, known but untimed. */
export interface StageItem {
  id: string;
  research: boolean;
  /** Who scored it (user ids); none for research's. */
  by: string[];
  covered: boolean;
  /** Its moment: a couch result's, or research's when someone's mark timed it (W6); null for research's nobody timed. */
  at: number | null;
  /** Research's, timed by someone's mark outside your couch (W6): "Marked by someone". */
  marked?: true;
  /** Shown only once you've held to see it. */
  result?: NonNullable<Seen["result"]>;
}

/**
 * Research's facts in the order they happened: research's own order (who went home first, first), with the ones a mark timed
 * taking the places research gave them in the order of their times (a mark knows when; research only what).
 */
export function inOrder<T>(xs: T[], timeOf: (x: T) => number | null): T[] {
  const timed = xs.filter((x) => timeOf(x) != null).sort((a, b) => timeOf(a)! - timeOf(b)!);
  let i = 0;
  return xs.map((x) => (timeOf(x) == null ? x : timed[i++]));
}

/**
 * What's known of a stage's outcome at your moment, one result at a time (the user, 2026-12-04, round 4): the vote you're on (the
 * first you haven't answered yourself), and the result to show for it, if anyone knows one: the couch's that has reached you (the
 * earliest; covered until you've opened it), else research's, the first it has that no result on the couch gives (in its order).
 * A mark later than your moment never shows (it hasn't reached you, and research's result it gives waits for it), and nothing
 * here counts how many: a double at one vote is one result with two people. Research's own: at most as many votes as it has
 * people out (a night with nobody out, one), and for any other stage as many as it has answers (a finale's two immunity winners:
 * BACKLOG 569; a group's win one a group). `vote` is which time tonight it asks of any stage, and `done` says you've answered one
 * already. Research's result someone outside your couch
 * timed (`timeOf`, W6) reaches you as their mark would, 30 s past it, in the order the marks put it (inOrder), and a double
 * they marked at one vote shows both; one nobody timed is yours to time at any moment.
 */
export function stageKnown(args: {
  outcome: Outcome;
  results: LiveResult[];
  viewer: Viewer;
  research: ResearchFact[] | null;
  answered: Set<string>;
  ctx?: Judging;
  /** Research's result's stable id, from its key (`stageKey`): research knows what, not when, so it's yours to time from here. */
  researchId: (key: string) => string;
  /** When someone outside your couch marked one of research's results (markTimes), or null: nobody has. */
  timeOf?: (f: ResearchFact) => number | null;
}): { vote: number; done: boolean; next: StageItem | null } {
  const { outcome, viewer, research, answered, ctx = {} } = args;
  const timeOf = args.timeOf ?? (() => null);
  const isOutcome = (r: LiveResult) => r.entry === outcome.entry && r.kind === outcome.kind && (outcome.kind === "elimination" || r.moment === outcome.moment);
  const mine = (r: LiveResult) => live(r).some((t) => t.userId === viewer.userId);
  const results = args.results.filter((r) => isOutcome(r) && standing(r));
  const seenBefore = new Set([...viewer.revealed, ...results.filter(mine).map((r) => r.id)]);
  const seen = reaching(results, viewer, research, answered, seenBefore, ctx);
  const byId = new Map(results.map((r) => [r.id, r]));
  // Which time tonight a result answers: the vote's, or a moment's (BACKLOG 569: Immunity 1 and Immunity 2 as Vote 1 and Vote 2).
  const voteOf = (r: LiveResult) => nthOfSlot(r.slot);
  // The one you're on: the first you haven't answered yourself. Answered one or more and nothing known at the next: done (the
  // sheet then asks whether there was another or yours needs fixing, never assuming either).
  const yours = new Set(seen.filter((s) => s.mine).map((s) => voteOf(byId.get(s.id)!)));
  let vote = 1;
  while (yours.has(vote)) vote++;
  const done = yours.size > 0;
  // The couch's: reached you, on this one, not yours; the earliest.
  const couch = seen.filter((s) => !s.mine && voteOf(byId.get(s.id)!) === vote).sort((a, b) => a.at - b.at)[0];
  if (couch) return { vote, done: false, next: { id: couch.id, research: false, by: couch.by, covered: couch.covered, at: couch.at, ...(couch.result ? { result: couch.result } : {}) } };
  if (!research) return { vote, done, next: null };
  // Research's: what it has for this outcome that no result on the couch gives (any of them, reached or not: a later mark times
  // it), in its order; one a time it happened (a vote, an immunity), never more of them than research has answers.
  const facts = research.filter((f) =>
    outcome.kind === "elimination" ? f.kind === "elimination" && (outcome.methods ?? [outcome.method]).includes(f.method ?? null) : f.kind === "event" && f.eventType === outcome.moment
  );
  const right = args.results.filter((r) => isOutcome(r) && standing(r) && verdictOf(r, research, answered, ctx) !== "contradicts");
  // Open: no result on the couch gives it; shown only once a mark that timed it has reached you (never one later than you).
  const open = inOrder(facts.filter((f) => !right.some((r) => gives(r, f, ctx))), timeOf).filter((f) => {
    const t = timeOf(f);
    return t == null || t + LATE_MS <= viewer.at;
  });
  const opened = researchMarked(viewer.revealed, research, args.researchId);
  const item = (people: string[], times: (number | null)[] = []): StageItem => {
    // By the way out they did leave by, where the vote has several.
    const method = facts.find((f) => people.includes(f.castawayName))?.method ?? outcome.method;
    const id = args.researchId(stageKey({ ...outcome, method: outcome.kind === "elimination" ? method : outcome.method }, people));
    const covered = !opened(id, outcome.kind, (outcome.kind === "event" ? outcome.moment : method) ?? "", people);
    const timed = times.filter((t): t is number => t != null);
    const slot = outcome.byVote ? outSlot(outcome.entry, vote) : momentSlot(outcome.entry, outcome.moment ?? "", vote);
    const result = { entry: outcome.entry, kind: outcome.kind, moment: outcome.moment ?? "", method: outcome.kind === "elimination" ? method : outcome.method, people, segment: null, units: null, slot };
    return { id, research: true, by: [], covered, at: timed.length ? Math.max(...timed) : null, ...(timed.length ? { marked: true as const } : {}), ...(covered ? {} : { result }) };
  };
  if (outcome.kind === "event") {
    // One answer a time it happened: research's people a group at a time (a tribe's win), a pick of N's N together, else one
    // each; a mark that timed several at once keeps them together.
    const answersIn = (fs: ResearchFact[]): ResearchFact[][] => {
      const by = new Map<string, ResearchFact[]>();
      let untimed = 0;
      for (const f of fs) {
        const t = timeOf(f);
        const k = outcome.per === 0 ? `g:${ctx.groupOf?.get(f.castawayName) ?? ""}` : t != null ? `t:${t}` : `n:${Math.floor(untimed++ / Math.max(1, outcome.per))}`;
        by.set(k, [...(by.get(k) ?? []), f]);
      }
      return [...by.values()];
    };
    const all = answersIn(inOrder(facts, timeOf));
    const these = answersIn(open)[0];
    if (vote > all.length || !these) return { vote, done, next: null };
    return { vote, done: false, next: item([...new Set(these.map((f) => f.castawayName))].sort(), these.map(timeOf)) };
  }
  // Nobody out: research says so, and this is the night's first vote.
  if (ctx.noExit && !facts.length) return { vote, done, next: vote === 1 && !right.some((r) => !r.people.length) ? item([]) : null };
  if (vote > facts.length || !open.length) return { vote, done, next: null };
  // One a vote; a double someone marked at one vote (one time for both) is one result with both.
  const t = timeOf(open[0]);
  const these = t == null ? [open[0]] : open.filter((f) => timeOf(f) === t);
  return { vote, done: false, next: item([...new Set(these.map((f) => f.castawayName))].sort(), these.map(timeOf)) };
}

/** A research result's key in a stage: what it is and whom it names (its id is hashed from it, so it names nothing). */
export const stageKey = (o: Outcome, people: string[]) => `stage:${o.kind}:${o.kind === "event" ? o.moment : o.method}:${people.join(",")}`;

/**
 * Whether one of research's results is one you'd already marked (opened, or hidden: `marked`, by id): its own id, or every person
 * it names was in one you had (BACKLOG 355). Marks from outside your couch time research's results after you may have opened them,
 * and a result keyed by whom it names is a new one when they split or join it: "Voted Out: Danny, Kristin" opened untimed at the
 * episode's end, then Danny marked at 27:41, is Danny's own. The ones you could have had name a person among those research gave
 * that moment or way out: its untimed one (`kind:what`, taken as naming them all: one timed apart when you opened it is the rare
 * miss), or a timed or stage one (stageKey) naming them with any others of those (up to eight people a moment; past that, its id).
 */
export function researchMarked(marked: Set<string>, facts: ResearchFact[], idOf: (key: string) => string): (id: string, kind: ResearchFact["kind"], what: string, people: string[]) => boolean {
  const had = new Map<string, Set<string>>();
  const peopleIn = (kind: ResearchFact["kind"], what: string) => {
    const k = `${kind}:${what}`;
    const known = had.get(k);
    if (known) return known;
    const got = new Set<string>();
    const all = [...new Set(facts.filter((f) => f.kind === kind && (kind === "event" ? f.eventType ?? "" : f.method ?? "") === what).map((f) => f.castawayName))].sort();
    if (marked.has(idOf(k))) for (const p of all) got.add(p);
    if (all.length <= 8)
      for (let m = 1; m < 1 << all.length; m++) {
        const q = all.filter((_, i) => m & (1 << i));
        if (marked.has(idOf(`stage:${kind}:${what}:${q.join(",")}`))) for (const p of q) got.add(p);
      }
    had.set(k, got);
    return got;
  };
  return (id, kind, what, people) => marked.has(id) || (marked.size > 0 && people.length > 0 && people.every((p) => peopleIn(kind, what).has(p)));
}

/* ---- Research's results nobody scored ---- */

/** Where one of research's results belongs in Score it: its entry and segment (null: any time). */
export type Place = { entry: string; segment: string | null };

/** Where each of research's results belongs, by its moment or way out (in the season's own ids); undefined: Score it doesn't ask it. */
export function placesOf(
  shapes: EntryShapes,
  aliases: { events?: Record<string, string>; exits?: Record<string, string> } | null | undefined,
  waysOut: { id: string; name: string }[]
): (f: ResearchFact) => Place | undefined {
  const ev = (m: string) => aliases?.events?.[m] || m;
  const exitName = (id: string) => aliases?.exits?.[id] || waysOut.find((w) => w.id === id)?.name || id;
  const at = new Map<string, Place>();
  const put = (key: string, place: Place) => (at.has(key) ? null : at.set(key, place));
  const entries = [...shapes.segments.flatMap((s) => s.entries.map((e) => ({ e, segment: s.id as string | null }))), ...shapes.anyTime.map((e) => ({ e, segment: null as string | null }))];
  for (const { e, segment } of entries) {
    for (const m of e.moments) put(`event:${ev(m)}`, { entry: e.key, segment });
    for (const w of e.wayOut ?? []) put(`elimination:${exitName(w)}`, { entry: e.key, segment });
    if (waysOut.some((w) => w.id === e.key)) put(`elimination:${exitName(e.key)}`, { entry: e.key, segment });
  }
  return (f) => at.get(f.kind === "event" ? `event:${f.eventType}` : `elimination:${f.method}`);
}

/** One of research's results no couch result gave, for the feed: a moment (or way out), and everyone research gave it to. */
export interface ResearchItem {
  /** `${kind}:${moment or way out}`: one a moment an episode. */
  key: string;
  entry: string;
  kind: "event" | "elimination";
  moment: string;
  method: string | null;
  people: string[];
  segment: string | null;
  /**
   * Its moment: when someone outside your couch marked it (W6), else the end of its segment's time (the latest the couch scored
   * in it, 30 s on, as theirs reach), else the episode's end.
   */
  at: number;
  /** When it reaches you: 30 s past a mark, as anyone's tap does; else at its moment. */
  reaches: number;
  /** Timed by someone's mark outside your couch: "Marked at 31:05 by someone". */
  marked?: true;
}

/* ---- Marks from every couch (docs/PLAN-watch-along-split.md W6) ---- */

/**
 * One time from several marks of the same thing: the middle one, the later of the middle two. Two marks wait for both, as two
 * agreeing taps do (B1: never before it happened); from three on, one stray mark, early or late, never moves it. Null: none.
 */
export function markedAt(times: number[]): number | null {
  const xs = times.filter((t) => Number.isFinite(t)).sort((a, b) => a - b);
  return xs.length ? xs[xs.length >> 1] : null;
}

/**
 * When research's results happened, by marks from outside your couch (the user, 2026-12-04: marks are shared across couches, "a
 * time, no opinion"): a mark is a standing result research doesn't contradict, at its moment (B1), and a fact's time is the
 * middle of the marks that give it (markedAt); null where nobody's does. Only times come out: never who marked it, nor what a
 * mark said that research doesn't (what you're shown is research's).
 */
export function markTimes(marks: LiveResult[], research: ResearchFact[], answered: Set<string>, ctx: Judging = {}): (f: ResearchFact) => number | null {
  const ok = marks.filter((r) => standing(r) && verdictOf(r, research, answered, ctx) !== "contradicts");
  return (f) => markedAt(ok.filter((r) => gives(r, f, ctx)).map(momentOf));
}

/** Whether a draft result gives one of research's results (its own facts, factsOf; a group's win for everyone in the group). */
function gives(r: LiveResult, f: ResearchFact, ctx: Judging): boolean {
  if (r.member) return false;
  if (r.kind === "elimination") return f.kind === "elimination" && r.people.includes(f.castawayName) && (f.method ?? null) === (r.method ?? null);
  if (f.kind !== "event") return false;
  if (r.on?.length && f.eventType === r.onMoment && r.on.includes(f.castawayName)) return true;
  if (f.eventType !== r.moment) return false;
  return r.group && ctx.groupOf ? ctx.groupOf.get(f.castawayName) === r.group : r.people.includes(f.castawayName);
}

/**
 * Research's results that no standing couch result research agrees with gives (the user, 2026-11-28: a later viewer gets
 * research's version). One someone outside your couch marked (`timeOf`, W6) is placed at that mark and reaches you 30 s past it,
 * one item a mark time (a double marked at one vote is one; two votes, two), keyed as the stage read's (stageKey) so seeing it in
 * one is seeing it in the other. The rest are one item a moment or way out, placed at the end of its segment's time if the couch
 * scored in it, else at the episode's end (`end`, ms). Only what Score it asks (`placeOf`); for viewers once research's are in.
 */
export function researchItems(
  facts: ResearchFact[],
  results: LiveResult[],
  placeOf: (f: ResearchFact) => Place | undefined,
  end: number,
  answered: Set<string>,
  ctx: Judging = {},
  timeOf: (f: ResearchFact) => number | null = () => null
): ResearchItem[] {
  const right = results.filter((r) => standing(r) && verdictOf(r, facts, answered, ctx) !== "contradicts");
  const items = new Map<string, ResearchItem>();
  for (const f of facts) {
    if (right.some((r) => gives(r, f, ctx))) continue;
    const place = placeOf(f);
    if (!place) continue;
    const moment = f.kind === "event" ? f.eventType ?? "" : "";
    const method = f.kind === "elimination" ? f.method ?? "" : null;
    const key = `${f.kind}:${f.kind === "event" ? moment : method}`;
    const t = timeOf(f);
    const at = t == null ? key : `${key}@${t}`;
    const item = items.get(at) ?? { key, entry: place.entry, kind: f.kind, moment, method, people: [], segment: place.segment, at: t ?? end, reaches: t == null ? end : t + LATE_MS, ...(t == null ? {} : { marked: true as const }) };
    if (!item.people.includes(f.castawayName)) item.people.push(f.castawayName);
    items.set(at, item);
  }
  const ends = new Map<string, number>();
  for (const r of results.filter(standing)) if (r.segment) ends.set(r.segment, Math.max(ends.get(r.segment) ?? -Infinity, momentOf(r)));
  for (const it of items.values()) {
    it.people.sort();
    if (it.marked) {
      it.key = `stage:${it.kind}:${it.kind === "event" ? it.moment : it.method}:${it.people.join(",")}`;
      continue;
    }
    const last = it.segment ? ends.get(it.segment) : undefined;
    it.at = it.reaches = last === undefined ? end : Math.min(last + LATE_MS, end);
  }
  return [...items.values()].sort((a, b) => a.at - b.at || a.key.localeCompare(b.key));
}

/** Research's items as they reach a viewer: once their clock passes when it reaches, covered until opened, never once hidden. */
export function researchReaching(items: (ResearchItem & { id: string })[], viewer: Pick<Viewer, "at" | "revealed" | "hidden">): Seen[] {
  return items
    .filter((it) => it.reaches <= viewer.at && !viewer.hidden.has(it.id))
    .map((it): Seen => {
      const covered = !viewer.revealed.has(it.id);
      return {
        id: it.id, at: it.at, by: [], covered, mine: false, verdict: "agrees", counts: true, research: true, ...(it.marked ? { marked: true as const } : {}),
        ...(covered ? {} : { result: { entry: it.entry, kind: it.kind, moment: it.moment, method: it.method, people: it.people, segment: it.segment, units: null, slot: null } }),
      };
    });
}

/* ---- The draft standings ---- */

/** A result as the season's facts (one per person), as research's would be: what applyDecision applies. A team's member scores nothing. */
export function factsOf(r: LiveResult, episode: number, postMerge: boolean): DecisionFact[] {
  if (r.member) return [];
  const event = (name: string, type: string, units?: number | null): DecisionFact => ({
    episode_number: episode, post_merge: postMerge, kind: "event", castaway_name: name, method: "", event_type: type,
    jury_votes: null, units: units != null ? String(units) : null, applied: null,
  });
  if (r.kind === "elimination") return r.people.map((name) => ({ ...event(name, ""), kind: "elimination", method: r.method ?? "", event_type: "" }));
  if (r.on?.length) return [...r.people.map((n) => event(n, r.moment)), ...(r.onMoment ? r.on.map((n) => event(n, r.onMoment!)) : [])];
  if (r.votes != null) return r.people.map((n) => event(n, r.moment));
  return r.people.map((n) => event(n, r.moment, r.units));
}

/**
 * A league's draft standings for an episode, from what someone can count: research's own scoring once the episode has results
 * (the draft is then research's), else the engine's scoring of a copy with the counting results added (applyDecision, then
 * computeScores). `results`: the ones this viewer has uncovered or added (every number moves only from a result they can see).
 */
export function draftStandings(state: LeagueState, episode: number, results: LiveResult[], cast: CastRef = [], postMerge = false): { draft: boolean; rows: ReturnType<typeof StateLogic.computeScores> } {
  const ep = (state.episodes || []).find((e) => e.number === episode);
  if (ep && StateLogic.episodeHasResults(ep)) return { draft: false, rows: StateLogic.computeScores(state) };
  const counts = counting(results);
  return { draft: true, rows: StateLogic.computeScores(draftState(state, episode, results.filter((x) => counts.has(x.id)), cast, postMerge)) };
}

/**
 * A copy of a league with results that count added as research's facts would be (applyDecision): `counted`, the ones already
 * judged to count (the live view's: what a viewer has uncovered or added, on their own copy of the league, GhostLogic.viewFor).
 */
export function draftState(state: LeagueState, episode: number, counted: (Pick<LiveResult, "kind" | "moment" | "method" | "people" | "units" | "group" | "on" | "onMoment" | "member" | "votes"> & { slot?: string | null })[], cast: CastRef = [], postMerge = false): LeagueState {
  const copy = structuredClone(state) as LeagueState;
  // Whoever went home didn't get votes and survive.
  const out = new Set(counted.filter((x) => x.kind === "elimination").flatMap((x) => x.people));
  // One fact a person and moment, as research reports one: a moment counted each time adds up its happenings (units), and so does
  // one person's win of a one-answer moment twice tonight, one answer each time (a finale's two immunities: BACKLOG 569).
  const facts = new Map<string, DecisionFact>();
  const slotsOf = new Map<string, Set<string>>();
  for (const r of counted) {
    for (const f of factsOf(r as LiveResult, episode, postMerge)) {
      if (r.votes != null && out.has(f.castaway_name)) continue;
      const key = `${f.kind}|${f.event_type}|${f.method}|${f.castaway_name}`;
      const had = facts.get(key);
      const slots = slotsOf.get(key) ?? new Set<string>();
      const again = f.kind === "event" && !!r.slot && slots.size > 0 && !slots.has(r.slot);
      if (r.slot) slotsOf.set(key, slots.add(r.slot));
      if (had && had.units != null && f.units != null) had.units = String(Number(had.units) + Number(f.units));
      else if (had && again) had.units = String(Number(had.units ?? 1) + 1);
      else if (!had) facts.set(key, f);
    }
  }
  for (const f of inTurn([...facts.values()], state.castaways.filter((c) => c.status === "eliminated").map((c) => c.name))) applyDecision(copy, f, cast);
  return copy;
}
