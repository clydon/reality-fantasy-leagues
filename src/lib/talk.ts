import type { RedditComment } from "./server/reddit";

// The watch along's talk as rows (docs/PLAN-watch-along-talk.md, "The rules"): one conversation in order of time, and people always win. What
// people say keeps its place; Reddit between two of them is one row, and so is what there's no room for since the last of them. The rest of
// it is plain lines, and with nobody there every one is. Pure, for a show's watch along and a game's alike (src/new/ui/talk.tsx draws them): a
// place is where a line sits in the list, in ms (the episode's clock, or a game's).

/** One of Reddit's, at its place in the list. */
export type Placed = RedditComment & { place: number };
/** Anything else in the talk: what a person said, or a moment of the night's own (a result, a call, a note). */
export type Line = { key: string; place: number; person?: boolean };
/** A run of Reddit's comments: from a place, up to another. `cs`: the ones there are words for (the count is counter's). */
export type Stretch = { key: string; from: number; to: number; cs: Placed[] };
export type Row<L extends Line> =
  | { key: string; line: L; tight: boolean; stretch?: undefined; said?: undefined }
  | { key: string; stretch: Stretch; line?: undefined; said?: undefined }
  | { key: string; said: Placed; line?: undefined; stretch?: undefined };

/** People this close together are one burst: Reddit doesn't come between them (its comments wait for the next stretch)... */
export const BURST_MS = 20_000;
/** ...and one this soon after another is drawn tight. */
export const TIGHT_MS = 6_000;
/** Nobody's spoken for this long: Reddit has most of the room. */
export const QUIET_MS = 90_000;
/** Reddit's newest while people talk: two lines of a comment. */
export const TWO_LINES = 44;
/** Under this much chat, friends and Reddit's row don't both fit: Reddit's is what goes. */
const BOTH_FIT = 190;

/**
 * The talk as rows, both lists in order. `plainFrom`: Reddit's from there on are lines of their own, and before it they're folded into the
 * stretch they're in (nothing plain when it's left out; everything at -Infinity). `picked`: which of those are said, at A few.
 */
export function foldTalk<L extends Line>(lines: L[], said: Placed[], plainFrom = Infinity, picked: (c: Placed) => boolean = () => true): Row<L>[] {
  const rows: Row<L>[] = [];
  let from = -Infinity;
  let after = "";
  let i = 0;
  let last = -Infinity;
  const reddit = (upTo: number) => {
    let j = i;
    while (j < said.length && said[j].place < upTo && said[j].place < plainFrom) j++;
    // (Its key is what it comes after, so one you've opened stays open as somebody speaks.)
    if (j > i) rows.push({ key: `s:${after}`, stretch: { key: `s:${after}`, from, to: Math.min(upTo, plainFrom), cs: said.slice(i, j) } });
    for (; j < said.length && said[j].place < upTo; j++) if (picked(said[j])) rows.push({ key: `r:${said[j].id}`, said: said[j] });
    i = j;
  };
  for (const line of lines) {
    const gap = line.person ? line.place - last : Infinity;
    if (gap > BURST_MS) {
      reddit(line.place);
      from = line.place;
      after = line.key;
    }
    rows.push({ key: line.key, line, tight: gap < TIGHT_MS });
    if (line.person) last = line.place;
  }
  reddit(Infinity);
  return rows;
}

/**
 * Where the plain lines start, so nobody's words are moved off by them: with nobody there, at the start of it all; else the newest of what's come
 * since the last person's burst began, as many as fit in `room` px (one at least), by how tall each is. Infinity: none of it is.
 */
export function plainSince(lines: Line[], said: Placed[], room: number, tall: (c: Placed) => number, picked: (c: Placed) => boolean = () => true): number {
  const people = lines.filter((l) => l.person);
  if (!people.length) return -Infinity;
  if (room <= 0) return Infinity;
  let k = people.length - 1;
  while (k > 0 && people[k].place - people[k - 1].place <= BURST_MS) k--;
  let from = Infinity;
  for (let i = said.length - 1; i >= 0 && said[i].place >= people[k].place; i--) {
    if (!picked(said[i])) continue;
    room -= tall(said[i]);
    if (room < 0 && from < Infinity) break;
    from = said[i].place;
  }
  return from;
}

/** About how tall a comment is, in a talk `width` px wide: its lines at 14 px, and a GIF's own height. Near enough to choose how many fit. */
export function tallOf(c: RedditComment, width: number): number {
  const across = Math.max(20, (width - 48 - (c.score >= 5 ? 44 : 0)) / 6.9);
  const lines = c.body.split(/\n+/).reduce((n, t) => n + Math.max(1, Math.ceil(t.length / across)), 0);
  return lines * 19.6 + 10 + (/!\[/.test(c.body) ? 110 : 0);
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

/** The best of a minute, at A few: as many as a history keeps of one. */
const A_MINUTE = 5;

/**
 * What's said next at A few: what's there already (a chat just opened, a moment gone to) the best of each minute of it at once, then one at a time from
 * what's new, held long enough to read. `seen` has everything it has passed over or said, `chosen` what it said: once said it's there to be read
 * back to. `hold`: nothing new just now. Null while there's nothing to add.
 */
export function nextNow<C extends RedditComment>(cs: C[], seen: Set<string>, chosen: ReadonlySet<string>, mine: string | null, hold = false): { show: C[]; wait: number } | null {
  const since = (cs[cs.length - 1]?.at ?? 0) - NOW_MS;
  const unseen = cs.filter((c) => !seen.has(c.id));
  const old = unseen.filter((c) => c.at < since);
  const filling = !seen.size || old.length > 0;
  const take = hold && !filling ? [] : unseen;
  if (!take.length) return null;
  for (const c of take) seen.add(c.id);
  if (!filling) {
    const one = standsFor(take, mine)!;
    return { show: [one], wait: heldFor(one) };
  }
  const minuteOf = (c: C) => Math.floor(c.at / 60_000);
  const had = new Map<number, number>();
  for (const c of cs) if (chosen.has(c.id)) had.set(minuteOf(c), (had.get(minuteOf(c)) ?? 0) + 1);
  const by = new Map<number, C[]>();
  for (const c of take) by.set(minuteOf(c), [...(by.get(minuteOf(c)) ?? []), c]);
  return { show: [...by].flatMap(([m, of]) => topOf(of, Math.max(0, A_MINUTE - (had.get(m) ?? 0)), mine)), wait: 1_200 };
}

// ---- coming in ----

/** How long one of Reddit's waits past its moment, and the whole minutes what's asked for is in (so viewers near one moment share an answer at the edge). */
const MIN_MS = 60_000;
/** Your moment in the thread's own time, and the wall's, as last looked at. */
export type Stood = { moment: number; wall: number };
/** Whether you've just come to where you are, so all that's been said up to there is asked for: opened, gone back or on, or the phone had it put away a while (nothing was
 *  read meanwhile). Never a pause, which only stands still. */
export const cameIn = (last: Stood | null, now: Stood): boolean =>
  !last || now.moment < last.moment - 5_000 || now.moment > last.moment + (now.wall - last.wall) + 20_000 || now.wall - last.wall > 90_000;
/** How far into an episode's airing (ms, whole minutes) what you've reached goes, `aired` into it yourself: to the minute after it, the last of it held here till it's due. All
 *  that was said before it began, from its very start. */
export const intoFor = (aired: number, delay: number): number => Math.max(0, Math.ceil((aired - delay) / MIN_MS) * MIN_MS);

/** When the first comment from `begins` on was said, of the subreddits that aren't off, where none has reached you: what the server told (`next`), or one that's been read since. */
export function firstOf({ next, pool, begins, off }: { next: { sub: string; at: number }[]; pool: RedditComment[]; begins: number; off: string[] }): number | null {
  const ats = [...next, ...pool.filter((c) => c.score > -3)].filter((c) => c.at >= begins && !off.includes(c.sub.toLowerCase())).map((c) => c.at);
  return ats.length ? Math.min(...ats) : null;
}
/** How long till then, in minutes: a game's own clock could say what's still to come in it (an inning, a quarter). */
export const inMinutes = (ms: number): string => (ms <= MIN_MS ? "in a minute" : `in ${Math.ceil(ms / MIN_MS)} min`);

// ---- how much room ----

export type RedditAmount = "off" | "few" | "all";

/**
 * How much of a chat `room` px tall Reddit's plain lines may take at its foot: two lines while people talk (a third of the chat at All), most of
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
