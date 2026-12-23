// A game with one person in it (lane 7 part 19; docs/design-round/l7-p19-alone-shape.md): no place, no "won", nobody to be ahead of. Your
// nights stand where your rivals stood: the game's own number, one yardstick it already holds (your best lineup, what you started the bank
// with, how many of yours are still in), else your best night. One rule for every view: a table of one carries its yardstick on its row
// (game-view.ts tableOf), the words read it (modules.ts leadWords), and the page, the card and the slide draw the nights. Pure, no imports:
// tests/alone.test.js.

const n1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 1 });
const ord = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n1(n)} ${Math.abs(n) === 1 ? one : many}`;

export interface YardIn {
  /** A race's finish, a bank's start, a market's budget: the number is measured against them. */
  raceTo?: number | null;
  bank?: number | null;
  budget?: number | null;
  value: number;
  /** The game's over: a race that never got there is short of it. */
  over?: boolean;
  /** A lineup: what your starters scored, and what your best ones would have; whether anyone ever started. */
  lineup?: { got: number; best: number; started: boolean } | null;
  /** An Outlast: how many of yours are still on the show; once it's over, the one who got furthest and their place. */
  team?: { still: number; of: number; best?: { name: string; place: number } | null } | null;
  /** A pool: picks decided, and how many were right. */
  picks?: { right: number; of: number } | null;
}

/** The one thing a game with nobody else in it measures you against, in words; null where it holds nothing (your best night then). */
export function yardOf(x: YardIn): string | null {
  if (x.raceTo) return x.value >= x.raceTo ? `past the finish at ${n1(x.raceTo)}` : x.over ? `${plural(x.raceTo - x.value, "point")} short of ${n1(x.raceTo)}` : `${plural(x.raceTo - x.value, "point")} to the finish`;
  const against = (from: number, $: string) => {
    const d = x.value - from;
    return Math.round(d) === 0 ? `level with the ${$}${n1(from)} you started on` : `${d > 0 ? "up" : "down"} ${$}${n1(Math.round(Math.abs(d)))} from ${$}${n1(from)}`;
  };
  if (x.bank != null) return against(x.bank, "");
  if (x.budget != null) return against(x.budget, "$");
  if (x.lineup?.started && x.lineup.best > 0) return `${Math.round((Math.max(0, x.lineup.got) / x.lineup.best) * 100)}% of possible points`;
  if (x.team?.best) return x.team.best.place === 1 ? `your ${x.team.best.name} won the show` : `your ${x.team.best.name} finished ${ord(x.team.best.place)}`;
  if (x.team?.of) return x.team.still ? `${x.team.still} of ${x.team.of} still in` : "all of yours are out";
  if (x.picks?.of) return `right on ${x.picks.right} of ${x.picks.of}`;
  return null;
}

/** One night: what it gave you. */
export interface Night {
  episode: number;
  points: number;
}

/** Your nights in a game, from its view: what each episode gave you, oldest first; a market's, what the team's worth moved by. */
export function nightsOf(g: { through: number; plays?: { rows: Record<string, { episode: number; points: number | null }[]> }; season?: { worth?: { episodes: number[]; seats: Record<string, number[]> } } | null; prices?: { budget?: number | null } | null }, me: string): Night[] {
  const w = g.season?.worth;
  if (w?.seats[me]) return w.episodes.map((episode, i) => ({ episode, points: Math.round((w.seats[me][i] - (i ? w.seats[me][i - 1] : (g.prices?.budget ?? w.seats[me][0]))) * 10) / 10 }));
  return (g.plays?.rows[me] ?? []).filter((s) => s.points != null && s.episode <= g.through).map((s) => ({ episode: s.episode, points: s.points! }));
}

/** Your best night, once there are two to choose from and it gave you anything; null where two or more are level (none of them stands out). */
export function bestNight(nights: Night[]): Night | null {
  if (nights.length < 2) return null;
  const top = Math.max(...nights.map((x) => x.points));
  const best = nights.filter((x) => x.points === top);
  return top > 0 && best.length === 1 ? best[0] : null;
}

/** Whether the last night beat every one before it: the one time a night alone earns praise. */
export const bestYet = (nights: Night[]): boolean => nights.length > 1 && nights[nights.length - 1].points > 0 && nights.slice(0, -1).every((x) => x.points < nights[nights.length - 1].points);

/** "best night Ep 2, +8.5"; the most twice or more, "best night +3, 4 times"; `$`: a market's, in dollars. */
export function bestNightWords(nights: Night[], ep: (n: number) => string, $ = ""): string | null {
  const b = bestNight(nights);
  if (b) return `best night ${ep(b.episode)}, +${$}${n1(b.points)}`;
  const top = Math.max(0, ...nights.map((x) => x.points));
  const times = nights.filter((x) => x.points === top).length;
  return top > 0 && times > 1 ? `best night +${$}${n1(top)}, ${times === 2 ? "twice" : `${times} times`}` : null;
}

