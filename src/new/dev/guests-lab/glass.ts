// The night's glasses (docs/PLAN-guests.md, "A show's night"): what tonight's tiles are, from a season's own rulebook and results, and what each
// pays. Nothing here knows a show, a moment or an order: a tile is an offer (show-calls.ts callOffers) that happens most episodes, and as big as
// the season's own scoring says it's worth. Pure; proved over real nights by scripts/dev-test/glass-nights.js. Local development only.
import type { CallAsk } from "@/lib/game/show-calls";

export interface Tile {
  id: string;
  /** Its few letters: "Immunity". */
  label: string;
  ask: string;
  how: "one" | "group" | "yesNo";
  /** Somebody goes home on it. */
  out: boolean;
  /** What's in its glass when it's full. */
  size: number;
  /** Said of somebody: "won Immunity", "was voted out"; of a yes or no: "Somebody got an idol or advantage". */
  did: string;
  /** How many of the episodes before this one had it. */
  seen: [n: number, of: number];
  /** Whoever wins it can't be sent home by the next vote (the rulebook's own word for what it's for). */
  safe?: boolean;
}

// ---- which tiles ----

/** What a season knows about one offer: how many episodes had it, how many people at a time, and the most points it moves. */
export interface About {
  seen: number;
  people: number;
  worth: number;
}
/** A moment the rulebook records of a person: its label, and how it's asked and told (moment-words.js; none till our bot's been asked). */
export interface Deed {
  id: string;
  label: string;
  words: { ask: string; did: string } | null;
  about: About;
}
/** Three things to guess, always: the fourth place is Other's, which is said and never guessed (night-row.tsx). */
export const MOST = 3;
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const ten = (n: number) => Math.round(n / 10) * 10;
/** A name's last word goes when it only says what kind of thing it is. */
const kind = (name: string) => cap(name.replace(/^the\s+/i, "").replace(/\s+(challenge|competition|council|ceremony|vote|meeting)$/i, ""));

/** The rule, in a line: who goes home, then what's won, then what people do, out of what happens in most episodes; the three worth most to the
 *  season's own scoring. (On a last episode, who wins it all is first.) Every one is a who: a person, or a team. What isn't one of them is Other's.
 *  What a tile starts at goes by what it's worth and how easy it is to be wrong: one of two teams is half of one in a crowd. */
export function tilesOf(offers: CallAsk[], about: (o: CallAsk) => About, of: number, every: (segment: string | null) => boolean, deeds: Deed[] = [], ending: { ask: string; about: About } | null = null, segments: { id: string; onTheLine?: string }[] = [], among: { people: number; groups: number } = { people: 10, groups: 2 }): Tile[] {
  const often = (n: number, segment: string | null) => every(segment) || (of > 0 && n * 2 >= of);
  type Row = Omit<Tile, "size"> & { worth: number; rank: number; tier: number };
  const rank = (segment: string | null) => ((i) => (i < 0 ? segments.length : i))(segments.findIndex((x) => x.id === segment));
  const rows: Row[] = [];
  for (const o of offers) {
    if (o.form !== "wins" && o.form !== "leaves") continue;
    const a = about(o);
    if (!often(a.seen, o.segment) || !a.worth) continue;
    const words = o.question.replaceAll("'", "’");
    const way = words.replace(/^Who[’']s | next|\?$/g, "");
    const out = o.form === "leaves";
    rows.push({ id: o.id, label: out ? cap(way) : kind(o.segmentName ?? ""), ask: words, how: o.answers === "groups" ? "group" : "one", out, did: out ? `was ${way}` : `won ${kind(o.segmentName ?? "")}`, seen: [a.seen, of], worth: a.worth, tier: out ? 1 : 2, rank: rank(o.segment), ...(!out && segments.find((x) => x.id === o.segment)?.onTheLine === "safety" ? { safe: true } : {}) });
  }
  if (ending) rows.push({ id: "ending", label: "Winner", ask: ending.ask, how: "one", out: false, did: "won it all", seen: [0, of], worth: ending.about.worth, tier: 0, rank: segments.length });
  for (const d of deeds.filter((x) => x.words && often(x.about.seen, null) && x.about.worth > 0 && x.about.people <= Math.max(3, among.people / 3)))
    rows.push({ id: `deed:${d.id}`, label: cap(d.words!.did), ask: d.words!.ask, how: "one", out: false, did: d.words!.did, seen: [d.about.seen, of], worth: d.about.worth, tier: 3, rank: segments.length + 2 });
  const kept = rows.sort((a, b) => a.tier - b.tier || b.worth - a.worth || b.seen[0] - a.seen[0]).slice(0, MOST);
  const big = (r: Row) => r.worth * (1 - 1 / Math.max(2, r.how === "group" ? among.groups : among.people));
  const top = Math.max(...kept.map(big), 0.1);
  return [...kept]
    .sort((a, b) => a.rank - b.rank)
    .map((r) => ({ id: r.id, label: r.label, ask: r.ask, how: r.how, out: r.out, did: r.did, seen: r.seen, size: ten(40 + (60 * big(r)) / top), ...(r.safe ? { safe: true } : {}) }));
}

// ---- the sand ----

/** A point a minute from every glass; never under twenty; turned over, two minutes before it runs again; five for saying it yourself. */
export const FLOOR = 20;
export const FILL = 2;
export const SAID = 5;
/** Somebody said it happened: when, in minutes of the episode. The second of its kind is `nth` 1. */
export interface Mark {
  tile: string;
  nth?: number;
  at: number;
  who: string[];
}
export interface Paid extends Mark {
  pays: number;
}
interface Turn {
  at: number;
  from: number;
  to: number;
}
/** What's run out of every glass by now. A mark takes with it only what its own glass had lost, so that's all the others get back: holding one back, or
 *  saying a small one to fill the rest, only moves the sand about. Two things inside two minutes have both run down the same: the second pays what it held
 *  before the first turned it over. */
export function sandOf(tiles: Pick<Tile, "id" | "size">[], marks: Mark[]) {
  const turns: Turn[] = [];
  const goneIn = (xs: Turn[], t: number): number => {
    const last = xs.filter((x) => x.at <= t).at(-1);
    if (!last) return Math.max(0, t);
    const m = t - last.at;
    return last.to + Math.max(0, m - FILL);
  };
  /** What one said now has really lost. */
  const owed = (xs: Turn[], t: number): number => {
    const last = xs.filter((x) => x.at <= t).at(-1);
    return last && t - last.at < FILL ? last.from : goneIn(xs, t);
  };
  const paid: Paid[] = [...marks]
    .sort((a, b) => a.at - b.at)
    .map((m) => {
      const size = tiles.find((x) => x.id === m.tile)!.size;
      const from = owed(turns, m.at);
      const took = Math.min(size - FLOOR, from);
      const last = turns.at(-1);
      const filling = !!last && m.at - last.at < FILL;
      turns.push({ at: m.at, from, to: Math.max(0, (filling ? last.to : from) - took) });
      return { ...m, pays: Math.round(size - took) };
    });
  return {
    paid,
    /** What a glass holds at a moment. */
    left: (size: number, t: number) => Math.round(size - Math.min(size - FLOOR, goneIn(turns, t))),
    /** What it pays if it's said at that moment: the same, but just after another. */
    pays: (size: number, t: number) => Math.round(size - Math.min(size - FLOOR, owed(turns, t))),
    /** The two minutes after they're turned over: a change costs nothing. */
    filling: (t: number) => turns.some((x) => t >= x.at && t - x.at < FILL),
    /** Made once the sand was running, and not just after it was turned over. */
    half: (c: Chosen) => c.at > 0 && !turns.some((x) => c.at >= x.at && c.at - x.at < FILL),
  };
}
/** No, to a yes or no, paid at the end; its sand never moves. As good a bet as Yes: it pays more the oftener it's Yes, and never more than the glass. */
export const noPays = (t: Tile) => {
  const p = t.seen[1] ? t.seen[0] / t.seen[1] : 0.5;
  return Math.max(FLOOR, Math.min(t.size, Math.round((0.7 * t.size * p) / Math.max(0.05, 1 - p))));
};

/** A pick, and when it was made (before it starts: 0 or less). It counts from two minutes after. Whether it pays half is worked out from what's been
 *  said, never kept with it, so taking back something false takes back the free change it gave. A yes or no is only ever picked before it starts. */
export interface Chosen {
  a: string;
  at: number;
}
export const pickAt = (picks: Chosen[], t: number): Chosen | null => picks.filter((p) => p.at <= 0 || p.at + FILL <= t).at(-1) ?? null;
export function wonBy(p: Paid, picks: Chosen[], said: boolean, half: (c: Chosen) => boolean): number {
  const mine = pickAt(picks, p.at);
  return (mine && p.who.includes(mine.a) ? Math.round(p.pays * (half(mine) ? 0.5 : 1)) : 0) + (said ? SAID : 0);
}
/** How many have to say the same before it fills in for everybody: one of you, two in a dozen, a tenth of a crowd. A second of its kind in one
 *  night takes two of you whatever the room, or it's a way to keep turning the glasses over. */
export const needed = (n: number, nth = 0) => Math.max(nth && n > 1 ? 2 : 1, n <= 6 ? 1 : n <= 20 ? 2 : Math.ceil(n / 10));
