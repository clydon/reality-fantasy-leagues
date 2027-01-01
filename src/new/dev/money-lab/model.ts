// A salary cap as the drawing plays it (docs/design-round/salary-cap-spec.md): a whole season of one league, from what really happened on it and what the app's
// own rule says each castaway costs after each episode (PriceLogic, kept by scripts/dev-test/cap-world.js). One rule is the drawing's own: what somebody cost you
// is what you paid, for as long as you have them, so the $100 is always your team and what's left, and never moves by itself. Pure: tests/money-lab.test.js.
import kept from "./season.json";

interface Cast {
  id: string;
  name: string;
  full: string;
  photo: string | null;
  /** The episode they went home in, or were in to the end of. */
  out: number | null;
  points: number[];
  why: [string, number][][];
  /** After each episode; the first is before any. */
  cost: number[];
}
export const SEASON = kept as unknown as { show: string; total: number; floor: number; ceiling: number; gone: string; episodes: number; cast: Cast[] };
const byId = new Map(SEASON.cast.map((c) => [c.id, c]));
export const PLACES = 4;
export const PLAY = 2;

export interface Buy {
  id: string;
  paid: number;
  /** The episode they were bought after (0: before the first), and the one they left the team after. */
  from: number;
  to: number | null;
}
export interface Night {
  n: number;
  total: number;
  played: { id: string; points: number; why: string | null }[];
  bench: { id: string; points: number }[];
}
export interface Seat {
  id: string;
  name: string;
  you: boolean;
  bot: boolean;
  buys: Buy[];
  nights: Night[];
}
export const cast = (id: string): Cast => byId.get(id)!;
export const round = (x: number) => Math.round(x * 10) / 10;
export const num = (x: number) => `${x < 0 ? "−" : ""}${Math.abs(round(x)).toLocaleString("en-US")}`;
export const cash = (x: number) => `$${x.toLocaleString("en-US")}`;
/** What somebody costs after Episode `after`. */
export const costs = (id: string, after: number) => cast(id).cost[after];
export const isIn = (id: string, after: number) => (cast(id).out ?? 99) > after || (after >= SEASON.episodes && cast(id).out === SEASON.episodes);
const mean = (id: string, upto: number) => (upto ? cast(id).points.slice(0, upto).reduce((a, b) => a + b, 0) / upto : 0);

type Style = (free: string[], after: number, left: number) => string;
const most = (l: string[], f: (id: string) => number) => [...l].sort((a, b) => f(b) - f(a) || (a < b ? -1 : 1))[0];
const STYLES: Record<string, Style> = {
  /** The dearest there's money for. */
  dear: (l, a) => most(l, (x) => costs(x, a)),
  /** Whoever did the most last episode, whatever they cost. */
  hot: (l, a) => most(l, (x) => cast(x).points[a - 1] ?? 0),
  /** The cheapest with something to show for it. */
  cheap: (l, a) => most(l, (x) => mean(x, a) / Math.max(4, costs(x, a))),
  best: (l, a) => most(l, (x) => mean(x, a)),
};
/** Who each of them had from the start, and how they buy when somebody's gone. Jo's own are named. */
const SEATS: { id: string; name: string; style: string; first: string[]; then?: Record<number, string>; plays?: Record<number, string[]>; bot?: true }[] = [
  { id: "jo", name: "Jo", style: "cheap", first: ["Maggie", "Thien An", "Kristin", "Linnea"], then: { 5: "Mike", 8: "Sharonda", 10: "Devin", 12: "Eric" }, plays: { 7: ["Maggie", "Mike"] } },
  { id: "rose", name: "Rose", style: "dear", first: ["Brady", "Jelly", "Ana", "Lewis"] },
  { id: "dev", name: "Dev", style: "hot", first: ["Rob", "Cristian", "Kilby", "Maggie"] },
  { id: "kim", name: "Kim", style: "best", first: ["Devin", "Alexis", "Maggie", "Carter"] },
  { id: "mo", name: "Mo", style: "cheap", first: ["Patt", "Ori", "Eric", "Brady"] },
  { id: "max", name: "Max", style: "best", first: ["Jenna", "Kilby", "Sharonda", "Aaliyah"], bot: true },
];
const idOf = (name: string) => SEASON.cast.find((c) => c.name === name)!.id;

const held = (buys: Buy[], n: number) => buys.filter((b) => b.from < n && (b.to === null || b.to >= n));
/** Somebody's money after Episode `after`, once whoever's gone home is off the team: theirs comes back. */
export const teamAfter = (s: Pick<Seat, "buys">, after: number, open = false): Buy[] => s.buys.filter((b) => (open ? b.from < after || b.from === 0 : b.from <= after) && (b.to === null || b.to > after));
export const spent = (l: Pick<Buy, "paid">[]) => l.reduce((t, b) => t + b.paid, 0);
export const left = (l: Pick<Buy, "paid">[]) => SEASON.total - spent(l);

function playOut(x: (typeof SEATS)[number]): Seat {
  const buys: Buy[] = x.first.map((name) => ({ id: idOf(name), paid: costs(idOf(name), 0), from: 0, to: null }));
  const nights: Night[] = [];
  for (let n = 1; n <= SEASON.episodes; n++) {
    const team = held(buys, n).filter((b) => b.to === null);
    // Who plays: whoever's done the most on a usual night so far (in Episode 1, the first two picked).
    const named = x.plays?.[n]?.map(idOf);
    const order = n === 1 ? team : [...team].sort((a, b) => (named ? Number(named.includes(b.id)) - Number(named.includes(a.id)) : 0) || mean(b.id, n - 1) - mean(a.id, n - 1));
    const line = (b: Buy) => ({ id: b.id, points: cast(b.id).points[n - 1], why: cast(b.id).why[n - 1][0]?.[0] ?? null });
    const played = order.slice(0, PLAY).map(line);
    nights.push({ n, total: round(played.reduce((t, p) => t + p.points, 0)), played, bench: order.slice(PLAY).map(line) });
    if (n === SEASON.episodes) break;
    for (const b of team) {
      if (isIn(b.id, n)) continue;
      b.to = n;
      const have = new Set(buys.filter((y) => y.to === null).map((y) => y.id));
      const money = left(buys.filter((y) => y.to === null));
      const free = SEASON.cast.filter((c) => isIn(c.id, n) && !have.has(c.id) && c.cost[n] <= money).map((c) => c.id);
      if (!free.length) continue;
      const id = x.then?.[n] ? idOf(x.then[n]) : STYLES[x.style](free, n, money);
      buys.push({ id, paid: costs(id, n), from: n, to: null });
    }
  }
  return { id: x.id, name: x.name, you: x.id === "jo", bot: !!x.bot, buys, nights };
}
export const LEAGUE: Seat[] = SEATS.map(playOut);
export const seat = (id: string) => LEAGUE.find((s) => s.id === id)!;

/** What a buy's made somebody by the end of Episode `through`: only what they played for. */
export const made = (s: Seat, b: Buy, through: number) => round(s.nights.filter((k) => k.n > b.from && k.n <= through && (b.to === null || k.n <= b.to)).reduce((t, k) => t + (k.played.find((p) => p.id === b.id)?.points ?? 0), 0));
export const total = (s: Seat, through: number) => round(s.nights.filter((k) => k.n <= through).reduce((t, k) => t + k.total, 0));
export function standings(through: number) {
  const rows = LEAGUE.map((s) => ({ s, total: total(s, through) })).sort((a, b) => b.total - a.total);
  return rows.map((r) => ({ ...r, place: 1 + rows.filter((x) => x.total > r.total).length }));
}
export interface Bought {
  s: Seat;
  b: Buy;
  made: number;
  /** Points a dollar. */
  value: number;
}
/** Everybody's buys so far, the best for their money first. Somebody bought since the last episode hasn't played yet, and isn't one. */
export function bought(through: number, of: Seat[] = LEAGUE): Bought[] {
  return of.flatMap((s) => s.buys.filter((b) => b.from < through).map((b) => ((m) => ({ s, b, made: m, value: m / Math.max(1, b.paid) }))(made(s, b, through)))).sort((x, y) => y.value - x.value || y.made - x.made || x.b.paid - y.b.paid);
}
/** The night's best buy: the most for what they cost, of everybody who played. */
export const bestTonight = (n: number, of: Seat[] = LEAGUE) =>
  of.flatMap((s) => s.nights[n - 1].played.map((p) => ({ s, p, paid: s.buys.find((b) => b.id === p.id && b.from < n && (b.to === null || b.to >= n))!.paid }))).sort((x, y) => y.p.points / y.paid - x.p.points / x.paid || y.p.points - x.p.points)[0];

/** Of everybody still in, whose price went up the most in an episode, and whose came down the most. */
export function moved(n: number) {
  const l = SEASON.cast.filter((c) => isIn(c.id, n)).map((c) => ({ c, was: c.cost[n - 1], is: c.cost[n] })).sort((a, b) => b.is - b.was - (a.is - a.was));
  return { up: l[0], down: l[l.length - 1] };
}
/** Everybody there is to buy after Episode `after`, the dearest first; `money`: what there is for this place. */
export const shop = (after: number, have: string[] = []) => SEASON.cast.filter((c) => isIn(c.id, after) && !have.includes(c.id)).sort((a, b) => b.cost[after] - a.cost[after] || sum(b.points.slice(0, after)) - sum(a.points.slice(0, after)) || a.name.localeCompare(b.name));
export const sum = (l: number[]) => round(l.reduce((a, b) => a + b, 0));
/** The most one place can cost: what's left, keeping the cheapest there is for each place after it (BudgetLogic.least, as the app has it). */
export const canSpend = (after: number, have: { id: string; paid: number }[]) => {
  const more = PLACES - have.length - 1;
  const cheap = shop(after, have.map((h) => h.id)).map((c) => c.cost[after]).sort((a, b) => a - b).slice(0, Math.max(0, more));
  return left(have) - sum(cheap);
};
