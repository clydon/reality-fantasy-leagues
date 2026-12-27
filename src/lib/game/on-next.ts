// The shows on next, as the door of gameyourshow.com/play has them beside football (src/play/landing; the user, 2026-12-27: "the games below can also show upcoming shows. Let's prioritize
// competition shows and reality"). Picked by what's worth it on Home (tv-picks.ts), so the two agree: a competition, or reality people follow, with a new episode this week; nothing scripted, no
// news, nothing that's on every day. Pure; tests/on-next.test.js.
import { dailyStreaming, type WeekListing } from "./tv-listings";

/** One of them, as the page is told of it. */
export interface NextShow {
  name: string;
  kind: "competition" | "reality";
  at: number;
  /** Out that day, at no time in particular. */
  any: boolean;
  network: string | null;
  /** Its page here, where we have it. */
  season: string | null;
  /** Its picture, small, in the answer itself. */
  art: string | null;
}
const HOUR = 3_600_000;
const WEEK = 7 * 24 * HOUR;
/** At the most, and how many of those may be reality where there are competitions enough. */
export const MOST = 6;
const REALITY = 2;

/** This week's, a show once, by its next one: competitions in the order they come on, then reality. */
export function onNext(listings: WeekListing[], now: number, most = MOST): (WeekListing & { at: number })[] {
  const daily = dailyStreaming(listings);
  const seen = new Set<number>();
  const all = listings
    .map((l) => ({ ...l, at: Date.parse(l.airAt) }))
    .filter((l) => !l.pick?.thin && (l.pick?.kind === "competition" || l.pick?.kind === "reality") && !daily.has(l.tvmazeId))
    // (What's on now is still on; a drop's out all that day.)
    .filter((l) => l.at < now + WEEK && (l.binge ? l.at + 20 * HOUR : l.at + (l.runtimeMin ?? 60) * 60_000) > now)
    .sort((a, b) => a.at - b.at || (b.pick?.rank ?? 0) - (a.pick?.rank ?? 0))
    .filter((l) => !seen.has(l.tvmazeId) && seen.add(l.tvmazeId));
  const [games, real] = (["competition", "reality"] as const).map((k) => all.filter((l) => l.pick!.kind === k));
  const some = real.slice(0, Math.max(REALITY, most - games.length));
  return [...games.slice(0, most - some.length), ...some];
}

/** When it's on, by this phone's clock: "Tonight, 8 PM", "Tomorrow, 9 PM", "Wed, 8 PM"; "Today" and "Wed" for one with no hour of its own. */
export function whenOn(at: number, any: boolean, now: number): string {
  const day = (t: number) => new Date(t).setHours(12, 0, 0, 0);
  const days = Math.round((day(at) - day(now)) / (24 * HOUR));
  const hour = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(at).replace(":00", "");
  const name = days <= 0 ? (any || new Date(at).getHours() < 17 ? "Today" : "Tonight") : days === 1 ? "Tomorrow" : new Date(at).toLocaleDateString("en-US", { weekday: "short" });
  return !any && at <= now ? "On now" : any ? name : `${name}, ${hour}`;
}
