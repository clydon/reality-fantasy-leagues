import type { RedditComment } from "./server/reddit";

// The watch along's talk as rows (docs/PLAN-watch-along-talk.md, "The rules"): one conversation, and people always win. What people say
// keeps its place; Reddit between two people is one row, and what it's saying now is the list's last. Pure, for a show's watch along and
// a game's alike (src/new/ui/talk.tsx draws them): a place is where a line sits in the list, in ms (the episode's clock, or a game's).

/** One of Reddit's, at its place in the list. */
export type Placed = RedditComment & { place: number };
/** Anything else in the talk: what a person said, or a moment of the night's own (a result, a call, a note). */
export type Line = { key: string; place: number; person?: boolean };
/** A run of Reddit's comments: from a place, up to another. `cs`: the ones there are words for (the count is counter's). */
export type Stretch = { key: string; from: number; to: number; cs: Placed[] };
export type Row<L extends Line> = { key: string; line: L; tight: boolean; stretch?: undefined } | { key: string; stretch: Stretch; line?: undefined };

/** People this close together are one burst: Reddit doesn't come between them (its comments wait for the next stretch)... */
export const BURST_MS = 20_000;
/** ...and one this soon after another is drawn tight. */
export const TIGHT_MS = 6_000;
/** Nobody's spoken for this long: Reddit has most of the room. */
export const QUIET_MS = 90_000;
/** Reddit's last row while people talk: two lines of a comment. */
export const TWO_LINES = 44;
/** Under this much chat, friends and Reddit's row don't both fit: Reddit's is what goes. */
const BOTH_FIT = 190;

/** The talk as rows, both lists in order: `now` is what Reddit has said since the last line, the list's last row. */
export function foldTalk<L extends Line>(lines: L[], said: Placed[]): { rows: Row<L>[]; now: Stretch } {
  const rows: Row<L>[] = [];
  let from = -Infinity;
  let i = 0;
  let last = -Infinity;
  for (const line of lines) {
    const gap = line.person ? line.place - last : Infinity;
    if (gap > BURST_MS) {
      let j = i;
      while (j < said.length && said[j].place < line.place) j++;
      if (j > i) rows.push({ key: `s:${line.key}`, stretch: { key: `s:${line.key}`, from, to: line.place, cs: said.slice(i, j) } });
      i = j;
      from = line.place;
    }
    rows.push({ key: line.key, line, tight: gap < TIGHT_MS });
    if (line.person) last = line.place;
  }
  return { rows, now: { key: "now", from, to: Infinity, cs: said.slice(i) } };
}

// ---- how many ----

/** `n` comments of a subreddit's at a place. `more`: there were others just before it that no read had room for. */
export type Tick = { place: number; sub: string; n: number; more?: boolean };
export type Count = { n: number; more: boolean };

/** How many came between two places (from, up to but not at `to`), of the subreddits that aren't off: read as they came, since the words
 *  kept are only some of them. */
export function counter(ticks: Tick[], off: string[] = []): (from: number, to: number) => Count {
  const quiet = new Set(off.map((s) => s.toLowerCase()));
  const own = ticks.filter((t) => !quiet.has(t.sub.toLowerCase())).sort((a, b) => a.place - b.place);
  const upTo = [0];
  const gaps = [0];
  for (const t of own) {
    upTo.push(upTo[upTo.length - 1] + t.n);
    gaps.push(gaps[gaps.length - 1] + (t.more ? 1 : 0));
  }
  const before = (place: number) => {
    let [a, b] = [0, own.length];
    while (a < b) {
      const m = (a + b) >> 1;
      if (own[m].place < place) a = m + 1;
      else b = m;
    }
    return a;
  };
  return (from, to) => {
    const [a, b] = [before(from), before(to)];
    return { n: Math.max(0, upTo[b] - upTo[a]), more: gaps[b] > gaps[a] };
  };
}

/** "77", "1,204"; "300+" where a read couldn't hold them all. */
export const countWords = ({ n, more }: Count) => (!more ? n.toLocaleString("en-US") : `${(n >= 100 ? Math.floor(n / 100) * 100 : n).toLocaleString("en-US")}+`);

/** Which of a read's comments come after some it had no room for: the oldest of each subreddit's, where a full read starts later than
 *  the last one ended. `newest`: each subreddit's newest as of the last read, brought up to date here. */
export function missedBefore(pool: RedditComment[], newest: Map<string, number>, full = FULL_READ): Set<string> {
  const by = new Map<string, RedditComment[]>();
  for (const c of pool) by.set(c.sub, [...(by.get(c.sub) ?? []), c]);
  const out = new Set<string>();
  for (const [sub, cs] of by) {
    const first = cs.reduce((a, c) => (c.at < a.at ? c : a));
    const was = newest.get(sub);
    if (was != null && cs.length >= full && first.at > was) out.add(first.id);
    newest.set(sub, Math.max(was ?? -Infinity, ...cs.map((c) => c.at)));
  }
  return out;
}
/** A read is a thread's newest hundred, less the deleted. */
const FULL_READ = 85;

// ---- which one ----

/** How much a comment is worth reading: its votes once there are some; live, when nobody has voted (4 in 100 have three votes within a
 *  minute), one with something to say, four to 22 words and no link. */
export function worth(c: RedditComment, mine: string | null = null): number {
  const words = c.body.trim().split(/\s+/).length;
  return Math.max(0, c.score - 1) * 3 + (words >= 4 ? 2 : 0) + (words <= 22 ? 2 : -2) + (/https?:|!\[/.test(c.body) ? -6 : 0) + (mine && c.sub.toLowerCase() === mine.toLowerCase() ? 2 : 0);
}

/** The one that stands for a stretch: the most worth reading, the newest of those as good. `mine`: your own team's subreddit, a little
 *  ahead. `not`: the one at the list's foot, so nothing's said twice. */
export function standsFor<C extends RedditComment>(cs: C[], mine: string | null = null, not: string | null = null): C | null {
  const others = cs.filter((c) => c.id !== not);
  const from = others.length ? others : cs;
  return from.length ? from.reduce((a, c) => (worth(c, mine) >= worth(a, mine) ? c : a)) : null;
}

/** The best of a stretch, in the order they were said. */
export const topOf = <C extends RedditComment>(cs: C[], n: number, mine: string | null = null): C[] =>
  cs.length <= n
    ? cs
    : [...cs]
        .sort((a, b) => worth(b, mine) - worth(a, mine) || b.at - a.at)
        .slice(0, n)
        .sort((a, b) => a.at - b.at);

/** Nothing older than this before the newest is what's being said now. */
const NOW_MS = 30_000;
/** How long one's held: long enough to read. */
export const heldFor = (c: RedditComment) => (c.body.length > 90 ? 9_000 : 6_000);

/** What Reddit's row says next, of what's come since someone last spoke: the last few at once on a chat just opened, then one at a time.
 *  `seen` has everything it has passed over or said: the choice is always from what's new. Null while there's nothing new. */
export function nextNow<C extends RedditComment>(cs: C[], seen: Set<string>, mine: string | null, atOnce: number): { show: C[]; wait: number } | null {
  const since = (cs[cs.length - 1]?.at ?? 0) - NOW_MS;
  const fresh = cs.filter((c) => !seen.has(c.id) && c.at >= since);
  if (!fresh.length) return null;
  const first = !seen.size;
  for (const c of fresh) seen.add(c.id);
  if (first) return { show: fresh.slice(-atOnce), wait: 1_200 };
  const one = standsFor(fresh, mine)!;
  return { show: [one], wait: heldFor(one) };
}

// ---- how much room ----

export type RedditAmount = "off" | "few" | "all";

/**
 * How tall Reddit's row at the list's foot is, in a chat `room` px tall: two lines while people talk (a third of the chat at All), most of
 * it once they've been quiet, all of it with nobody; only its two lines till Reddit's said something since the last of them (`since`); none where a small phone hasn't room for both, or there's nothing to say.
 */
export function footFor({ room, amount, alone, quiet, any, since = true }: { room: number; amount: RedditAmount; alone: boolean; quiet: boolean; any: boolean; since?: boolean }): number {
  if (amount === "off" || !any) return 0;
  if (alone) return room;
  if (quiet && since) return Math.round(room * 0.6);
  if (room < BOTH_FIT) return 0;
  return amount === "all" && since ? Math.max(TWO_LINES, Math.round(room * 0.34)) : TWO_LINES;
}

/** Whether the talk has gone quiet: nobody's said anything for QUIET_MS, by the talk's own clock and by yours (a message that took its
 *  time to reach you counts from when it did). */
export const isQuiet = (here: number, lastSaid: number | null, sinceItCame: number) => lastSaid == null || (here - lastSaid > QUIET_MS && sinceItCame > QUIET_MS);

// ---- what's kept ----

/** The words kept on a phone: past `most`, the newest half whole and the best few of each minute before it (a history's own shape). */
export function thin<C extends RedditComment>(cs: C[], most: number, aMinute = 5): C[] {
  if (cs.length <= most) return cs;
  const from = cs.length - Math.floor(most / 2);
  const by = new Map<number, C[]>();
  for (const c of cs.slice(0, from)) {
    const m = Math.floor(c.at / 60_000);
    by.set(m, [...(by.get(m) ?? []), c]);
  }
  return [...[...by.values()].flatMap((m) => topOf(m, aMinute)), ...cs.slice(from)];
}

/** The part of a stretch to read next, so one read holds it (the server's most a window): whole minutes from `from`, on a comment's own
 *  time, at most `most` comments by `count` and ten minutes. */
export function readNext(from: number, to: number, count: (from: number, to: number) => number, most = 350): { from: number; to: number } {
  const MIN = 60_000;
  const a = Math.floor(from / MIN) * MIN;
  let b = a + MIN;
  while (b < to && b - a < 10 * MIN && count(a, b + MIN) <= most) b += MIN;
  return { from: a, to: b };
}
