import { begun, isOver } from "./hide";

// A league's Schedule (src/new/screens/league-scores.tsx): which day it opens on, what that day's called, the order a day's games are in, and what a final
// says. Pure: the page, the game card and the tests (tests/sports-schedule-day.test.js) share it.

const ZONE = "America/New_York";
const eastDay = (now: number) => new Date(now).toLocaleDateString("en-CA", { timeZone: ZONE });
/** Past midnight a night's games are still that night's, until four in the morning in the East (the last of them begin at 10:30 PM there). */
const NIGHT = 4 * 3_600_000;

/**
 * Where a league that plays by days is now: today where it plays today; last night's, while that night could still be going (it opened on Christmas's games
 * at half past midnight, with three of the night's on); else the next day it plays. `word`: what that day's called, null where only its date will do (a
 * Saturday said "Today" on a Wednesday nobody played).
 */
export function dayNow(days: string[], now: number): { day: string | null; word: "Today" | "Tonight" | null } {
  const night = eastDay(now - NIGHT);
  const day = days.includes(night) ? night : (days.find((d) => d > night) ?? days.at(-1) ?? null);
  return { day, word: day === eastDay(now) ? "Today" : day === night ? "Tonight" : null };
}

/** What of a game its place in a day needs. */
export interface DayGame {
  at: string | null;
  state: "pre" | "in" | "post";
  final: boolean;
}

/**
 * A day's games in the order you'd ask about them: what's on, what's to come by its time, then what's over, the latest first. One held from you goes by the
 * clock alone (hide.ts isOver), the latest to begin first, so where it sits tells you nothing and a night runs one way (7:30 to 10:30, then 7:00).
 * `first`: whatever leads (a game you play), before all of that.
 */
export function inDay<G extends DayGame>(games: G[], o: { now: number; held: (g: G) => boolean; first?: (g: G) => boolean }): G[] {
  const at = (g: G) => Date.parse(g.at ?? "") || 0;
  const rank = (g: G) => (!begun(g, o.now) ? 1 : isOver(g, o.held(g), o.now) ? 2 : 0);
  const covered = games.some((g) => begun(g, o.now) && o.held(g));
  const down = (r: number) => r === 2 || (r === 0 && covered);
  const lead = (g: G) => (o.first?.(g) ? 0 : 1);
  return [...games].sort((a, b) => lead(a) - lead(b) || rank(a) - rank(b) || (down(rank(a)) ? at(b) - at(a) : at(a) - at(b)));
}

/** What a final says: "Final", "Final · OT", a tie as one ("Tie"), read from each side's points by period where the listing has them (hockey's fifth is its
 *  shootout; baseball's past nine by its number). */
export function finalWords(g: { league: string; sides: { score?: string | null; winner?: boolean | null; by?: number[] }[] }): string {
  const [a, b] = g.sides;
  if (a?.score != null && a.score === b?.score && !g.sides.some((x) => x.winner)) return "Tie";
  const sport = g.league.split("/")[0];
  const n = Math.max(0, ...g.sides.map((x) => x.by?.length ?? 0));
  const extra =
    sport === "basketball" || sport === "football"
      ? n > 4 ? (n === 5 ? "OT" : `${n - 4}OT`) : null
      : sport === "hockey"
        ? n === 4 ? "OT" : n > 4 ? "SO" : null
        : sport === "baseball"
          ? n > 9 ? `${n} innings` : null
          : null;
  return extra ? `Final · ${extra}` : "Final";
}
