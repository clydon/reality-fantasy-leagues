// Where somebody's television is, from what they've told us of it (docs/design-round/watch-along-one-spec.md, "The clock"). All that has to be known is what the number on its bar counts, and whether anything stops it:
// "Any ads in it?", and how long it says the episode is. Ours is a guess at theirs. Late is safe and early is a spoiler, so whatever isn't known is taken as the later of what it could be: for whoever's reading as little as they
// can have seen, for whoever's just said something as much. In ms throughout. Pure: tests/tv-clock.test.js, and scripts/dev-test/tv-clock-nights.js has ten thousand evenings of it.

import { airedWithAds, broadcastAt, copyTooShort, guessCopyMs, holdMs, type AdsBy } from "./watch-along";

/** `stream`: none in it, or none they see. `ads`: some they have to sit through. `rec`: some they can skip. `live`: the airing itself. */
export type Copy = "live" | "stream" | "ads" | "rec";
/** "Any ads in it?" */
export const COPY_WORDS: Record<Copy, string> = { live: "I’m watching live", stream: "None", ads: "I have to watch them", rec: "I can skip them" };
const [SEC, MIN] = [1000, 60_000];

/** An episode: how long it runs without its ads, and how long it was on for with them. `sure`: that it had any is known of its channel. */
export interface Length {
  length: number;
  aired: number;
  sure: boolean;
  /** What a break of its is taken for, where nobody's shown us them. */
  rest: number;
}
/** A channel's usual break, where that's been timed. */
const USUAL: [RegExp, number][] = [[/^cbs$/i, 218 * SEC]];
/** Of a channel nobody knows, the show's taken to be all there is, till somebody says there are ads in it. */
/** `showMs`: how long it is without them, where its listing says so (airing-length.ts): then it's that, and not our guess. */
export function lengthFor(slotMs: number, network: string | null | undefined, showMs: number | null = null): Length {
  const ads = airedWithAds(network);
  // (A sixth less than its usual one: what's left over is late.)
  const usual = USUAL.find(([is]) => is.test((network ?? "").trim()))?.[1];
  return { length: ads ? (showMs !== null && showMs < slotMs ? showMs : guessCopyMs(slotMs)) : slotMs, aired: slotMs, sure: ads !== null, rest: usual ? Math.round(usual / 12_000) * 10_000 : 2 * MIN };
}

/** Of an hour on television, the ads: 17 minutes, almost without change, in 582 episodes. */
export const ADS_OF = 17 / 60;
/** A second of ours where the ads can't be skipped and the number stops for them: a little less than one, so they're spread through the evening and nobody's asked for any. Eleven minutes of them an hour, more than any service was
 *  measured at. */
export const SLOW = 60 / 71;
/** They can come all at once, before a word of it, and a long break soon after. */
const FIRST_ADS = 105 * SEC;

export interface Reading {
  copy: Copy;
  /** Of the ads it was on with, the share their number counts: 1, all of them; 0, none. */
  ads: number;
  /** A second of ours. */
  pace: number;
  /** Skipped ads is there for them. */
  skips: boolean;
  /** How much later than usual what other people say comes: what their length leaves unsure. */
  hold: number;
  /** The number on their television when it's over. */
  end: number;
  /** It could be a box that counts the ads it plays, and nobody's said. */
  box: boolean;
  /** What a break's worth on it. */
  rest: number;
  /** What they've typed doesn't go with what they answered: there are ads in that long, or there are none. */
  odd: "ads" | "none" | null;
}
/** A length this far from what we'd expect is somebody's rounding, or a minute of something at the end. */
const ABOUT = 3 * MIN;
/** How long we'd guess theirs says it is. */
export const guessOf = (copy: Copy, e: Length): number => (copy === "rec" || copy === "live" ? e.aired : e.length);
/** `typed`: how long they say it is; null, our guess. `counts`: theirs has given itself away, as one that plays every ad and counts them in the time it shows. */
export function reading(copy: Copy, typed: number | null, e: Length, counts = false): Reading {
  const plain = { copy, ads: 1, pace: 1, skips: false, hold: 0, end: e.aired, box: false, rest: e.rest, odd: null };
  if (copy === "live") return plain;
  if (copy === "ads" && counts && typed === null) return { ...plain, hold: FIRST_ADS };
  // (A channel nobody knows, and they've said it has ads: then there's a show without them, as long as most are.)
  const show = copy === "rec" && !e.sure ? guessCopyMs(e.aired) : e.length;
  const long = typed ?? guessOf(copy, e);
  const over = long - show;
  if (over <= ABOUT) {
    const pace = copy === "stream" ? 1 : SLOW;
    return { ...plain, ads: 0, pace, hold: pace < 1 ? FIRST_ADS : 0, end: long, box: copy === "ads" && typed === null && (e.length < e.aired || !e.sure), odd: copy === "rec" ? "none" : null };
  }
  // Longer than the episode, so its number has ads in it. Over what it was on for: a recording's spare minutes, which could all be at the front. Under it: fewer than it was on with, and nobody's shown us which. And with no way past
  // them, it could still be one that stops for them.
  const hold = Math.max(copy === "rec" ? 0 : FIRST_ADS, long > e.aired ? Math.min(5 * MIN, long - e.aired) : Math.min(ABOUT, e.aired - long));
  const ads = e.aired > show ? Math.min(1, over / (e.aired - show)) : 1;
  return { ...plain, ads, skips: copy === "rec", hold, end: long, rest: Math.max(40 * SEC, Math.round((e.rest * ads) / 10_000) * 10_000), odd: copy === "stream" ? "ads" : null };
}
/** What everything that goes by the airing is told of their copy (two-copies.ts): how long it is, where that's known. */
export const copyMsOf = (r: Reading, e: Length, typed: number | null): number | null => (r.copy === "live" ? null : r.ads >= 1 ? e.aired : !e.sure && typed === null ? null : Math.min(e.aired, r.end));

/** What's known of where they are, beside the number itself. */
export interface Spot {
  /** The last one they told us. */
  told: number;
  /** What it said after each Skipped ads since. */
  taps: number[];
  /** How far Too soon? has put it back since, and how many of those there have been in this episode. */
  back: number;
  soon: number;
  /** How far ours has been slowed down for ads, over as long as the numbers they've put in have said there weren't any: kept back from what other people say till it's known which theirs is. And how long those numbers
   *  did stand still in it. */
  slowed: number;
  still: number;
  /** How many of the airing's ads are behind them, as Too late? has said, where theirs has none. */
  by?: AdsBy;
}
export const spotAt = (told: number): Spot => ({ told, taps: [], back: 0, soon: 0, slowed: 0, still: 0 });

/** How much later than their number says anybody else's things come. */
export const holdOf = (r: Reading, s: Spot): number => r.hold + (r.pace < 1 ? Math.round(s.slowed * 1.5) : 0) + Math.min(4, r.skips ? s.taps.length : 0) * A_TAP;
/** A break's only about as long as we'd say: what each Skipped ads leaves unsure. */
const A_TAP = 20 * SEC;
/** And how much further on than their number says they could be: the ads we've counted that weren't there, or the breaks they've skipped and not said so. What they say is kept as late as that for everybody else. */
export function furtherBy(r: Reading, s: Spot, n: number): number {
  const since = ranOn(s, n);
  if (r.pace < 1) return s.back + Math.round(since * (1 / r.pace - 1));
  if (!r.skips) return s.back;
  // (So much of the show has had so many ads in it, as a rule. A break can have come straight away, and by the middle of an evening they can be some minutes ahead of the rule. Put in by hand, it can be a long one as they let go.)
  const show = ranFor(r, s, n);
  return s.back + Math.max(0, Math.round((show * (ADS_OF / (1 - ADS_OF)) + (s.told ? 5 : 4) * MIN + Math.min(3 * MIN, show / 10)) * r.ads) - s.taps.length * r.rest);
}
const ranOn = (s: Spot, n: number) => Math.max(0, n + s.back - s.told);
/** What Skipped ads puts it on by: the break, less the half minute it takes to get past one, which our clock ran through. */
const jumpOf = (r: Reading) => Math.max(10 * SEC, r.rest - 30 * SEC);
/** How long ours has run since they last told us, what Skipped ads put on it aside. */
const ranFor = (r: Reading, s: Spot, n: number) => Math.max(0, ranOn(s, n) - s.taps.length * jumpOf(r));
/** The most of the show itself somebody who skips the ads can have seen: where they were, and as long as ours has run since. Nobody gets through it faster than it plays, whatever they've skipped and whether they've said so or
 *  not, so this is known to half a minute a break when which breaks they've been through isn't. Where they told us of is a number with the ads in it: as far into the show as that can be, since the first part's the longest. Null: it
 *  isn't a copy they skip on. */
export function shownBy(r: Reading, s: Spot, n: number, e: Length): number | null {
  if (!r.skips || n >= r.end) return null;
  const from = r.ads >= 1 && e.length < e.aired ? Math.min(s.told, Math.round(s.told * (1 - ADS_OF)) + holdMs(e.aired) + MIN) : s.told;
  return from + ranFor(r, s, n);
}

/* ---- Skipped ads ---- */
/** They've been past a break our clock sat through: on by its length. Never past the night's whole total; and again within four minutes only if that many ads could have gone by, since somebody
 *  who isn't sure the first one took taps twice. Null: it's where it is already. */
export function skipAds(r: Reading, s: Spot, n: number): { n: number; spot: Spot } | null {
  const share = ADS_OF * r.ads, ads = (s.taps.length + 1) * r.rest, again = s.taps.length > 0 && n - s.taps.at(-1)! < 4 * MIN;
  if (ads > r.end * share + MIN || (again && ads > n * share + MIN)) return null;
  const to = Math.min(r.end, n + jumpOf(r));
  return { n: to, spot: { ...s, taps: [...s.taps, to] } };
}

/* ---- What they scored ---- */
/** Somebody whose clock is sure had the same thing at `x` by this one's: so that's where their television is. Only ever on, since scoring late is ordinary; and never further than the breaks they could have been through and
 *  not said, so that a hunch scored half an hour early moves nothing and can't be used to find out. Null: it stays where it is. */
export function scoredAt(r: Reading, s: Spot, n: number, x: number): { n: number; spot: Spot } | null {
  const most = r.skips ? furtherBy(r, s, n) : r.pace < 1 ? Math.min(4 * MIN, furtherBy(r, s, n)) : 0;
  if (x - n < SOON || x - n > most) return null;
  const to = Math.min(r.end, x);
  return to > n ? { n: to, spot: { ...spotAt(to), soon: s.soon } } : null;
}

/* ---- A box that plays every ad, and counts them in the time it shows ---- */
/** It gives itself away: the numbers they put in are where a clock that never stopped would be, and not where ours is; or this is too soon for them, twice in one episode. Standing still for this long between them, it stops. */
const STOOD = 15 * SEC;
/** Ours has been slowed by that much without theirs ever standing still: about 24 minutes, so it's been through a break or two. */
const ENOUGH = 220 * SEC;
/** Before the first break nothing's known by it. */
const TOO_EARLY = 9 * MIN;
/** They've put their number in. `counts`: theirs has the ads in its time, and from now on it's read as one. */
export function putAt(r: Reading, s: Spot, n: number, x: number): { spot: Spot; counts: boolean } {
  // (Further on than we'd thought, and so many fewer ads are behind them, or it would be early by as much.)
  const ads = s.by ? s.by.ads - Math.max(0, x - n) : 0;
  const spot = { ...spotAt(x), soon: s.soon, ...(s.by && ads > 0 && { by: { at: s.by.at, ads } }) };
  if (!r.box) return { spot, counts: false };
  // (By a clock that never stopped, and how far ours has fallen behind it.)
  const ran = ranOn(s, n), box = s.told + ran / r.pace;
  const slowed = s.slowed + ran / r.pace - ran, still = s.still + box - x;
  // (Or wound on or back: it says nothing of how theirs runs.)
  if (Math.abs(still) > STOOD) return { spot, counts: false };
  return slowed >= ENOUGH ? { spot, counts: true } : { spot: { ...spot, slowed, still }, counts: false };
}
/** Something beat their television: back half a minute. Twice, on a clock we've been slowing down, and theirs was never slow: it's where that one would be (`counts`), to be read as one with the ads in it. */
export const SOON = 30 * SEC;
export function tooSoon(r: Reading, s: Spot, n: number): { n: number; spot: Spot; counts: boolean } {
  const by = Math.min(SOON, n), spot = { ...s, back: s.back + by, soon: s.soon + 1 };
  if (!r.box || spot.soon < 2 || n < TOO_EARLY) return { n: n - by, spot, counts: false };
  const box = Math.round(s.told + ranOn(s, n) / r.pace);
  return { n: box, spot: { ...spotAt(box), soon: spot.soon }, counts: true };
}

/* ---- None in theirs, and what others say comes late for it ---- */
/** Everybody else's talk goes by the airing, and where its ads were is a guess, held back by minutes (watch-along.ts broadcastAt). Too late? gives some of that back: two minutes while there's plenty, so two or three taps are
 *  all it takes, and one as it gets near. Only where there's that much to give; and no further than two minutes past the ads spread evenly over it, as far as is likely. */
const [A_MINUTE, PAST] = [MIN, 2 * MIN];
/** How far behind that even spread it is now: about how late what the airing's watchers say comes (ms). Null: it isn't held. */
export function lateBy(s: Spot, n: number, slotMs: number, copyMs: number | null): number | null {
  const at = broadcastAt(n, slotMs, copyMs, s.by);
  return copyMs === null || copyMs >= slotMs || copyTooShort(copyMs, slotMs) ? null : Math.round((n * slotMs) / copyMs) - at;
}
/** Closer; null: that's as close as it goes. */
export function tooLate(s: Spot, n: number, slotMs: number, copyMs: number | null): Spot | null {
  const late = lateBy(s, n, slotMs, copyMs);
  if (late === null || late < (s.by ? A_MINUTE - PAST : A_MINUTE)) return null;
  const on = late >= 2.5 * A_MINUTE ? 2 * A_MINUTE : A_MINUTE;
  return { ...s, by: { at: n, ads: broadcastAt(n, slotMs, copyMs, s.by) + on - n } };
}
/** A minute of what they gave taken back again: what Too soon? does first, since it's the talk that was moved and not their television. Null: none of it's left. */
export function laterAgain(s: Spot, n: number, slotMs: number, copyMs: number | null): Spot | null {
  const is = broadcastAt(n, slotMs, copyMs, s.by), least = broadcastAt(n, slotMs, copyMs);
  if (!s.by || is <= least) return null;
  const less = { ...s, by: { at: n, ads: is - A_MINUTE - n } };
  return is - A_MINUTE > least ? less : { ...s, by: undefined };
}

/* ---- The answer, or the length, said again ---- */
/** What their number is then. Never further on. One that counts ads is what it is, and so is one we'd thought didn't; one that doesn't is where they were in the episode. */
export const carry = (n: number, from: Reading, to: Reading, e: Length): number => Math.min(to.end, to.ads || !from.ads ? n : Math.floor((n * Math.min(e.length, from.end)) / from.end));
/** A slip: under six tenths of how long it was on television, or three times it. */
export const slip = (ms: number, e: Length): "short" | "long" | null => (copyTooShort(ms, e.aired) ? "short" : ms > e.aired * 3 ? "long" : null);

/* ---- How long is it?, typed ---- */
/** What's in the two boxes, hours and minutes, after one of them's been typed in, and which is typed in next. Nobody has to know which way their player says it: an hour is never four, so 66 or 130 typed under hours goes over to the
 *  minutes by itself (`over`), and three digits that did are 1:30 or 130 min, whichever this episode could be (`likelier`). Typed in the minutes' own box they're minutes. One that's all there at once ("1:06:12", "1h 6m", "66 min")
 *  goes where it belongs; seconds are left out. */
export interface Boxes {
  h: string;
  m: string;
  over?: boolean;
}
export function typedIn(was: Boxes, box: "h" | "m", typed: string, e: Length): Boxes & { next: "h" | "m" } {
  const parts = typed.match(/\d+/g) ?? [], one = (parts[0] ?? "").slice(0, 5), mins = /^\D*\d+\s*m/i.test(typed);
  if (parts.length > 1 && !mins && (box === "h" || Number(one) < 4)) return { h: String(Number(one)), m: parts[1].slice(0, 2), next: "m" };
  // (A clock's digits with nothing between them: 10612, or 0106.)
  if (one.length > 4) return { h: one.slice(0, -4), m: one.slice(-4, -2), next: "m" };
  if (one.length > 2 && one[0] === "0" && box === "m") return { h: was.h, m: one.slice(0, 2), next: "m" };
  if (one.length > 2 && one[0] === "0") return { h: String(Number(one.slice(0, 2))), m: one.slice(2, 4), next: "m" };
  // (Read as a clock's already, and still typing: its seconds.)
  if (box === "m" && was.over && was.h) return { ...was, m: one.slice(0, 2), next: "m" };
  if (one.length === 3 && !mins && (box === "h" || was.over) && likelier(one, e)) return { h: one[0], m: one.slice(1), over: true, next: "m" };
  if (box === "m") return { h: was.h, m: one, over: was.over, next: "m" };
  if (mins || Number(one) > 3) return { h: "", m: one, over: !mins, next: "m" };
  return { h: one, m: was.m, next: one && /\D\s*$/.test(typed) ? "m" : "h" };
}
/** 130: an hour and a half, or 130 minutes? The one nearer to how long this episode is or to how long it was on for. Nothing's shorter than the episode itself, give or take its credits. */
function likelier(three: string, e: Length): boolean {
  const hour = Number(three[0]) * 60 * MIN + Number(three.slice(1)) * MIN, flat = Number(three) * MIN;
  const near = (ms: number) => (ms < e.length - ABOUT ? Infinity : Math.min(Math.abs(ms - e.length), Math.abs(ms - e.aired)));
  return Number(three.slice(1)) < 60 && near(hour) <= near(flat) && near(hour) < Infinity;
}
/** The two boxes, in ms; null with nothing in them. */
export const boxed = ({ h, m }: Boxes): number | null => (h || m ? Number(h) * 60 * MIN + Number(m) * MIN : null);

/* ---- In words ---- */
/** "1 hr 6 min". */
export const long = (ms: number): string => ((m) => [m >= 60 && `${Math.floor(m / 60)} hr`, (m % 60 > 0 || m < 60) && `${m % 60} min`].filter(Boolean).join(" "))(Math.round(ms / MIN));
/** How far a clock was moved, either way, said: to the nearest half minute, "30 sec", "3 min", "2½ min". */
export const span = (ms: number): string => {
  const half = Math.max(1, Math.round(ms / (30 * SEC)));
  return half === 1 ? "30 sec" : `${Math.floor(half / 2)}${half % 2 ? "½" : ""} min`;
};
/** The same, for how far past the mark a thumb is: "40 sec", "20 min", "1 hr 5 min". */
export const far = (ms: number): string => (ms < MIN ? `${Math.round(ms / SEC)} sec` : long(ms));
