// The days everybody knows (docs/design-round/league-games-spec.md, 7, "The big days"): Christmas and Thanksgiving, said by name on the leagues that play
// on them, so somebody who never looks at a sport knows what the day's games are. A plain word and nothing else: no picture, no countdown. Pure;
// tests/big-days.test.js.

import { eastDay } from "./hold";

/** The fourth Thursday of November. */
const thanksgiving = (year: number) => `${year}-11-${22 + ((11 - new Date(Date.UTC(year, 10, 1)).getUTCDay()) % 7)}`;
const DAYS: { name: string; leagues: string[]; on: (day: string) => boolean }[] = [
  { name: "Thanksgiving", leagues: ["football/nfl"], on: (day) => day === thanksgiving(Number(day.slice(0, 4))) },
  { name: "Christmas", leagues: ["football/nfl", "basketball/nba"], on: (day) => day.endsWith("-12-25") },
];
/** A day of this league's games by its name, where everybody knows it. `day`: the East's ("2026-12-25"). */
export const namedDay = (league: string, day: string): string | null => DAYS.find((d) => d.leagues.includes(league) && d.on(day))?.name ?? null;
/** Whether these words are one of those days', as a game on it is said to be on it (play-name.ts). */
export const isNamedDay = (words: string): boolean => DAYS.some((d) => d.name === words);

/**
 * Whether all somebody's picked of a week is one of its games, or only those of a day everybody knows: that was what they wanted, not a week begun on, so
 * nobody asks them for the rest of it. `all`: how many the week has; `picked`: when each one they've picked starts.
 */
export const fewPicked = (league: string | null, all: number, picked: (string | null)[]): boolean =>
  all >= 5 && picked.length > 0 && (picked.length === 1 || picked.every((at) => !!league && !!at && !!namedDay(league, eastDay(Date.parse(at)))));

export interface BigDay<G> {
  name: string;
  /** Its day in the East; and that day's games, in the order they start. */
  day: string;
  games: G[];
}
/**
 * The named day a league's Games tab says now, if there is one: from the day before, till four the next morning or till its last game's over, whichever's
 * later in the night. `games`: the league's own this week and next; `over`: whether one's done as far as the reader may know.
 */
export function bigDayOf<G extends { at: string | null; called?: string | null }>(league: string, games: G[], o: { now: number; over: (g: G) => boolean }): BigDay<G> | null {
  const on = games.filter((g) => g.at && g.called !== "postponed" && g.called !== "canceled").sort((a, b) => a.at!.localeCompare(b.at!));
  const [today, night, tomorrow] = [eastDay(o.now), eastDay(o.now - 4 * 3_600_000), eastDay(o.now, 1)];
  for (const day of new Set(on.map((g) => eastDay(Date.parse(g.at!))))) {
    const name = namedDay(league, day);
    if (!name || day > tomorrow || day < night) continue;
    const its = on.filter((g) => eastDay(Date.parse(g.at!)) === day);
    if (day < today && its.every(o.over)) continue;
    return { name, day, games: its };
  }
  return null;
}
