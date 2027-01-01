// A salary cap as it's played in the page somebody can try (docs/design-round/salary-cap-spec.md): $100, three people, one of them counting double, over a season that's
// over, against two computers. Both ways it could go: `keep` them till they go home and buy somebody else with what you paid, or `fresh`, $100 again each
// episode. Every sum the page shows is from here. Pure, and no season's in it: the page and tests/cap-play.test.js hand it one.

export interface Person {
  id: string;
  name: string;
  photo: string | null;
  /** The episode they went home in, or the last one. */
  out: number | null;
  /** An episode each, from the first. */
  points: number[];
  why: [string, number][][];
}
export interface Season {
  episodes: number;
  cast: Person[];
}
export type Way = "keep" | "fresh";
export type Who = "you" | "kim" | "dev";
export const WHO: Who[] = ["you", "kim", "dev"];

export const TOTAL = 100;
export const EACH = 3;
const FLOOR = 1;
/** The first episode there's a price for: nobody's done anything before the first, so everybody would cost the same. */
export const START = 2;

/** Somebody on a team: what was paid, and the episode they were bought for. */
export interface Held {
  id: string;
  paid: number;
  from: number;
}
export interface Side {
  team: Held[];
  double: string | null;
}
export interface Line extends Held {
  points: number;
  twice: boolean;
}
export interface Night {
  n: number;
  of: Record<Who, Line[]>;
}
export interface Game {
  way: Way;
  seed: number;
  /** The episode to play next; past the last, it's over. */
  next: number;
  sides: Record<Who, Side>;
  nights: Night[];
  /** What your side was before each thing you've done since the last episode, for Back. */
  undo: Side[];
}

export const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
export const person = (s: Season, id: string) => s.cast.find((c) => c.id === id)!;
/** Still in once Episode `after` is over. */
export const isIn = (c: Person, after: number) => c.out === null || c.out > after;
export const spent = (l: Pick<Held, "paid">[]) => sum(l.map((h) => h.paid));
export const left = (l: Pick<Held, "paid">[]) => TOTAL - spent(l);
export const made = (l: Line) => l.points * (l.twice ? 2 : 1);

/** What everybody still in costs once Episode `after` is over: the app's own rule (PriceLogic.prices), where they stand on points, the best the most and the last
 *  $1, evenly between, and whoever's level shares the middle of their places. */
export function prices(s: Season, after: number, each = EACH): Map<string, number> {
  const top = 2 * Math.floor(TOTAL / each) - 1;
  const l = s.cast.filter((c) => isIn(c, after)).map((c) => ({ id: c.id, v: sum(c.points.slice(0, after)) })).sort((a, b) => b.v - a.v);
  const out = new Map<string, number>();
  for (let i = 0; i < l.length; ) {
    let j = i;
    while (j + 1 < l.length && l[j + 1].v === l[i].v) j++;
    const price = l.length <= 1 ? top : Math.round(FLOOR + ((top - FLOOR) * (l.length - 1 - (i + j) / 2)) / (l.length - 1));
    for (; i <= j; i++) out.set(l[i].id, price);
  }
  return out;
}

/** What each of them costs somebody with `money` and `need` places: the price, but never so much that there's nobody to buy. Where the cheapest there are
 *  come to more than there is, those cost an even share of it. */
export function offers(all: Map<string, number>, have: string[], money: number, need: number): Map<string, number> {
  const free = [...all].filter(([id]) => !have.includes(id));
  const low = free.map(([, p]) => p).sort((a, b) => a - b).slice(0, need);
  if (sum(low) <= money) return new Map(free);
  const share = Math.floor(money / low.length);
  return new Map(free.map(([id, p]) => [id, p <= low[low.length - 1] ? Math.min(p, share) : p]));
}
/** Whether there'd be enough for the other places after them, at the cheapest there is. */
export function affords(offer: Map<string, number>, id: string, money: number, need: number): boolean {
  if (need < 1) return false;
  const rest = [...offer].filter(([x]) => x !== id).map(([, p]) => p).sort((a, b) => a - b).slice(0, need - 1);
  return offer.get(id)! + sum(rest) <= money;
}

export const places = (s: Season, after: number) => Math.min(EACH, s.cast.filter((c) => isIn(c, after)).length);
const firstOr = (team: Held[], double: string | null) => (team.some((h) => h.id === double) ? double : (team[0]?.id ?? null));

// ---------- your side ----------

export interface Shop {
  money: number;
  need: number;
  offer: Map<string, number>;
  can: (id: string) => boolean;
}
export function shopOf(s: Season, side: Side, next: number): Shop {
  const money = left(side.team), need = places(s, next - 1) - side.team.length;
  const offer = offers(prices(s, next - 1), side.team.map((h) => h.id), money, Math.max(0, need));
  return { money, need, offer, can: (id) => offer.has(id) && affords(offer, id, money, need) };
}
const done = (g: Game, you: Side): Game => ({ ...g, sides: { ...g.sides, you }, undo: [...g.undo, g.sides.you] });
export function buy(s: Season, g: Game, id: string): Game {
  const you = g.sides.you, shop = shopOf(s, you, g.next);
  if (!shop.can(id)) return g;
  const team = [...you.team, { id, paid: shop.offer.get(id)!, from: g.next }];
  return done(g, { team, double: firstOr(team, you.double) });
}
/** Only somebody bought since the last episode: whoever's played for you is yours till they go home. */
export const canPutBack = (g: Game, id: string) => g.sides.you.team.some((h) => h.id === id && h.from === g.next);
export function putBack(g: Game, id: string): Game {
  if (!canPutBack(g, id)) return g;
  const team = g.sides.you.team.filter((h) => h.id !== id);
  return done(g, { team, double: firstOr(team, g.sides.you.double) });
}
export const double = (g: Game, id: string): Game => (g.sides.you.double === id || !g.sides.you.team.some((h) => h.id === id) ? g : done(g, { ...g.sides.you, double: id }));
export const back = (g: Game): Game => (g.undo.length ? { ...g, sides: { ...g.sides, you: g.undo[g.undo.length - 1] }, undo: g.undo.slice(0, -1) } : g);

// ---------- the two computers ----------

/** All that anybody could know once Episode `after` is over: nothing later is handed to them, so they can't read ahead. */
export const known = (s: Season, after: number): Season => ({ episodes: s.episodes, cast: s.cast.filter((c) => isIn(c, after)).map((c) => ({ ...c, out: null, points: c.points.slice(0, after), why: [] })) });
function dice(...of: (string | number)[]) {
  let h = 2166136261;
  for (const c of of.join("|")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const one = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => Math.sqrt(-2 * Math.log(1 - one())) * Math.cos(2 * Math.PI * one());
}
/** How much the last episode counts beside the ones before it, and how far off they can be: Kim goes by who's been busy lately, Dev by the whole season. */
const BOTS = { kim: { fade: 0.55, off: 1.1 }, dev: { fade: 0.9, off: 1.5 } };
function* sets<T>(l: T[], k: number, at = 0, have: T[] = []): Generator<T[]> {
  if (have.length === k) yield have;
  else for (let i = at; i < l.length; i++) yield* sets(l, k, i + 1, [...have, l[i]]);
}
export function botSide(all: Season, side: Side, next: number, way: Way, who: "kim" | "dev", seed: number): Side {
  const s = known(all, next - 1);
  const roll = dice(seed, who, next);
  const { fade, off } = BOTS[who];
  const like = new Map(s.cast.map((c) => {
    const w = c.points.map((_, i) => fade ** (c.points.length - 1 - i));
    return [c.id, (sum(c.points.map((p, i) => p * w[i])) + 2.5) / (sum(w) + 1) + off * roll()];
  }));
  const team = way === "fresh" ? [] : side.team.filter((h) => s.cast.some((c) => c.id === h.id));
  const { money, need, offer } = shopOf(s, { team, double: null }, next);
  let best: { v: number; ids: string[] } = { v: -Infinity, ids: [] };
  if (need > 0)
    for (const ids of sets([...offer.keys()], need)) {
      if (sum(ids.map((id) => offer.get(id)!)) > money) continue;
      const v = sum(ids.map((id) => like.get(id)!)) + Math.max(...ids.map((id) => like.get(id)!));
      if (v > best.v) best = { v, ids };
    }
  const full = [...team, ...best.ids.map((id) => ({ id, paid: offer.get(id)!, from: next }))];
  return { team: full, double: [...full].sort((a, b) => like.get(b.id)! - like.get(a.id)!)[0]?.id ?? null };
}

// ---------- the season ----------

export const begin = (way: Way, seed: number, from = START): Game => ({ way, seed, next: from, sides: { you: { team: [], double: null }, kim: { team: [], double: null }, dev: { team: [], double: null } }, nights: [], undo: [] });
export const ready = (s: Season, g: Game) => g.next <= s.episodes && g.sides.you.team.length === places(s, g.next - 1);
export const over = (s: Season, g: Game) => g.next > s.episodes;

/** Your last team, as much of it as is still in and still fits in $100 at today's prices; whoever counted double is kept first. */
function again(s: Season, side: Side, next: number): Side {
  const order = [...side.team].sort((a, b) => Number(b.id === side.double) - Number(a.id === side.double));
  let team: Held[] = [];
  for (const h of order) {
    const shop = shopOf(s, { team, double: null }, next);
    if (shop.can(h.id)) team = [...team, { id: h.id, paid: shop.offer.get(h.id)!, from: next }];
  }
  team.sort((a, b) => side.team.findIndex((h) => h.id === a.id) - side.team.findIndex((h) => h.id === b.id));
  return { team, double: firstOr(team, side.double) };
}
export function play(s: Season, g: Game): Game {
  if (!ready(s, g)) return g;
  const n = g.next;
  const sides = { you: g.sides.you, kim: botSide(s, g.sides.kim, n, g.way, "kim", g.seed), dev: botSide(s, g.sides.dev, n, g.way, "dev", g.seed) };
  const of = Object.fromEntries(WHO.map((w) => [w, sides[w].team.map((h) => ({ ...h, points: person(s, h.id).points[n - 1], twice: sides[w].double === h.id }))])) as Night["of"];
  const on = (x: Side): Side => {
    if (n >= s.episodes) return x;
    if (g.way === "fresh") return again(s, x, n + 1);
    const team = x.team.filter((h) => isIn(person(s, h.id), n));
    return { team, double: firstOr(team, x.double) };
  };
  return { ...g, next: n + 1, sides: { you: on(sides.you), kim: on(sides.kim), dev: on(sides.dev) }, nights: [...g.nights, { n, of }], undo: [] };
}

export const nightTotal = (k: Night, who: Who) => sum(k.of[who].map(made));
export const total = (g: Game, who: Who, through = Infinity) => sum(g.nights.filter((k) => k.n <= through).map((k) => nightTotal(k, who)));
/** Everybody's total, the most first. */
export const standing = (g: Game, through = Infinity) => WHO.map((who) => ({ who, total: total(g, who, through) })).sort((a, b) => b.total - a.total);
/** Yours who went home in the episode just played: what you paid for them is back in your hand. */
export const goneHome = (s: Season, g: Game): Line[] => {
  const k = g.nights[g.nights.length - 1];
  return k && k.n < s.episodes ? k.of.you.filter((l) => person(s, l.id).out === k.n) : [];
};

export interface Bought extends Held {
  who: Who;
  made: number;
  nights: number;
}
/** Everybody's buys, and what each made whoever had them. */
export function bought(g: Game): Bought[] {
  const out = new Map<string, Bought>();
  for (const k of g.nights)
    for (const who of WHO)
      for (const l of k.of[who]) {
        const key = `${who}|${l.id}|${l.from}`;
        const b = out.get(key) ?? { who, id: l.id, paid: l.paid, from: l.from, made: 0, nights: 0 };
        out.set(key, { ...b, made: b.made + made(l), nights: b.nights + 1 });
      }
  return [...out.values()];
}
/** The most for the money. (The $10 is so somebody who cost $1 and did next to nothing isn't the buy of the season.) */
export const bestBuy = (g: Game, who?: Who): Bought | null => bought(g).filter((b) => !who || b.who === who).sort((a, b) => b.made / (b.paid + 10) - a.made / (a.paid + 10) || b.made - a.made)[0] ?? null;
