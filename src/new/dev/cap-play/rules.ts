// A salary cap as it's played in the page somebody can try: three people for $100, change one each episode, over a season that's over, against computers. What you
// paid is what somebody costs you for as long as they're yours, and it comes back whole when you change them or they go home; anybody new costs today's price.
// However many of yours go home at once, every place is filled again, and your change is besides.
// Every sum the page shows is from here. Pure, and no season's in it: the page and tests/cap-play.test.js hand it one.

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
/** You, or a computer by its name. */
export type Who = string;
export const YOU = "you";

export const TOTAL = 100;
export const EACH = 3;
/** How many of yours you can change for an episode. Whoever went home is besides. */
export const CHANGES = 1;
const FLOOR = 1;
/** The first episode there's a price for: nobody's done anything before the first, so everybody would cost the same. */
export const START = 2;

/** Somebody on a team: what was paid, and the episode they were bought for. */
export interface Held {
  id: string;
  paid: number;
  from: number;
}
export interface Line extends Held {
  points: number;
}
export interface Night {
  n: number;
  of: Record<Who, Line[]>;
}
export interface Game {
  seed: number;
  /** Everybody playing, you first. */
  who: Who[];
  /** The episode to play next; past the last, it's over. */
  next: number;
  teams: Record<Who, Held[]>;
  nights: Night[];
  /** What your team was before each thing you've done since the last episode, for Back. */
  undo: Held[][];
}

export const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
export const person = (s: Season, id: string) => s.cast.find((c) => c.id === id)!;
/** Still in once Episode `after` is over. */
export const isIn = (c: Person, after: number) => c.out === null || c.out > after;
export const left = (l: Pick<Held, "paid">[]) => TOTAL - sum(l.map((h) => h.paid));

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

/** How many a team has for the episode after `after`: three, or everybody who's left where that's fewer. */
export const places = (s: Season, after: number) => Math.min(EACH, s.cast.filter((c) => isIn(c, after)).length);

export interface Shop {
  money: number;
  need: number;
  offer: Map<string, number>;
  can: (id: string) => boolean;
}
/** What a team can do before Episode `next`. `since`: the team as the last episode left it. Whoever's been taken out of it isn't for sale (Back's how they come
 *  back), so there's always somebody else for every place. */
export function shopOf(s: Season, team: Held[], next: number, since = team): Shop {
  const money = left(team), need = places(s, next - 1) - team.length;
  const offer = offers(prices(s, next - 1), [...since, ...team].map((h) => h.id), money, need);
  return { money, need, offer, can: (id) => offer.has(id) && affords(offer, id, money, need) };
}

// ---------- your team ----------

/** Yours as the last episode left it. */
export const since = (g: Game) => g.undo[0] ?? g.teams[YOU];
export const shop = (s: Season, g: Game) => shopOf(s, g.teams[YOU], g.next, since(g));
const done = (g: Game, team: Held[]): Game => ({ ...g, teams: { ...g.teams, [YOU]: team }, undo: [...g.undo, g.teams[YOU]] });
export function buy(s: Season, g: Game, id: string): Game {
  const now = shop(s, g);
  return now.can(id) ? done(g, [...g.teams[YOU], { id, paid: now.offer.get(id)!, from: g.next }]) : g;
}
/** Who of yours you've taken out since the last episode. */
export const changed = (g: Game) => since(g).filter((h) => !g.teams[YOU].some((x) => x.id === h.id));
/** Anybody bought since the last episode; and one of whoever you had, where there's anybody else to have. */
export function canTakeOut(s: Season, g: Game, id: string): boolean {
  if (over(s, g) || !g.teams[YOU].some((h) => h.id === id)) return false;
  if (!since(g).some((h) => h.id === id)) return true;
  const now = shop(s, g);
  return changed(g).length < CHANGES && now.offer.size > now.need;
}
export const takeOut = (s: Season, g: Game, id: string): Game => (canTakeOut(s, g, id) ? done(g, g.teams[YOU].filter((h) => h.id !== id)) : g);
/** Whether any of whoever you had can be changed. */
export const canChange = (s: Season, g: Game) => since(g).some((h) => canTakeOut(s, g, h.id));
export const back = (g: Game): Game => (g.undo.length ? { ...g, teams: { ...g.teams, [YOU]: g.undo[g.undo.length - 1] }, undo: g.undo.slice(0, -1) } : g);
/** Every empty place, filled for you: the dearest that fits, one after the other, each leaving enough for the rest. All one thing to Back. */
export function fill(s: Season, g: Game): Game {
  let now = g;
  for (let at = shop(s, now); at.need > 0; at = shop(s, now)) now = buy(s, now, [...at.offer].filter(([id]) => at.can(id)).sort((a, b) => b[1] - a[1])[0][0]);
  return now === g ? g : { ...now, undo: [...g.undo, g.teams[YOU]] };
}

// ---------- the computers ----------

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
/** How much the last episode counts beside the ones before it, and how far off they can be: one goes by who's been busy lately, the next by the whole season. */
const MINDS = [{ fade: 0.55, off: 1.1 }, { fade: 0.9, off: 1.5 }];
/** Nobody's changed for somebody hardly better. */
const LOYAL = 0.6;
function* sets<T>(l: T[], k: number, at = 0, have: T[] = []): Generator<T[]> {
  if (have.length === k) yield have;
  else for (let i = at; i < l.length; i++) yield* sets(l, k, i + 1, [...have, l[i]]);
}
/** A computer's team for Episode `next`, from the one the last episode left it: the best it can think of with its empty places filled and no more than one changed. */
export function botTeam(all: Season, team: Held[], next: number, who: Who, mind: number, seed: number): Held[] {
  const s = known(all, next - 1);
  const roll = dice(seed, who, next);
  const { fade, off } = MINDS[mind % MINDS.length];
  const like = new Map(s.cast.map((c) => {
    const w = c.points.map((_, i) => fade ** (c.points.length - 1 - i));
    return [c.id, (sum(c.points.map((p, i) => p * w[i])) + 2.5) / (sum(w) + 1) + off * roll()];
  }));
  let best: { v: number; team: Held[] } = { v: -Infinity, team };
  for (const out of [null, ...team]) {
    const kept = team.filter((h) => h !== out), { money, need, offer } = shopOf(s, kept, next, team);
    for (const ids of sets([...offer.keys()], need)) {
      if (sum(ids.map((id) => offer.get(id)!)) > money) continue;
      const v = sum([...kept.map((h) => h.id), ...ids].map((id) => like.get(id)!)) - (out ? LOYAL : 0);
      if (v > best.v) best = { v, team: [...kept, ...ids.map((id) => ({ id, paid: offer.get(id)!, from: next }))] };
    }
  }
  return best.team;
}

// ---------- the season ----------

export const begin = (seed: number, bots: Who[], from = START): Game => ({ seed, who: [YOU, ...bots], next: from, teams: Object.fromEntries([YOU, ...bots].map((w) => [w, []])), nights: [], undo: [] });
export const ready = (s: Season, g: Game) => g.next <= s.episodes && g.teams[YOU].length === places(s, g.next - 1);
export const over = (s: Season, g: Game) => g.next > s.episodes;
export function play(s: Season, g: Game): Game {
  if (!ready(s, g)) return g;
  const n = g.next;
  const teams = Object.fromEntries(g.who.map((w, i) => [w, w === YOU ? g.teams[w] : botTeam(s, g.teams[w], n, w, i - 1, g.seed)]));
  const of = Object.fromEntries(g.who.map((w) => [w, teams[w].map((h) => ({ ...h, points: person(s, h.id).points[n - 1] }))]));
  const on = (team: Held[]) => (n >= s.episodes ? team : team.filter((h) => isIn(person(s, h.id), n)));
  return { ...g, next: n + 1, teams: Object.fromEntries(g.who.map((w) => [w, on(teams[w])])), nights: [...g.nights, { n, of }], undo: [] };
}

export const nightTotal = (k: Night, who: Who) => sum(k.of[who].map((l) => l.points));
export const total = (g: Game, who: Who, through = Infinity) => sum(g.nights.filter((k) => k.n <= through).map((k) => nightTotal(k, who)));
/** Everybody's total, the most first, and their place, shared where they're level. */
export const standing = (g: Game, through = Infinity) => {
  const l = g.who.map((who) => ({ who, total: total(g, who, through) })).sort((a, b) => b.total - a.total);
  return l.map((x) => ({ ...x, place: 1 + l.filter((y) => y.total > x.total).length }));
};
/** Yours who went home in the episode just played: what you paid for them is back in your hand. */
export const goneHome = (s: Season, g: Game): Line[] => {
  const k = g.nights[g.nights.length - 1];
  return k && k.n < s.episodes ? k.of[YOU].filter((l) => person(s, l.id).out === k.n) : [];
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
    for (const who of g.who)
      for (const l of k.of[who]) {
        const key = `${who}|${l.id}|${l.from}`;
        const b = out.get(key) ?? { who, id: l.id, paid: l.paid, from: l.from, made: 0, nights: 0 };
        out.set(key, { ...b, made: b.made + l.points, nights: b.nights + 1 });
      }
  return [...out.values()];
}
/** The most for the money. (The $10 is so somebody who cost $1 and did next to nothing isn't the buy of the season.) */
export const bestBuy = (g: Game, who?: Who): Bought | null => bought(g).filter((b) => !who || b.who === who).sort((a, b) => b.made / (b.paid + 10) - a.made / (a.paid + 10) || b.made - a.made)[0] ?? null;
/** What somebody cost going into the last episode, if they were still in it. */
export const atTheEnd = (s: Season, id: string) => prices(s, s.episodes - 1).get(id) ?? null;
