// What's coming up, as the door of gameyourshow.com/play has it beside football (src/play/landing; the user, 2026-12-27: "the games below can also show upcoming shows. Let's prioritize
// competition shows and reality", and of the front page: "if we get the upcoming seasons even better"). Two things together: a new episode this week of what's worth it on Home (tv-picks.ts, so the
// two agree), and a season that starts within six weeks, once its date's been said. Best known first, and only then by date: competitions, then reality; nothing scripted, no news, nothing that's
// on every day. Pure; tests/on-next.test.js.
import { dailyStreaming, type WeekListing } from "./tv-listings";

export type NextKind = "competition" | "reality";
/** One of them, as the page is told of it. */
export interface NextShow {
  name: string;
  kind: NextKind;
  at: number;
  /** That day, at no time in particular. */
  any: boolean;
  /** A season's first. */
  starts: boolean;
  /** Its page here, where we have it. */
  season: string | null;
  /** Its picture: among the page's own, by the front page's name for it; else small, in the answer itself. */
  key: string | null;
  art: string | null;
}
/** A season with its first night known. */
export interface Starting {
  tvmazeId: number;
  name: string;
  kind: NextKind;
  at: number;
  any: boolean;
}
export interface Coming {
  tvmazeId: number;
  name: string;
  kind: NextKind;
  at: number;
  any: boolean;
  starts: boolean;
  n: number | null;
  art: string | null;
}
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const SOON = 42 * DAY;
/** At the most, and how many of them have a place for reality however many competitions there are. */
export const MOST = 6;
const REALITY = 2;

/** `known`: how well known a show is, by its place on the front page's own list (src/front2/shows.json), the best first; one that isn't on it comes after, by how much it's looked up. */
export function comingUp({ week, starting, known, now, most = MOST }: { week: WeekListing[]; starting: Starting[]; known: Map<number, number>; now: number; most?: number }): Coming[] {
  const daily = dailyStreaming(week);
  const on: Coming[] = week
    .map((l) => ({ ...l, at: Date.parse(l.airAt) }))
    .filter((l) => !l.pick?.thin && (l.pick?.kind === "competition" || l.pick?.kind === "reality") && !daily.has(l.tvmazeId))
    // (What's on now is still on; a drop's out all that day.)
    .filter((l) => l.at < now + WEEK && (l.binge ? l.at + 20 * HOUR : l.at + (l.runtimeMin ?? 60) * 60_000) > now)
    .map((l) => ({ tvmazeId: l.tvmazeId, name: l.name.replace(/\s*\([^)]*\)\s*$/, ""), kind: l.pick!.kind as NextKind, at: l.at, any: l.binge, starts: l.numbers.includes(1), n: l.season, art: l.art }));
  const soon: Coming[] = starting.filter((s) => s.at > now - 12 * HOUR && s.at < now + SOON).map((s) => ({ ...s, starts: true, n: null, art: null }));
  // A show once: the first of what it has, and where that day's in the listings too, the one with its hour.
  const first = new Map<number, Coming>();
  for (const x of [...on, ...soon].sort((a, b) => a.at - b.at)) {
    const had = first.get(x.tvmazeId);
    if (!had || (had.any && !x.any && x.at - had.at < 18 * HOUR)) first.set(x.tvmazeId, x);
  }
  const all = [...first.values()];
  const rank = new Map(week.map((l) => [l.tvmazeId, l.pick?.rank ?? 0]));
  const place = (x: Coming) => known.get(x.tvmazeId) ?? 10_000 - (rank.get(x.tvmazeId) ?? 0);
  const [comp, real] = (["competition", "reality"] as const).map((k) => all.filter((x) => x.kind === k).sort((a, b) => place(a) - place(b) || a.at - b.at));
  const some = real.slice(0, Math.max(REALITY, most - comp.length));
  return [...comp.slice(0, most - some.length), ...some];
}

/** When it's on, by this phone's clock: "Tonight, 8 PM", "Tomorrow, 9 PM", "Wed, 8 PM"; "Wed" for one with no hour of its own; "Starts Jan 8", "Starts Wed, 8 PM". */
export function whenOn({ at, any, starts = false }: { at: number; any: boolean; starts?: boolean }, now: number): string {
  const day = (t: number) => new Date(t).setHours(12, 0, 0, 0);
  const days = Math.round((day(at) - day(now)) / DAY);
  if (days > 6) return `${starts ? "Starts " : ""}${new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  if (!any && at <= now) return "On now";
  const hour = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(at).replace(":00", "");
  const name = days <= 0 ? (any || new Date(at).getHours() < 17 ? "Today" : "Tonight") : days === 1 ? "Tomorrow" : new Date(at).toLocaleDateString("en-US", { weekday: "short" });
  const said = any ? name : `${name}, ${hour}`;
  return starts ? `Starts ${said.replace(/^To/, "to")}` : said;
}
