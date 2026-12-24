import { zonedToUtc } from "@/lib/game/air-schedule.js";
import type { LeagueNow } from "./league-now";

// The spoiler shield's hold window (BACKLOG 427; docs/design-round/spoiler-shield-journey.md, "What's held"; the user, 2026-12-07):
// which of a league's games are held until you show them. Everything that began before the window counts as seen by its age.
//   A league cut by weeks (football): its current week ("hide the current week you are on, Week X").
//   A league cut by days (MLB, the NBA, the NHL, soccer): the latest day's games, until the first game of the next day begins
//   ("within the past day, before the first game of the following day airs").
//   Anything else (a tour's events: golf, F1): the last three days.
// From the league's own cut (league-now.ts), never a list of sports. Pure: the server (src/lib/server/sports/held.ts) and the tests
// (tests/sports-hold.test.js) share it.

const ZONE = "America/New_York";
const DAY = 86_400_000;

// Kept: a read of a season's games asks each one's day, and making a formatter for each took longer than reading them.
const inEast = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
/** A day's date in the East, `n` days from `now`'s. */
export function eastDay(now: number, n = 0): string {
  const today = inEast.format(new Date(now));
  return n ? new Date(Date.parse(`${today}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10) : today;
}

/** Midnight in the East at the start of a day ("2026-12-06"), as an instant: across a clock change too (zonedToUtc). */
export const eastMidnight = (day: string): number => zonedToUtc(day, "00:00", ZONE).getTime();

/**
 * When the hold window starts (ms): a game that began before it counts as seen. `firstStarts`: each recent East day's first game's
 * start (ISO), as the league's scoreboard has it, for a league cut by days (today, yesterday and the day before are enough).
 */
export function holdFrom(lnow: Pick<LeagueNow, "weeks" | "days" | "from"> | null, firstStarts: Record<string, string | null | undefined>, now: number): number {
  if (lnow?.weeks.length) {
    // This week; between weeks (none current: the off-season, a gap before the playoffs), the last six days.
    return lnow.from ? eastMidnight(lnow.from) : eastMidnight(eastDay(now, -6));
  }
  if (lnow?.days.length) {
    // The latest day whose first game has begun: until the next day's first game begins, it's still the day held.
    for (let n = 0; n >= -2; n--) {
      const at = firstStarts[eastDay(now, n)];
      if (at && Date.parse(at) <= now) return Date.parse(at);
    }
    // No game in three days (a break): nothing begun recently, so nothing held but what begins from here on.
    return eastMidnight(eastDay(now, -2));
  }
  return eastMidnight(eastDay(now, -3));
}

/** The days (the East's) whose games can be in the window now: what a screen reads to know which are held, always back to where the window starts. Never from
 *  today on: on the Sunday Thursday's game is still held, and past midnight last night's. */
export function windowDays(lnow: Pick<LeagueNow, "weeks" | "days" | "from" | "to">, now: number): { from: string; to: string } {
  const today = eastDay(now);
  if (lnow.weeks.length) return lnow.from ? { from: lnow.from, to: lnow.to ?? today } : { from: eastDay(now, -6), to: today };
  return { from: eastDay(now, lnow.days.length ? -2 : -3), to: today };
}

/** Whether a game is outside the window (began before it), so seen by its age. A game with no start is never aged. */
export const agedOut = (at: string | null | undefined, from: number | null | undefined): boolean => !!at && from != null && Date.parse(at) < from;

/**
 * How far showing a game moves a season's mark (lane 6 part 43, the main session's find: showing one game moved it to that game's
 * week whatever came before, so a game still held earlier in the window, a doubleheader's first or Thursday's when Sunday's is shown,
 * came into every standing). From `mark` toward `target` (the shown game's week), week by week, stopping before the first week with a
 * game held: begun by `now`, not shown, and not seen by its age (its league's window, `windows`: none read, held, the safe side).
 * Never back.
 */
export function shownMark(mark: number, target: number, games: { episode: number; league: string; at: string | null; shown: boolean }[], windows: Record<string, string | undefined>, now: number): number {
  let to = mark;
  for (let e = mark + 1; e <= target; e++) {
    const held = games.some((g) => g.episode === e && !g.shown && !!g.at && Date.parse(g.at) <= now && !agedOut(g.at, windows[g.league] ? Date.parse(windows[g.league]!) : null));
    if (held) break;
    to = e;
  }
  return to;
}
