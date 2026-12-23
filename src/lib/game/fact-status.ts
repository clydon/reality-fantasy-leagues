// Results from everyone (docs/PLAN-new-design.md step 6b; db/migrations/0112): what each shared fact's sources and flags
// add up to. Every answer anyone sends for an episode (a couch's paste, who went home, entered by hand, the bot's runs)
// is a submission; a submission is FOR a fact when it reported it, and AGAINST it when it answered for that person (and
// that kind of result) and didn't. Sources are counted by who sent them (a person, or one of the bot's runs): the same
// person sending twice is one source, their newer answer the one that counts. Flags ("Something wrong?") open a question
// that a later answer settles. Pure: src/lib/server/community-results.ts keeps the rows and does the writes.
//
//   reported   one source, and nobody disagrees
//   confirmed  two or more agree, and more say so than not
//   disputed   a source or a player disagrees, and it isn't settled yet (a flag no answer has checked, or a split)
//   canonical  an admin decided (locked)
//   removed    nothing supports it any more, or more say it didn't happen than did (a correction)
//
// What reaches every league (`live`): canonical and confirmed facts, and a reported one (docs/PLAN-results-settle.md, the
// user's 2026-11-20: "let the AI settle"; one look is enough, whatever its confidence, and a sender's newer answer is its whole
// word, what it adds as much as what it drops); a disputed one stays as it was until it's settled ("your scores don't change
// until it's settled": the tie-break run's extra look settles it); removed ones never.
//
// After an episode's final results (noon the day after it airs, final-results.js), a bot's answer is a voice of its own, so it
// can't overwrite what the bot said before: where it disagrees, that's a split for the tie-break. And on an episode that had its
// results, a result only those later answers report stays out until a second one agrees: never one late look alone. It had them if
// anything was answered before its final time; else each answer is judged by what the episode had when it came (2026-12-22): what a
// person had decided by then, who went home apart from the moments. A decision never holds back an answer from before it (the bot's
// one late look is that episode's first word, however much is decided after), nor does a fix, which says only what it says.
//
// An answer that couldn't tell whether a moment happened to someone says nothing of it (the user, 2026-12-23: "make the couldn't tell change for new
// episodes only"): not a yes, not a no, and what its sender said of it before stands. It adds nothing either: a moment one answer says is one source.
// What it couldn't tell is kept with each answer as it comes in (`moments`: community-results.ts fullCovers). One from before has none, and counts as it
// always did, its couldn't-tells with the noes, so nothing settled by those moves. Two things are settled that way still, whoever answered:
//   a question       a split, a flag or a late result waiting for its second look, once the tie-break has looked: nothing's left open that wasn't
//   two looks since  what only one answer says and two looks since couldn't find. In the backup of 2026-12-22 a third of those were wrong, and one in
//                    eight of the rest (docs/PLAN-results-settle.md, "An answer that couldn't tell")
// Moments only: "couldn't tell" still counts against who went home, nobody going home, a role, a tribe move, a property and what someone holds.

export type FactStatus = "reported" | "confirmed" | "disputed" | "canonical" | "removed";

/** What a full answer was asked of moments, and what it couldn't tell (db/episode-research.js researchSilence): the event ids its questions could report
 *  ("exiled" for an exile record), and by person, in lower case, the ones it couldn't tell. */
export interface Moments {
  asked: string[];
  unsure: Record<string, string[]>;
}
/** What a submission answered for: the people it was asked about and the kinds of result (null: every kind), or only its own facts. `moments`: every full
 *  answer's since 2026-12-23, and none from before. */
export type Covers = { people: string[]; kinds: string[] | null; moments?: Moments } | { only: true };

export interface Submission {
  id: string;
  /** Who sent it: a user id, or `bot:<source>` for one of the bot's runs. */
  key: string;
  at: number;
  covers: Covers;
  /** A fix's own answer (server/fix-write.ts): it speaks for what it put in, and says nothing of when the episode had its results. */
  fix?: boolean;
}

export interface FactSource {
  researchId: string;
  method: string;
  confidence: string;
  /** When its sender first said it, if that was in an answer this one took the place of (the bot asked again): what it repeats isn't news. */
  first?: number;
}

export interface Flag {
  id: string;
  status: "open" | "kept" | "upheld" | "checked";
  at: number;
}

export interface FactInput {
  id: string;
  kind: string;
  castawayName: string;
  method: string;
  /** Which moment, of an event. */
  eventType?: string;
  /** Classic's status: accepted is "in every league". */
  live: boolean;
  factStatus: FactStatus | null;
  locked: boolean;
  sources: FactSource[];
  flags: Flag[];
}

export interface FactOutcome {
  id: string;
  factStatus: FactStatus;
  live: boolean;
  /** The method most sources gave (an elimination's, a tribe move's tribe, a role); the fact's own on a tie. */
  method: string;
  /** Sources for it, and against it. */
  yes: number;
  no: number;
  /** Open flags this settles: kept (it stands) or upheld (it comes out). */
  settle: { id: string; status: "kept" | "upheld" }[];
}

/** Kinds whose result carries a method that sources can disagree on. */
// Cast properties (chunks 6, 6b): a property's new value and a holding's other person are their facts' method too.
const METHOD_KINDS = new Set(["elimination", "role", "group", "prop", "holding"]);
/** Who went home, apart from every other kind of result: an episode can have the one and not the rest yet. */
export const isExitKind = (kind: string) => kind === "elimination" || kind === "noexit";
/** Kinds the AI's answer settles at once, the desk confirming or changing them after (never waited on). */
const SETTLES_AT_ONCE = new Set(["prop", "holding"]);

const lower = (s: string) => s.trim().toLowerCase();

type AboutFact = Pick<FactInput, "kind" | "castawayName" | "eventType">;
/** Whether an answer looked for this moment and couldn't tell ("unsure"), was never asked it, or neither (null: not a moment, or one it told). */
export function silentOn(covers: Covers, fact: AboutFact): "unsure" | "unasked" | null {
  const moment = fact.kind === "event" ? (fact.eventType ?? "") : fact.kind === "exiled" ? "exiled" : null;
  if (moment === null || "only" in covers || !covers.moments) return null;
  if (covers.moments.unsure[lower(fact.castawayName)]?.includes(moment)) return "unsure";
  return covers.moments.asked.includes(moment) ? null : "unasked";
}

/**
 * Whether a submission answered for this fact's person and kind (a vouch answers only for its own facts), so that not
 * reporting it says it didn't happen: never of a moment it's silent on (silentOn). "Nobody went
 * home" (`noexit`, step 6c) is about no one: any answer about who went home speaks to it, so one naming someone who left
 * counts against it, and one saying nobody did (or a full answer with nobody out) reports it.
 */
export function coversFact(covers: Covers, fact: AboutFact): boolean {
  if ("only" in covers || silentOn(covers, fact)) return false;
  if (fact.kind === "noexit") return !covers.kinds || covers.kinds.includes("elimination") || covers.kinds.includes("noexit");
  if (covers.kinds && !covers.kinds.includes(fact.kind)) return false;
  const name = lower(fact.castawayName);
  return covers.people.some((p) => lower(p) === name);
}

export interface SettleOptions {
  /** How many sources it takes to confirm a fact (the desk's Settings; 2 by default). */
  confirmAt?: number;
  /** When the episode's results are final (ms since the epoch; noon the day after it airs). Null or left out: no time known. */
  finalAt?: number | null;
  /** The episode had results by its final time: an answer from before it (hadResultsBy). */
  hadResults?: boolean;
  /** When a person first decided a result of it, who went home apart from the moments: it had those for every answer from then on, and for none before. */
  decided?: Decided;
}
export interface Decided {
  exits: number | null;
  moments: number | null;
}

/** Whether an episode had its results by its final time: an answer from before it, never a fix's (which says nothing of when the results came). */
export function hadResultsBy(finalAt: number | null, answers: Pick<Submission, "at" | "fix">[]): boolean {
  return finalAt !== null && answers.some((a) => !a.fix && a.at <= finalAt);
}

/** A change on the desk (or a fix) to one result, as its line in the History keeps it: when the result had been decided, as it found it. */
export interface DecisionChange {
  fix: boolean;
  /** Left to the answers again. */
  reopen: boolean;
  was: number | null;
}
/** When a person first decided a result that's locked now (`lockedAt`), from the changes standing on it, oldest first: deciding it again writes over the
 *  time, which the change keeps. Null when only a fix did. */
export function firstDecided(lockedAt: number, changes: DecisionChange[]): number | null {
  let first: number | null = null;
  let byFix = false;
  const at = (t: number | null) => {
    if (t !== null && !byFix && (first === null || t < first)) first = t;
  };
  for (const c of changes) {
    if (!c.reopen) at(c.was);
    else first = null;
    byFix = c.fix;
  }
  at(lockedAt);
  return first;
}

/** A bot's answer filed after the episode's final results: a voice of its own, apart from what the bot said before them. */
export function voiceOf(s: Pick<Submission, "key" | "at">, finalAt: number | null | undefined): string {
  return finalAt != null && s.key.startsWith("bot:") && s.at > finalAt ? `${s.key}#after` : s.key;
}

/**
 * Every fact of one episode, from its submissions (withdrawn ones left out by the caller), sources and flags.
 * `confirmAt`: how many sources it takes to confirm a fact (the desk's Settings; 2 by default). `finalAt`, `hadResults` and `decided`:
 * the episode's final time, whether it had results by then, and from when a person had decided any (the two looks after final).
 */
export function settleEpisode(facts: FactInput[], submissions: Submission[], opts: SettleOptions = {}): FactOutcome[] {
  const byId = new Map(submissions.map((s) => [s.id, s]));
  const need = Number.isInteger(opts.confirmAt) && (opts.confirmAt as number) >= 2 ? (opts.confirmAt as number) : 2;
  return facts.map((f) => {
    const from = opts.decided?.[isExitKind(f.kind) ? "exits" : "moments"] ?? null;
    const settle = (subs: Submission[]) => settleFact(f, subs, byId, need, opts.finalAt ?? null, (t) => !!opts.hadResults || (from !== null && t >= from));
    const out = settle(submissions);
    const unsure = submissions.filter((s) => silentOn(s.covers, f) === "unsure" && !says(f, s));
    // Nobody who couldn't tell, or an admin's: as it always was.
    if (!unsure.length || f.locked) return out;
    // Their couldn't-tells with the noes, of the answers up to a time.
    const strict = (upTo: number) => settle(submissions.map((s) => ("only" in s.covers || s.at > upTo ? s : { ...s, covers: { people: s.covers.people, kinds: s.covers.kinds } })));
    if (out.factStatus === "disputed" || (out.factStatus === "reported" && !out.live)) {
      const at = lastLook(f, submissions);
      return at === null ? out : strict(at);
    }
    return out.factStatus === "reported" && unfound(f, submissions, unsure) ? strict(Infinity) : out;
  });
}

const says = (f: FactInput, s: Submission) => f.sources.some((x) => x.researchId === s.id);
const latestOf = (times: number[]) => Math.max(-Infinity, ...times);
/** The tie-break's runs: the last look a question gets (db/bot-research.js tiebreakNext). */
const TIEBREAK = "bot:tiebreak";
/** When the tie-break looked, if nothing has been said of a question since, by an answer that speaks of it or a flag; else null, its look still to come. */
function lastLook(f: FactInput, submissions: Submission[]): number | null {
  const at = latestOf(submissions.filter((s) => s.key === TIEBREAK).map((s) => s.at));
  const said = latestOf([...submissions.filter((s) => says(f, s) || coversFact(s.covers, f)), ...f.flags.filter((x) => x.status === "open")].map((x) => x.at));
  return Number.isFinite(at) && at >= said ? at : null;
}

/** How many looks since that couldn't find what only one answer says count against it. */
const LOOKS_SINCE = 2;
/** Whether that many senders have looked since it was last said and couldn't tell (its own sender's later look is one). Only of what new answers say: one
 *  from before 2026-12-23, or a result somebody ticked, isn't undone by silence. */
function unfound(f: FactInput, submissions: Submission[], unsure: Submission[]): boolean {
  const said = submissions.filter((s) => says(f, s));
  if (!said.every((s) => !("only" in s.covers) && !!s.covers.moments)) return false;
  const last = latestOf(said.map((s) => s.at));
  return new Set(unsure.filter((s) => s.at > last).map((s) => s.key)).size >= LOOKS_SINCE;
}

/** `had`: whether the episode had results of this fact's kind at a time. */
function settleFact(f: FactInput, submissions: Submission[], byId: Map<string, Submission>, need: number, finalAt: number | null, had: (at: number) => boolean): FactOutcome {
  const said = new Map(f.sources.filter((s) => byId.has(s.researchId)).map((s) => [s.researchId, s]));
  // Every answer that speaks to this fact: it reported it, or it answered for the person and didn't.
  const speaking = submissions.filter((s) => said.has(s.id) || coversFact(s.covers, f));
  // One voice per source: the newest answer from each (a bot's after final results apart from its earlier ones).
  const newest = new Map<string, Submission>();
  for (const s of speaking) {
    const v = voiceOf(s, finalAt);
    if (!newest.has(v) || newest.get(v)!.at < s.at) newest.set(v, s);
  }
  // A bot saying after final what it said before is still one voice: only a change of mind is a voice of its own (Survivor 51
  // Ep 6, 2026-11-20: Autopilot's two answers both without Ori's shot in the dark counted twice against the catch-up and the
  // tie-break, a split no further look could break, since the tie-break's newer answer only replaces its own).
  const stance = (s: Submission) => {
    const yes = said.get(s.id);
    return yes ? `yes:${METHOD_KINDS.has(f.kind) ? yes.method : ""}` : "no";
  };
  for (const [v, s] of [...newest]) {
    const before = v.endsWith("#after") ? newest.get(v.slice(0, -"#after".length)) : undefined;
    if (before && stance(before) === stance(s)) newest.delete(v);
  }
  const methods = new Map<string, number>();
  let against = 0;
  for (const s of newest.values()) {
    const yes = said.get(s.id);
    if (!yes) against++;
    else {
      const m = METHOD_KINDS.has(f.kind) ? yes.method : "";
      methods.set(m, (methods.get(m) ?? 0) + 1);
    }
  }
  // The method most sources gave; the fact's own wins a tie, so a split doesn't flip it back and forth.
  let method = METHOD_KINDS.has(f.kind) ? f.method : "";
  for (const [m, n] of methods) if (n > (methods.get(method) ?? 0)) method = m;
  const Y = methods.get(method) ?? 0;
  const N = against + [...methods].filter(([m]) => m !== method).reduce((a, [, n]) => a + n, 0);
  // Each voice's side (for the winning method; `other`: it says it happened another way), and whether it's a late look: a bot's answer from after final
  // results, on an episode that had results when that voice first said this, this way (or, for one that doesn't say it, when it answered).
  const firstSaid = (v: string, how: string) => Math.min(...speaking.filter((s) => said.get(s.id)?.method === how && voiceOf(s, finalAt) === v).map((s) => said.get(s.id)!.first ?? s.at));
  const sides = [...newest.entries()].map(([v, s]) => {
    const yes = said.get(s.id);
    const same = !!yes && (!METHOD_KINDS.has(f.kind) || yes.method === method);
    return { late: v.endsWith("#after") && had(yes ? firstSaid(v, yes.method) : s.at), yes: same, other: !!yes && !same };
  });

  const latest = speaking.reduce((t, s) => Math.max(t, s.at), 0);
  const open = f.flags.filter((x) => x.status === "open");
  const checked = open.filter((x) => latest > x.at);
  const waiting = open.length > checked.length;
  // The players who flagged it are one voice, not one each: they can tip a split, never outvote the sources.
  const voice = f.flags.some((x) => x.status === "upheld") || checked.length ? 1 : 0;

  const base = { id: f.id, method: method || f.method, yes: Y, no: N, settle: [] as FactOutcome["settle"] };
  if (f.locked) return { ...base, method: f.method, factStatus: f.factStatus ?? (f.live ? "canonical" : "removed"), live: f.live };

  let status: FactStatus;
  if (Y === 0) status = "removed";
  else if (waiting) status = "disputed";
  else {
    const no = N + voice;
    // Confirmed takes `need` sources; a majority short of that is still a question.
    status = no === 0 ? (Y >= need ? "confirmed" : "reported") : Y > no ? (Y >= need ? "confirmed" : "disputed") : no > Y ? "removed" : "disputed";
    // Two looks after final (docs/PLAN-results-settle.md): a result only the bot's later answers speak to, on an episode that had
    // its results by then, split even: that's the second look saying no, so it's out, settled. A split with an answer from before
    // final, or with players' flags, is the tie-break's like any other; so is one on how it happened, where nobody says it didn't.
    if (status === "disputed" && voice === 0 && Y === N && sides.every((x) => x.late && !x.other)) status = "removed";
  }
  // Only late looks say it now, and another way than it stands in the games (its sender asked again, the first answer gone): a question, not a change.
  if (status === "reported" && f.live && method !== f.method && sides.every((x) => x.late)) return { ...base, method: f.method, factStatus: "disputed", live: true };
  if (status !== "disputed") base.settle = checked.map((x) => ({ id: x.id, status: status === "removed" ? "upheld" : "kept" }));

  // A property's change and a holding (cast properties, chunks 6 and 6b; the user, 2026-11-16: "AI decides and settles. Desk can
  // then confirm or change, that way no one is ever waiting"): in the games from the first answer that reports it, whatever its
  // confidence, the majority's value where sources split; out only once removed. The desk confirms or changes it after.
  if (SETTLES_AT_ONCE.has(f.kind)) return { ...base, factStatus: status, live: status !== "removed" };
  // One look is enough (the user, 2026-11-20: "let the AI settle"), whatever its confidence. Except after final, on an episode
  // that had its results by then: a result only the bot's later answers report waits, out of the games, for a second look (the
  // tie-break run gives it one): in once one agrees (confirmed), out once one doesn't (removed, above). Whether it's in the
  // games now doesn't matter: a second look taken back (an answer withdrawn) leaves it waiting again, as it was.
  const waitsForSecond = status === "reported" && sides.every((x) => x.late);
  const live = status === "confirmed" ? true : status === "removed" ? false : status === "disputed" ? f.live : !waitsForSecond;
  return { ...base, factStatus: status, live };
}

/** "1 source", "2 sources agree", "Disputed": how a fact's status reads beside it. */
export function sourcesLine(o: Pick<FactOutcome, "factStatus" | "yes">): string {
  if (o.factStatus === "canonical") return "Checked by an admin";
  if (o.factStatus === "disputed") return "Disputed";
  if (o.factStatus === "removed") return "Removed";
  return o.yes >= 2 ? `${o.yes} sources agree` : "1 source";
}
