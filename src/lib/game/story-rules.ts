// "What happens next?" (docs/PLAN-story-games.md): how the people who watched settle one of its questions, and how it's asked once it's been. Pure; tests/story-rules.test.js. Read by server/story.ts and the page.

import { didThen, doesNow } from "./does-what";

/** What somebody saw: yes or no, or the keys of the choices it was, as they're kept (story-shapes.ts packed). Not sure is for no side. */
export type Says = string;
export const UNSURE = "unsure";
/** What a game makes of one: what it was, nobody's ("none": it counts for nobody), or still being asked. */
export type Settled = { answer: string; how: "couch" | "everyone" } | null;

/** How long somebody who's seen it and hasn't said is waited for. */
export const WAIT_MS = 24 * 3_600_000;
/** Everybody else's say breaks a tie, or answers one for everybody, only once this many of them were sure and two thirds agree. */
export const CROWD = 5;

/** How many said each, the most first. */
const counted = (says: string[]) => [...says.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);

/** What a crowd of people who saw it says, or null: too few of them, or too split. */
export function crowdSays(says: string[], least = CROWD): string | null {
  const [most] = counted(says);
  return most && says.length >= least && most[1] * 3 >= says.length * 2 ? most[0] : null;
}

/**
 * How a game settles one among its own people (`says`: those who were sure, an answer each). Most of them, as soon as the rest couldn't change it; "not sure" is for no side. `left`: how many more have
 * seen it and haven't said (nobody, once they've been waited for: WAIT_MS). A tie goes to `others`: everybody else who's seen that episode. With too few of them, or nobody sure, it's nobody's.
 */
export function settleOne(o: { says: string[]; unsure: number; left: number; others: string[] }): Settled {
  const [most, next] = counted(o.says);
  if (most && most[1] > (next?.[1] ?? 0) + o.left) return { answer: most[0], how: "couch" };
  if (o.left > 0 || o.says.length + o.unsure === 0) return null;
  // Everybody's said, and it's level (or nobody was sure).
  const all = crowdSays(o.others);
  return all ? { answer: all, how: "everyone" } : { answer: "none", how: "couch" };
}

/** "Does somebody get hurt?" once it's been: "Did somebody get hurt?"; "Who goes home?", "Who went home?"; "How many go home?", "How many went home?". */
export const pastOf = (q: string): string =>
  /^How many /.test(q)
    ? q.replace(/^How many (.+)\?$/, (_, does: string) => `How many ${didThen(doesNow(does))}?`)
    : /^(?:Who|Which \p{L}+) /u.test(q)
    ? q.replace(/^(Who|Which \p{L}+) (.+?)(, an? .+)?\?$/u, (_, who: string, now: string, or?: string) => `${who} ${didThen(now)}${or ?? ""}?`)
    : q.replace(/^(does|do|is|are)\b/i, (w) => (/^do/i.test(w) ? "Did" : /^is$/i.test(w) ? "Was" : "Were"));
