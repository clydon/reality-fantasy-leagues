// Channels' words for when (docs/design-round/hub-channels.md), said as people say them. Pure, in the viewer's own time zone.
import { airTime, dayDiff, dayOf, hourOf } from "@/new/clock";
import type { Move } from "@/new/data";

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
/** An hour and a half before it's on, a show is about to be, and a lock is said in minutes. */
export const SOON = 90 * MIN;

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const long = (t: number) => dayOf(t, true);
const dated = (t: number, now: number) => new Date(t).toLocaleDateString("en-US", { month: "long", day: "numeric", ...(new Date(t).getFullYear() !== new Date(now).getFullYear() && t < now ? { year: "numeric" as const } : {}) });
const evening = (t: number) => new Date(t).getHours() >= 17;

export const names = (ps: { name: string }[]) =>
  ps.length <= 2 ? ps.map((p) => p.name).join(" and ") : ps.length === 3 ? `${ps[0].name}, ${ps[1].name} and ${ps[2].name}` : `${ps[0].name}, ${ps[1].name} and ${ps.length - 2} more`;

/** When something will be, in a sentence: "in 40 minutes", "tonight at 8 PM", "tomorrow at 8 PM", "Thursday at 8 PM", "January 14". */
export function when(t: number, now: number): string {
  const min = Math.round((t - now) / MIN);
  // By fives until it's close: a clock that says 39 is one you watch.
  if (min <= 90 && min > 0) return min >= 58 ? "in an hour" : min === 1 ? "in a minute" : `in ${min > 10 ? Math.round(min / 5) * 5 : min} minutes`;
  const d = dayDiff(t, now);
  if (d === 0) return `${evening(t) ? "tonight" : "today"} at ${hourOf(t)}`;
  if (d === 1) return `tomorrow at ${hourOf(t)}`;
  return d > 0 && d < 7 ? `${long(t)} at ${hourOf(t)}` : dated(t, now);
}

const COUNT = ["", "a", "two", "three", "four", "five", "six", "seven", "eight"];
/** When a season starts, how far off and then the day: "Starts in three weeks", "Thursday, January 14 at 9 PM". Inside a week the day's
 *  name says it; past eight weeks nobody counts. */
export function startsIn(t: number, now: number): [string, string | null] {
  const d = dayDiff(t, now);
  if (d < 7) return [`Starts ${when(t, now)}`, null];
  const w = Math.round(d / 7);
  if (w > 8) return [`Starts ${dated(t, now)}`, null];
  return [`Starts in ${COUNT[w]} week${w > 1 ? "s" : ""}`, `${new Date(t).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} at ${hourOf(t)}`];
}

/** Within this long, it's just happened: nobody needs the minutes. */
export const JUST = 30 * MIN;
/** How lately something was: "just now", "20 minutes ago", "last night", "Sunday". */
export function agoOf(t: number, now: number): string {
  const min = Math.round((now - t) / MIN);
  if (min < 60) return min < 5 ? "just now" : `${Math.round(min / 5) * 5} minutes ago`;
  const d = dayDiff(t, now);
  if (d === 0) return min < 100 ? "an hour ago" : `${Math.round(min / 60)} hours ago`;
  if (d === -1) return evening(t) ? "last night" : "yesterday";
  return d > -7 ? long(t) : dated(t, now);
}

/** When the one you haven't seen came out; the bar under it says which. */
export function outSince(t: number | null, now: number): string {
  if (t == null) return "A new one’s out";
  const d = dayDiff(t, now);
  return `Out since ${d === 0 ? (evening(t) ? "tonight" : "today") : d === -1 ? (evening(t) ? "last night" : "yesterday") : d > -7 ? long(t) : dated(t, now)}`;
}

/** Words to fit `n` letters, cut after a whole one ("He was right the…"). */
export function cutAt(text: string, n: number): string {
  const s = text.replace(/\s+/g, " ").trim();
  if (s.length <= n) return s;
  const at = s.lastIndexOf(" ", n - 1);
  return `${s.slice(0, at > n * 0.5 ? at : n - 1).replace(/[\s,.;:!?'"“”‘’(-]+$/, "")}…`;
}

/** Someone's waiting on these now (next-show.ts movesByDue puts them first too). */
export const NOW_KINDS = new Set(["draftStart", "draftTurn", "blindDraft"]);

/** By when a move is due: "locks in 40 minutes", "by 8 PM tonight", "by Wednesday, 8 PM"; at your own pace, before you watch. */
export function byWords(m: Pick<Move, "kind" | "deadline" | "late">, now: number): string {
  if (m.late) return "before you watch it";
  if (!m.deadline) return NOW_KINDS.has(m.kind) ? "now" : "before you watch";
  const t = Date.parse(m.deadline);
  if (t - now <= SOON) return t <= now ? "now" : `locks ${when(t, now)}`;
  const d = dayDiff(t, now);
  if (d <= 1) return `by ${hourOf(t)} ${d === 1 ? "tomorrow" : evening(t) ? "tonight" : "today"}`;
  return d < 7 ? `by ${long(t)}, ${hourOf(t)}` : `by ${dated(t, now)}`;
}

/** The shortest a time is said: "Wed 8 PM", "Jan 14". */
export const shortDay = (t: number, now: number) => (dayDiff(t, now) < 7 ? airTime(t) : new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" }));

/** When you finished one: "this week", "in September", "in September 2025". */
export const finishedWords = (t: number, now: number) =>
  now - t < 6 * DAY ? "this week" : `in ${new Date(t).toLocaleDateString("en-US", { month: "long", ...(now - t > 300 * DAY ? { year: "numeric" as const } : {}) })}`;
