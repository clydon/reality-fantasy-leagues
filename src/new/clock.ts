// Calm clocks (docs/PLAN-new-design.md step 0c, the critique of 2026-10-23): anything more than a day away reads in
// days ("Wed 8:05 PM · in 5 days"); seconds tick only inside the last day. Pure, so tests/new-nav.test.js can
// check it; times are shown in the viewer's own time zone.

import { dayOnly, dayPoint } from "@/lib/game/day-only";

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Whole calendar days from now to t: 0 today, 1 tomorrow. (Nobody having said its hour, by the day it is, wherever it's read: lib/game/day-only.js.) */
export function dayDiff(t: number, now = Date.now()): number {
  return Math.round((startOfDay(dayPoint(t)) - startOfDay(now)) / DAY);
}

/** Whether the season on screen is a sport's (useShow says so, as games.ts markGames does its games' colours): its times keep their
 *  minutes ("Sun 1:00 PM"), beside a slate's 4:25s. */
let sportHours = false;
export function clockFor(sport: boolean) {
  sportHours = sport;
}
/** A whole hour as people say it ("8 PM", never "8:00 PM"): Tonight's answer's words, on every lock and airing (PLAN-tonight-a2 part 4). */
const spoken = (time: string) => (sportHours ? time : time.replace(/:00(?=\s?[AP]M)/, ""));

/** An hour in a sentence: "8 PM", "8:05 PM". */
export const hourOf = (t: number) => spoken(timeOf(t));

/** Midnight on the dot, which people say of the night it ends: "midnight tonight", "Saturday, midnight", never "12 AM Sunday" (the user, 2026-12-25). A
 *  sport's pages keep the clock's own words. */
const midnight = (t: number) => {
  const d = new Date(t);
  return !sportHours && d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0;
};

/** "Wed 8:05 PM", "Wed 8 PM"; "Sat midnight"; "Wed", where nobody has said the hour (lib/game/day-only.ts). */
export function airTime(t: number): string {
  if (dayOnly(t)) return dayOf(t);
  if (midnight(t)) return `${dayOf(t - 1)} midnight`;
  return spoken(new Date(t).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" }).replace(",", ""));
}

/**
 * "Wed 8:05 PM" within the coming week; past it, the date too ("Wed Dec 16, 8:05 PM"): a lock weeks away (finale
 * predictions close when the finale starts) read as the coming Wednesday otherwise. On a show, today's is "8 PM tonight": under "Ep 4
 * tonight", "by Wed 8 PM" read as another day (the check).
 */
export function lockTime(t: number, now = Date.now()): string {
  if (dayOnly(t)) return comingTime(t, now);
  if (midnight(t)) {
    const night = t - 1;
    const off = dayDiff(night, now);
    return off === 0 ? "midnight tonight" : `${off < 7 ? dayOf(night, true) : new Date(night).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}, midnight`;
  }
  if (!sportHours && dayDiff(t, now) === 0) return `${hourOf(t)} ${new Date(t).getHours() >= 17 ? "tonight" : "today"}`;
  if (dayDiff(t, now) < 7) return airTime(t);
  const d = new Date(t);
  return `${d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}, ${spoken(timeOf(t))}`;
}

/** When a live game closes for the next episode (the server's locksAt, else as it starts). */
export const lockOf = (up: { airAt: string | null; locksAt?: string } | null | undefined): number | null => (up?.airAt ? Date.parse(up.locksAt ?? up.airAt) : null);

/** What a move that's shut was shut by: "Locked at airtime", "Locked at midnight". */
export const shutBy = (iso: string | null | undefined): string => (iso && midnight(Date.parse(iso)) ? "midnight" : "airtime");

/** When something still to come is on: "Thu 9 PM" within the coming week, today's too; past it the day itself ("Thu, Jan 14, 9 PM"): a season that
 *  starts in January said "THU 9 PM" on Home in December. */
export function comingTime(t: number, now = Date.now()): string {
  const day = () => new Date(dayPoint(t)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  if (dayOnly(t)) return dayDiff(t, now) === 0 ? "today" : dayDiff(t, now) < 7 ? airTime(t) : day();
  if (dayDiff(t, now) < 7) return airTime(t);
  return `${day()}, ${hourOf(t)}`;
}

/** When an episode aired: "Wed 8:05 PM" within the last week; before that the day itself ("Jul 30"; "Dec 16, 2025" in another
 *  year), since a weekday alone reads as this week's (the user, 2026-11-01: every episode of a finished season said "Aired Wed"). */
export function airedAt(t: number, now = Date.now()): string {
  if (Math.abs(dayDiff(t, now)) < 7) return airTime(t);
  const d = new Date(dayPoint(t));
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() !== new Date(now).getFullYear() ? { year: "numeric" as const } : {}) });
}

/** "8:05 PM". */
export function timeOf(t: number): string {
  return new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** "Wed", "Wednesday". */
export function dayOf(t: number, long = false): string {
  return new Date(dayPoint(t)).toLocaleDateString("en-US", { weekday: long ? "long" : "short" });
}

/** Whether a clock for t should tick by the second (inside the last day) rather than read in days. */
export function ticks(t: number, now = Date.now()): boolean {
  return !dayOnly(t) && t - now <= DAY;
}

/**
 * How far away t is, calmly: "in 5 days", "tomorrow", "today" when it's more than a day out; inside the last day
 * a countdown ("5:12:33", "12:33"); "now" once it's passed.
 */
export function calm(t: number, now = Date.now()): string {
  if (!ticks(t, now)) {
    const d = dayDiff(midnight(t) ? t - 1 : t, now);
    return d > 1 ? `in ${d} days` : d === 1 ? "tomorrow" : "today";
  }
  const s = Math.max(0, Math.floor((t - now) / 1000));
  if (s === 0) return "now";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Aired within the last few hours: "just aired" is still true. */
export function justAired(airAt: string | null | undefined, now = Date.now()): boolean {
  const t = airAt ? Date.parse(airAt) : NaN;
  return Number.isFinite(t) && !dayOnly(t) && now - t < 6 * 60 * 60 * 1000;
}

/** "Wed 8:05 PM · in 5 days". */
export function calmWhen(t: number, now = Date.now()): string {
  return `${airTime(t)} · ${calm(t, now)}`;
}
