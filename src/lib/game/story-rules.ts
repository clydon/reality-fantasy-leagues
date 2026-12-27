// "Will we see it?" (docs/PLAN-story-games.md): what a question may say, and how the people who watched settle one. Pure; tests/story-rules.test.js. Read by server/story.ts and the page.

export type Says = "yes" | "no" | "unsure";
/** What a game makes of one: yes, no, nobody's (it counts for nobody), or still being asked. */
export type Settled = { answer: "yes" | "no" | "none"; how: "couch" | "everyone" } | null;

/** How long somebody who's seen it and hasn't said is waited for. */
export const WAIT_MS = 24 * 3_600_000;
/** Everybody else's say breaks a tie, or answers one for everybody, only once this many of them were sure and two thirds agree. */
export const CROWD = 5;

/** What a crowd of people who saw it says, or null: too few of them, or too split. */
export function crowdSays(yes: number, no: number, least = CROWD): "yes" | "no" | null {
  const n = yes + no;
  if (n < least) return null;
  return yes * 3 >= n * 2 ? "yes" : no * 3 >= n * 2 ? "no" : null;
}

/**
 * How a game settles one among its own people. Most of those who were sure, as soon as the rest couldn't change it; "not sure" is for neither side. `left`: how many more have seen it and
 * haven't said (nobody, once they've been waited for: WAIT_MS). A tie goes to `others`: everybody else who's seen that episode. With too few of them, or nobody sure, it's nobody's.
 */
export function settleOne(o: { yes: number; no: number; unsure: number; left: number; others: { yes: number; no: number } }): Settled {
  const { yes, no, left } = o;
  if (yes > no + left) return { answer: "yes", how: "couch" };
  if (no > yes + left) return { answer: "no", how: "couch" };
  if (left > 0 || yes + no + o.unsure === 0) return null;
  // Everybody's said, and it's level (or nobody was sure).
  const most = crowdSays(o.others.yes, o.others.no);
  return most ? { answer: most, how: "everyone" } : { answer: "none", how: "couch" };
}

/** What a question's about, where our own results can settle it: a moment (or "out": they left), and to whom, or to either of two; nobody named, anybody. */
export interface About {
  m: string;
  who?: string | string[];
}
/** What our results say of an episode: who left (null: not in yet), and who did what (null: not every result's in). */
export interface NightFacts {
  out: string[] | null;
  did: Map<string, string[]> | null;
}
/** What our own results say happened, or null: not in yet, or nothing they'd say. `patchy`: moments a recap often leaves out, so nobody down for one doesn't mean nobody did. */
export function recordSays(a: About, x: NightFacts, patchy: Set<string> = new Set()): { answer: "yes" | "no"; who: string[] } | null {
  const who = a.m === "out" ? x.out : x.did ? (x.did.get(a.m) ?? []) : null;
  if (!who) return null;
  if (a.who ? [a.who].flat().some((x) => who.includes(x)) : who.length) return { answer: "yes", who };
  return patchy.has(a.m) ? null : { answer: "no", who };
}

/** "Does Snape turn up?" once it's been: "Did Snape turn up?" */
export const pastOf = (q: string): string => q.replace(/^(does|do|is|are)\b/i, (w) => (/^do/i.test(w) ? "Did" : /^is$/i.test(w) ? "Was" : "Were"));

/** What can't be pointed at when it happens: somebody's opinion of it. */
const OPINION = /\b(kind|kindly|nice|mean|funny|sad|happy|jealous|rude|smart|stupid|brave|better|worse|closer|proud|really|finally|enough|seem|seems|feel|feels|like each other|in love|believe|trust|understand|forgive)\b/i;
/** Two things in one: "and" between two verbs is a guess at two answers. A name or a pair of people is not. */
const TWO = /\b(and|or) (then|also|does|do|gets?|goes?|says?|tells?|makes?|takes?)\b/i;
/**
 * A question somebody wrote for an episode, tidied, or null when it isn't one we'd ask: it starts with Does or Do and asks one thing in at most fourteen words, about something you could
 * point at. (Tried on ChatGPT, 2026-12-26: it kept to this every time, and was no good at settling the ones that don't: an opinion was the one thing it made up.)
 */
export function askable(raw: string): string | null {
  const q = raw.replace(/[“”]/g, '"').replace(/\s+/g, " ").trim().replace(/[?.!\s]+$/, "");
  if (!/^(does|do) \S/i.test(q)) return null;
  const words = q.split(" ").length;
  if (words < 3 || words > 14 || q.length > 110) return null;
  if (OPINION.test(q) || TWO.test(q)) return null;
  return `${q[0].toUpperCase()}${q.slice(1)}?`;
}

/** Whose picture a question wears: the first of the cast it names, by their whole name, their last or their first where only one has it. */
export function whoIn(q: string, cast: string[]): string | null {
  const plain = (s: string) => ` ${s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/['’]s\b/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;
  const text = plain(q);
  const parts = cast.map((name) => ({ name, whole: plain(name), w: plain(name).trim().split(" ").filter((x) => !TITLES.has(x)) }));
  const only = (x: string) => x.length > 1 && parts.filter((p) => p.w.includes(x)).length === 1;
  const at = parts.flatMap((p) => {
    const found = [p.whole, ...p.w.filter(only).map((x) => ` ${x} `)].map((x) => text.indexOf(x)).filter((i) => i >= 0);
    return found.length ? [{ name: p.name, i: Math.min(...found), whole: text.includes(p.whole) }] : [];
  });
  return at.sort((a, b) => a.i - b.i || Number(b.whole) - Number(a.whole))[0]?.name ?? null;
}
const TITLES = new Set(["dr", "doctor", "professor", "prof", "mr", "mrs", "ms", "miss", "sir", "lady", "lord", "captain", "capt", "detective", "agent", "officer", "sergeant", "nurse", "the", "aunt", "uncle"]);

/** For a story nobody's written questions for: things any episode of anything might have. `{}` is somebody in it. A small one's marked. */
const ANY: [string, boolean][] = [
  ["Does {} tell a lie?", false],
  ["Does {} cry?", false],
  ["Does somebody get hurt?", false],
  ["Do two people kiss?", false],
  ["Does {} get into a fight?", false],
  ["Does {} find something hidden?", false],
  ["Does somebody new turn up?", false],
  ["Does {} go somewhere they shouldn't?", false],
  ["Does {} say sorry?", false],
  ["Does it end on a cliffhanger?", false],
  ["Does {} eat something?", true],
  ["Does {} drop something?", true],
  ["Does {} slam a door?", true],
  ["Does somebody's phone ring?", true],
  ["Does {} run?", true],
  ["Does it rain?", true],
  ["Does {} laugh out loud?", true],
  ["Does {} drink something?", true],
];
/**
 * Five from the list, three big and two small, about five different people (the show's first, in its own order: each by what they go by), the same for everybody: `rand` is seeded by the
 * season and episode.
 */
export function anyFive(cast: string[], rand: () => number): { question: string; who: string | null; small: boolean }[] {
  const deal = <T,>(list: T[]) => list.map((x) => ({ x, k: rand() })).sort((a, b) => a.k - b.k).map((o) => o.x);
  const people = deal(cast.slice(0, 8));
  return [...deal(ANY.filter(([, s]) => !s)).slice(0, 3), ...deal(ANY.filter(([, s]) => s)).slice(0, 2)].map(([q, small]) => {
    if (!q.includes("{}")) return { question: q, who: null, small };
    const who = people.shift() ?? null;
    return { question: q.replace("{}", who?.replace(/^The /, "the ") ?? "somebody"), who, small };
  });
}
