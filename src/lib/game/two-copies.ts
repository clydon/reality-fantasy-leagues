// Two people on one episode whose copies aren't the same length (note 1208). A stream with no ads at 40:00 is a recording's 54:00, so what one of
// them says, scores or calls at a minute of their own clock isn't at that minute of the other's. Each thing is kept with the minute of whoever said
// it and how long their copy is (migration 0562), and comes out on somebody else's clock once it has surely gone by for them.
//
// Our clock is a guess at somebody's television: late is safe, early is a spoiler. So whoever spoke is taken to be as far into the airing as they
// could be, and whoever's reading as little as they could be. Two on the same kind of copy go by the minute, as they always have. Pure
// (tests/two-copies.test.js); `placeSql` is the same rule where only the database counts (scripts/dev-test/check-two-copies.js holds them together).

import { copyTooShort, guessCopyMs, holdMs, type AdsBy } from "./watch-along";

/** A moment as it was kept: where its writer's own clock was, and what's known of their copy. */
export interface Stamp {
  /** Their own clock (ms); past the end of a copy with no ads, past the airing's as well (watch-along.ts placeAt). */
  at: number;
  /** How long their copy is (ms): the airing's own length where they've said it has the ads. Null: not known, and it goes by its minute. */
  copy?: number | null;
  /** Watching the airing itself: how long it had been on (ms). Their clock isn't that: it stands still in the ad breaks. */
  aired?: number | null;
  /** How much further on than that clock they could have been (tv-clock.ts furtherBy): breaks skipped and not said, or counted and not there. */
  late?: number | null;
  /** The most of the show itself they can have seen by then, ads aside (tv-clock.ts shownBy): known of somebody who skips them. */
  show?: number | null;
}

/** Whoever's reading: their clock, and the same of their copy. */
export interface Where extends Stamp {
  /** How long the airing was, ads and all (ms). */
  slot: number;
  /** What's unsure of their own clock (tv-clock.ts holdOf): everybody else's things come that much later. */
  hold?: number;
  /** How many of the airing's ads are behind them, as they've told us of a copy with none (tv-clock.ts tooLate). */
  by?: AdsBy | null;
}

/** About the same copy: an intro cut, a player that rounds. */
const SAME_MS = 90_000;
/** The least of an hour that's the show: whoever hasn't said how long theirs is may be on the shortest there are. */
const SHORTEST = 0.7;

/** How far the ads can be from evenly spread: Reddit's hold (watch-along.ts), and a minute more, since a friend's word waits half a minute where a comment waits one. */
const MORE = 60_000;
const waitMs = (slot: number) => holdMs(slot) + MORE;

/** What a phone says its copy is, as it's kept: none where it says nothing (or a slip); never longer than the airing. */
export function copyOf(v: unknown, slot: number): number | null {
  const ms = Math.floor(Number(v));
  if (v === null || v === undefined || v === "" || !Number.isFinite(ms) || ms <= 0 || copyTooShort(ms, slot)) return null;
  return slot - ms <= SAME_MS ? slot : ms;
}

const noAds = (t: Pick<Stamp, "copy" | "aired">, slot: number): t is { copy: number; aired?: null } => t.aired == null && t.copy != null && t.copy < slot;
const guessed = (copy: number, slot: number) => copy === guessCopyMs(slot);
const shortest = (copy: number, slot: number) => (guessed(copy, slot) ? Math.min(copy, Math.floor(slot * SHORTEST)) : copy);

/** As far on as they could have been by their own clock: never past the end for that. */
const furthest = (t: Stamp, slot: number): Stamp => (t.late ? { ...t, late: 0, at: Math.max(t.at, Math.min(slot, t.at + t.late)), ...(t.aired != null && { aired: Math.max(t.aired, Math.min(slot, t.aired + t.late)) }) } : t);
/** A recording of it is never ahead of it being on (`on`: how long it has been): once somebody skipping the ads has all but caught up with it, that's all there can be that they haven't said. (A clock well past it is on something
 *  that was out before it aired, and says nothing.) */
export const lateAt = (late: number, at: number, on: number | null): number => (on === null || at > on + 120_000 ? late : Math.min(late, Math.max(0, on - at)));
/** The furthest into the airing somebody can have been. */
export function latestOf(said: Stamp, slot: number): number {
  const t = furthest(said, slot);
  if (t.aired != null) return t.aired;
  if (!noAds(t, slot) || t.at >= slot) return t.at;
  const copy = shortest(t.copy, slot);
  return Math.min(t.at + slot - copy, Math.floor((t.at * slot) / copy) + waitMs(slot), slot);
}

/** How much longer one copy without the ads is than another, where that's more than a rounding: all of it may be before the moment. (A guess is taken at its word: where theirs is
 *  typed and shorter, it may be a cut of it. Two guesses are the same.) */
const longerBy = (mine: number, theirs: number) => (mine - theirs <= SAME_MS ? 0 : mine - theirs);

/** The moment of your own clock at which something somebody else said has surely gone by for you (before LATE_MS). Once you've finished there's nothing left to wait for. */
export const placeFor = (t: Stamp, v: Where): number => placed(furthest(t, v.slot), v) + holdNow(v);
const holdNow = (v: Where) => (v.hold && v.at < v.slot ? v.hold : 0);
function placed(t: Stamp, v: Where): number {
  if (t.copy == null && t.aired == null) return t.at;
  const { slot } = v;
  if (v.aired != null) return Math.max(0, v.at + latestOf(t, slot) - v.aired);
  if (!noAds(v, slot)) return latestOf(t, slot);
  if (noAds(t, slot)) return t.at >= slot ? t.at : t.at + longerBy(v.copy, t.copy);
  const aired = latestOf(t, slot);
  const spread = Math.min(aired, Math.floor(((aired + waitMs(slot)) * v.copy) / slot));
  // (So many ads were behind them by then, they've said: and no more than those are counted on, till the spread has caught up with it.)
  const by = v.by ? Math.min(spread, Math.max(v.by.at, aired + MORE - v.by.ads)) : spread;
  // (Theirs has no ads in it: how much of the show somebody's seen is its minute, wherever the ads they skipped were.)
  return t.show == null ? by : Math.min(by, t.show + longerBy(v.copy, guessCopyMs(slot)));
}

/** About where somebody is on your clock, to say how far apart you are: neither early nor late. */
export function nearFor(t: Stamp, v: Where): number {
  if (t.copy == null && t.aired == null) return t.at;
  const { slot } = v;
  // (What both have seen of the show itself says it best, where somebody skips the ads: which of them they've told us of is no part of it.)
  const seen = (s: Stamp) => s.show ?? (noAds(s, slot) && s.at < slot ? s.at : null);
  const [theirs, mine] = [seen(t), seen(v)];
  if (theirs !== null && mine !== null && (t.show ?? v.show) != null) return Math.max(0, v.at + theirs - mine);
  const aired = (s: Stamp) => s.aired ?? (noAds(s, slot) && s.at < slot ? Math.round((s.at * slot) / s.copy) : s.at);
  if (v.aired != null) return Math.max(0, v.at + aired(t) - v.aired);
  if (!noAds(v, slot)) return aired(t);
  return noAds(t, slot) || t.at >= slot ? t.at : Math.round((aired(t) * v.copy) / slot);
}

/** Where to start your own copy to join somebody: never further than they've got. With nothing known of yours, the least it could be. */
export function joinAt(t: Stamp, v: Where): number {
  if (t.copy == null && t.aired == null) return t.at;
  const { slot } = v;
  const aired = t.aired ?? (noAds(t, slot) && t.at < slot ? Math.max(t.at, Math.floor((t.at * slot) / t.copy) - waitMs(slot)) : t.at);
  if (v.copy == null && v.aired == null) return Math.min(t.at, aired);
  if (!noAds(v, slot)) return aired;
  if (noAds(t, slot)) return Math.max(0, t.at - longerBy(t.copy, v.copy));
  const copy = shortest(v.copy, slot);
  return Math.max(0, aired - (slot - copy), Math.floor(((aired - waitMs(slot)) * copy) / slot));
}

/** Where you were when the same thing happened in front of somebody whose clock is sure: on the airing itself, or on a copy with no ads in it and nothing unsaid of it. The first of them to say so, since everybody's a little slow
 *  to, and never further on than it can have been. Null: nobody has. */
export function sureAt(said: Stamp[], v: Where): number | null {
  const sure = said.filter((t) => !t.late && (t.aired != null || noAds(t, v.slot)));
  return sure.length ? Math.min(...sure.map((t) => joinAt(t, v))) : null;
}

/** placeFor for a reader, over a row's own columns. Every number in it is ours (whole, in ms): nothing typed goes in. */
export function placeSql(v: Where, row: { at: string; copy: string; aired: string; late: string; show: string }): string {
  const n = (x: number) => String(Math.floor(x));
  const slot = n(v.slot);
  const on = (x: string) => `GREATEST(${x}, LEAST(${slot}, ${x} + COALESCE(${row.late}, 0)))`;
  const c = { at: on(row.at), copy: row.copy, show: row.show, aired: `(CASE WHEN ${row.aired} IS NULL THEN NULL ELSE ${on(row.aired)} END)` };
  return `(${placedSql(v, c, n, slot)} + ${n(holdNow(v))})`;
}
function placedSql(v: Where, c: { at: string; copy: string; aired: string; show: string }, n: (x: number) => string, slot: string): string {
  const hold = n(waitMs(v.slot));
  const guess = n(guessCopyMs(v.slot));
  const copy = `CASE WHEN ${c.copy} = ${guess} THEN ${n(shortest(guessCopyMs(v.slot), v.slot))} ELSE ${c.copy} END`;
  const latest = `CASE WHEN ${c.aired} IS NOT NULL THEN ${c.aired} WHEN ${c.copy} >= ${slot} OR ${c.at} >= ${slot} THEN ${c.at}
    ELSE LEAST(${c.at} + ${slot} - (${copy}), floor(${c.at}::float8 * ${slot} / (${copy}))::int + ${hold}, ${slot}) END`;
  const unknown = `WHEN ${c.copy} IS NULL AND ${c.aired} IS NULL THEN ${c.at}`;
  if (v.aired != null) return `(CASE ${unknown} ELSE GREATEST(0, ${n(v.at)} + (${latest}) - (${n(v.aired)})) END)`;
  if (!noAds(v, v.slot)) return `(CASE ${unknown} ELSE ${latest} END)`;
  const mine = n(v.copy);
  return `(CASE ${unknown} WHEN ${c.aired} IS NULL AND ${c.copy} < ${slot} THEN ${c.at} + CASE WHEN ${c.at} >= ${slot} OR ${mine} - ${c.copy} <= ${SAME_MS} THEN 0 ELSE ${mine} - ${c.copy} END
    ELSE LEAST(${latest}, floor(((${latest}) + ${hold})::float8 * ${mine} / ${slot})::int, ${v.by ? `GREATEST(${n(v.by.at)}, (${latest}) + ${MORE} - ${n(v.by.ads)}), ` : ""}${c.show} + ${n(longerBy(v.copy, guessCopyMs(v.slot)))}) END)`;
}
