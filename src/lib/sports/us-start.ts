// What a league's Start a game opens on (src/new/sports/us/start-league.ts), and what's put in front of somebody who wants a game to play on. Pure: tests/league-us.test.js.

/** The real game Start a game opens on: one of this turn's before any later one (`soon`: football's week, the next days of a league with a game most
 *  nights), and of those yours against one of theirs, then yours, then two of theirs, then whatever's next. */
export function firstGame<G>(games: G[], o: { soon: (g: G) => boolean; yours: (g: G) => boolean; between: (g: G) => boolean }): G | null {
  const best = (xs: G[]) => xs.find((g) => o.yours(g) && o.between(g)) ?? xs.find(o.yours) ?? xs.find(o.between) ?? xs[0] ?? null;
  return best(games.filter(o.soon)) ?? best(games);
}

/** The games to put in front of somebody who wants one to play on: the next day's that has any still to start, yours before the rest and `most` of them at the
 *  most; with nothing left to start today, what's on now. `all`: how many there are of those. */
export function nextUp<G extends { at: string | null }>(up: G[], live: G[], o: { day: (at: string) => string; today: string; yours: (g: G) => boolean; most: number }): { games: G[]; first: G | null; all: number; live: boolean } {
  const soon = up[0]?.at ? up.filter((g) => g.at && o.day(g.at) === o.day(up[0].at!)) : [];
  const on = live.length > 0 && (!soon.length || o.day(soon[0].at!) !== o.today);
  const from = on ? live : soon;
  return { games: [...from.filter(o.yours), ...from.filter((g) => !o.yours(g))].slice(0, o.most), first: from[0] ?? null, all: from.length, live: on };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "September 9". */
export const monthDay = (day: string) => `${MONTHS[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}`;
