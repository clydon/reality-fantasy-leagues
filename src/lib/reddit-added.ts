import type { RedditAmount } from "./talk";

// A Reddit thread somebody added to a watch along by hand (docs/PLAN-watch-along-talk.md, "Who gets an added thread"; the user, 2026-12-22:
// "we need a way to manually add a reddit thread"): who gets it, and which thread stands for a subreddit when there's more than one. One
// person never swaps the real thread for everyone. Pure, for the routes and the phone alike.

/** Who an added thread is for: everyone watching, the couch it was added on, a public room, or whoever added it alone. */
export type Whose = "everyone" | "couch" | "room" | "you";

/**
 * Who gets a thread added now. `reads`: the app reads its subreddit for this show or game. `has`: there's a thread of that subreddit's
 * already (the finder's, or one added for everyone). `near`: it was posted near the airtime or the start. `couch`: whoever adds it is on
 * a couch here. `room`: they're in a public room, its host or not.
 */
export function whoGets({ reads, has, near, couch, room = null }: { reads: boolean; has: boolean; near: boolean; couch: boolean; room?: "host" | "guest" | null }): Whose {
  if (room) return room === "host" ? "room" : "you";
  if (!couch) return "you";
  return reads && !has && near ? "everyone" : "couch";
}

/** The most threads one watch along reads at once: each live one is an ask of Reddit's every ten seconds. */
export const THREADS_MOST = 4;

/**
 * The threads somebody has, one a subreddit: what they or their couch added there, else the finder's own, else one added for everyone
 * (it's there because the finder had none, so the finder's takes the place back once it's posted). The finder's subreddits first.
 */
export function threadsFor<T extends { sub: string; id: string }>({ found, everyone, theirs }: { found: T[]; everyone: T[]; theirs: T[] }): (T & { added?: true })[] {
  const by = new Map<string, T & { added?: true }>();
  for (const t of found) by.set(t.sub.toLowerCase(), t);
  for (const t of everyone) if (!by.has(t.sub.toLowerCase())) by.set(t.sub.toLowerCase(), { ...t, added: true });
  const seen = new Set<string>();
  for (const t of theirs) {
    const k = t.sub.toLowerCase();
    if (!seen.has(k)) by.set(k, { ...t, added: true });
    seen.add(k);
  }
  return [...by.values()].slice(0, THREADS_MOST);
}

/** Where an added thread is kept (reddit_picks' key): the episode's or the game's own for everyone, that and whose for anyone else. */
export const addedKey = (key: string, whose: Whose, id: string | null) => (whose === "everyone" ? key : `${key}|${{ couch: "c", room: "r", you: "u" }[whose]}:${id}`);

const HOUR = 3_600_000;
/** Posted from a day before the airtime or the start to twelve hours after: the episode's or the game's own thread. */
export const isNear = (posted: number, at: number) => posted >= at - 24 * HOUR && posted <= at + 12 * HOUR;
/** What can be added at all: up to a fortnight before (a week's open thread, still going), never one posted once it was long over. */
export const isUsable = (posted: number, at: number) => posted >= at - 14 * 24 * HOUR && posted <= at + 12 * HOUR;

// ---- each thread's own switch, yours alone (by subreddit, wherever it comes up) ----

/**
 * A thread's switch tapped. The last one off is Off, and what you'd silenced before stays as it was, so A few or All brings back what you
 * had; at Off, one switched on brings Reddit back with only that one.
 */
export function flipThread(sub: string, { subs, amount, silenced }: { subs: string[]; amount: RedditAmount; silenced: string[] }): { amount: RedditAmount; silenced: string[] } {
  const me = sub.toLowerCase();
  const here = subs.map((x) => x.toLowerCase());
  const off = new Set(silenced.map((x) => x.toLowerCase()));
  if (amount === "off") return { amount: "few", silenced: [...new Set([...off, ...here])].filter((x) => x !== me) };
  if (off.has(me)) return { amount, silenced: [...off].filter((x) => x !== me) };
  if (here.every((x) => x === me || off.has(x))) return { amount: "off", silenced: [...off] };
  return { amount, silenced: [...off, me] };
}
