import { randomFrom, shuffled } from "./seeded";

// Trivia (docs/PLAN-new-design.md step 12 part 3; the mock's index.html triviaSheet, gamestab.js and couchpages.js's "Survivor 49
// trivia · 3 questions from the real season"): three questions a week about a show's seasons, from their facts as the stats count
// them (cast-stats.ts, through the viewer's mark): who won, who left first, who scored the most, who did a moment most, who lasted
// longer, who scored more. Only about a season finished and seen to the end, or the one you're on as far as you've seen it (who
// left first, who lasted longer of two who've both left). The same seed (a show and a week) deals the same round to everyone who's
// seen the same. Pure: src/lib/server/trivia.ts gathers the facts and keeps the scores; tests/trivia.test.js.
//
// Researched questions come first (db/trivia-research.js: the bot writes them a day before each episode, about the one before it
// and the season so far, and a second ask checks them; trivia_questions, 0140): the details a close watcher would catch, which the
// results can't say. The server picks which and in what order (only about episodes you've seen); these fill whatever's left.

export interface TriviaPerson {
  name: string;
  photo: string | null;
  /** The episode they left in (within what's counted), and how. */
  out: number | null;
  how: string | null;
  /** Each time they were gone and back before that (cast-stats.ts), somebody who's come back. */
  away?: { out: number }[];
  points: number;
  counts: Record<string, number>;
}

export interface TriviaSeason {
  seasonId: string;
  /** "Survivor 49". */
  label: string;
  /** Over and seen to the end: every kind of question. Otherwise only who left first and who lasted longer. */
  finished: boolean;
  cast: TriviaPerson[];
  /** The moments the stats count (not points), by their full names. */
  stats: { key: string; name: string }[];
  /** Exit methods that mean winning (Sole Survivor), and reaching the end without winning (Finalist). */
  winners: string[];
  finalists: string[];
}

export interface TriviaOption {
  key: string;
  label: string;
  photo: string | null;
}

export interface TriviaQuestion {
  /** Stable for a round: what it asks, about which season (the server grades by it); a researched one's is "r:<its id>". */
  id: string;
  /** The season it's about. */
  seasonId: string;
  /** "Who won Survivor 49?" */
  lead: string;
  /** A moment, for "Who did this most?"; else null. */
  what: string | null;
  options: TriviaOption[];
  answer: string;
  /** A researched question's line on what happened, shown once it's answered, and the page that says so. */
  why?: string | null;
  source?: string | null;
}

/** A question the bot researched and a second ask checked (trivia_questions). */
export interface ResearchedQuestion {
  id: string;
  seasonId: string;
  /** The latest episode aired when it was written, and the one it's about (never later). */
  madeAfter: number;
  episode: number;
  /** cast: its options are people (with faces); number: digits, smallest first; text: anything else. */
  kind: "cast" | "number" | "text";
  question: string;
  options: string[];
  answer: string;
  why: string | null;
  source: string;
}

/** Three questions a round. */
export const ROUND = 3;

type Kind = "winner" | "first" | "points" | "most" | "longer" | "more";
interface Candidate {
  kind: Kind;
  id: string;
  lead: string;
  what: string | null;
  answer: TriviaPerson;
  /** Two named (A or B?), or everyone else to draw three from. */
  pair?: TriviaPerson;
  pool: TriviaPerson[];
}

const opt = (p: TriviaPerson): TriviaOption => ({ key: p.name, label: p.name, photo: p.photo });
const keyOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The one person with the most of `of`, when nobody ties them and they have at least `least`. */
function leader(cast: TriviaPerson[], of: (p: TriviaPerson) => number, least: number): TriviaPerson | null {
  const sorted = [...cast].sort((a, b) => of(b) - of(a));
  if (!sorted.length || of(sorted[0]) < least) return null;
  if (sorted.length > 1 && of(sorted[1]) === of(sorted[0])) return null;
  return sorted[0];
}

/** Everything a season's facts can ask, before the round's few are dealt. */
function candidates(s: TriviaSeason, next: () => number): Candidate[] {
  const out: Candidate[] = [];
  const winners = new Set(s.winners);
  const stayed = new Set([...s.winners, ...s.finalists]);
  const others = (p: TriviaPerson) => s.cast.filter((c) => c !== p);
  if (s.finished) {
    const won = s.cast.filter((c) => c.how && winners.has(c.how));
    if (won.length === 1) out.push({ kind: "winner", id: `winner:${s.seasonId}`, lead: `Who won ${s.label}?`, what: null, answer: won[0], pool: others(won[0]) });
    const top = leader(s.cast, (c) => c.points, 1);
    if (top) out.push({ kind: "points", id: `points:${s.seasonId}`, lead: `Who scored the most points in ${s.label}?`, what: null, answer: top, pool: others(top) });
    for (const stat of s.stats) {
      const most = leader(s.cast, (c) => c.counts[stat.key] ?? 0, 2);
      if (most) out.push({ kind: "most", id: `most:${s.seasonId}:${keyOf(stat.key)}`, lead: `Who did this most in ${s.label}?`, what: stat.name, answer: most, pool: others(most) });
    }
  }
  // Who left first: the one person out in the earliest episode anyone left (never by reaching the end).
  // Somebody who came back left first all the same, the first time they went; who lasted longer isn't asked of them.
  const left = s.cast.filter((c) => c.away || (c.out != null && !(c.how && stayed.has(c.how))));
  const leftIn = (c: TriviaPerson) => c.away?.[0].out ?? c.out!;
  const firstEp = Math.min(...left.map(leftIn));
  const firsts = left.filter((c) => leftIn(c) === firstEp);
  const gone = left.filter((c) => !c.away);
  if (firsts.length === 1) out.push({ kind: "first", id: `first:${s.seasonId}`, lead: `Who left ${s.label} first?`, what: null, answer: firsts[0], pool: others(firsts[0]) });
  // Two who've both left, in different episodes: who lasted longer.
  const pairs = shuffled(gone, next);
  for (let i = 0; i + 1 < pairs.length && out.filter((c) => c.kind === "longer").length < 2; i += 2) {
    const [a, b] = [pairs[i], pairs[i + 1]];
    if (a.out === b.out) continue;
    const [later, earlier] = a.out! > b.out! ? [a, b] : [b, a];
    out.push({ kind: "longer", id: `longer:${s.seasonId}:${keyOf(later.name)}:${keyOf(earlier.name)}`, lead: `Who lasted longer in ${s.label}?`, what: null, answer: later, pair: earlier, pool: [] });
  }
  if (s.finished) {
    const scored = shuffled(s.cast, next);
    for (let i = 0; i + 1 < scored.length && !out.some((c) => c.kind === "more"); i += 2) {
      const [a, b] = [scored[i], scored[i + 1]];
      if (a.points === b.points) continue;
      const [more, less] = a.points > b.points ? [a, b] : [b, a];
      out.push({ kind: "more", id: `more:${s.seasonId}:${keyOf(more.name)}:${keyOf(less.name)}`, lead: `Who scored more in ${s.label}?`, what: null, answer: more, pair: less, pool: [] });
    }
  }
  return out;
}

/** A researched question as asked: a person's options with their faces (from the season's cast), shuffled unless they're numbers. */
function asked(q: ResearchedQuestion, seasons: TriviaSeason[], next: () => number): TriviaQuestion {
  const cast = seasons.find((s) => s.seasonId === q.seasonId)?.cast ?? [];
  const photo = (name: string) => (q.kind === "cast" ? (cast.find((c) => c.name === name)?.photo ?? null) : null);
  const options = q.kind === "number" ? q.options : shuffled(q.options, next);
  return { id: `r:${q.id}`, seasonId: q.seasonId, lead: q.question, what: null, options: options.map((o) => ({ key: o, label: o, photo: photo(o) })), answer: q.answer, why: q.why, source: q.source };
}

/**
 * A round: the researched questions first (as many as fit, in the order given), then up to ROUND in all from these seasons'
 * facts (the first is the round's own season), dealt by `seed`. At most one of each kind (two of "who did this most"), the round's
 * own season first; four faces a question (two for "A or B?").
 */
export function triviaRound(seasons: TriviaSeason[], seed: string, size = ROUND, researched: ResearchedQuestion[] = []): TriviaQuestion[] {
  // Their own draw, so the facts' questions deal as they always have.
  const mine = randomFrom(`${seed}|researched`);
  const first = researched.slice(0, size).map((q) => asked(q, seasons, mine));
  if (first.length >= size) return first;
  size -= first.length;
  const next = randomFrom(seed);
  const all = seasons.flatMap((s, i) => shuffled(candidates(s, next), next).map((c) => ({ c, i })));
  const taken: { c: Candidate; i: number }[] = [];
  const room = (k: Kind) => taken.filter((t) => t.c.kind === k).length < (k === "most" ? 2 : 1);
  for (const pass of [0, 1]) {
    for (const t of all) {
      if (taken.length >= size) break;
      if (taken.includes(t) || (pass === 0 && t.i > 0) || !room(t.c.kind)) continue;
      taken.push(t);
    }
  }
  const facts = shuffled(taken, next).map(({ c, i }) => {
    const people = c.pair ? [c.answer, c.pair] : [c.answer, ...shuffled(c.pool, next).slice(0, 3)];
    return { id: c.id, seasonId: seasons[i].seasonId, lead: c.lead, what: c.what, options: shuffled(people, next).map(opt), answer: c.answer.name };
  });
  return [...first, ...facts];
}

/** A question asked in an earlier round, read back for its answers (Tonight's "Ep 5's answers"): what it asked, the right answer. */
export interface AskedBack {
  id: string;
  seasonId: string;
  lead: string;
  what: string | null;
  answer: TriviaOption;
}

/**
 * A facts' question read back from its id alone (`winner:<season>`, `longer:<season>:<later>:<earlier>`...), against the seasons'
 * facts as they stand now: a past round isn't stored, and the facts only grow (your mark moves forward), so the answer is the one it
 * was graded on. A pair's answer is the id's first name. Null when the id names nothing these seasons hold (a season not read, a
 * stat gone); a researched one ("r:") is the server's (trivia_questions by id).
 */
export function readBack(seasons: TriviaSeason[], id: string): AskedBack | null {
  const [kind, seasonId, a, b] = id.split(":");
  const s = seasons.find((x) => x.seasonId === seasonId);
  if (!s || kind === "r") return null;
  const named = (k: string | undefined) => s.cast.find((c) => keyOf(c.name) === k) ?? null;
  if (kind === "longer" || kind === "more") {
    const [win, lose] = [named(a), named(b)];
    if (!win || !lose) return null;
    const lead = kind === "longer" ? `Who lasted longer in ${s.label}?` : `Who scored more in ${s.label}?`;
    return { id, seasonId, lead, what: null, answer: opt(win) };
  }
  // The single-answer kinds don't draw: a finished season's candidates hold every one of them.
  const c = candidates({ ...s, finished: true }, () => 0).find((x) => x.id === id);
  return c ? { id, seasonId, lead: c.lead, what: c.what, answer: opt(c.answer) } : null;
}

/** One question of a past round as Tonight shows it: the right answer, yours, and who on the couch got it. */
export interface PastAnswer extends AskedBack {
  /** Your option's label; null when you skipped it. */
  yours: string | null;
  right: boolean;
  /** The couch who got it right (never anyone's wrong answer). */
  couch: string[];
}

/** A past round's questions with your answers and the couch's right ones, in the order you answered them. */
export function pastAnswers(asked: AskedBack[], mine: Record<string, string>, theirs: { userId: string; answers: Record<string, string> }[]): PastAnswer[] {
  const order = Object.keys(mine);
  return [...asked]
    .sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id))
    .map((q) => ({
      ...q,
      yours: mine[q.id] ?? null,
      right: mine[q.id] === q.answer.key,
      couch: theirs.filter((t) => t.answers[q.id] === q.answer.key).map((t) => t.userId),
    }));
}

/** How many of a round's questions these answers got right (only questions in the round count). */
export function scoreRound(round: TriviaQuestion[], answers: Record<string, unknown>): number {
  return round.filter((q) => answers[q.id] === q.answer).length;
}

/** The Monday a moment's week starts on (UTC), "2026-10-26": a round's week. */
export function weekOf(now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
