// A table of chips (docs/design-round/reveal-and-bets-spec.md, "Betting"): a betting pool's bets for an episode, as they're put down. What's on the table is the bet: there's no button
// that places it, so what this phone shows, what it's still to send and what the server has are kept apart here. Pure, and it knows no screen (new/show/bets.tsx does): tests/chips.test.js.
import { addChip, pileOf, sumOf } from "../sports/call-points";

/** What one tap on an answer puts down, and the chips there are after it (the user, 2027-01-01: the same in both places, and "football's way wins"). */
export const TAP = 10;
export const TRAY = [20, 50, 100];
const SIZES = [TAP, ...TRAY];

/** One question's: the chips on each answer, in the order they went on. */
export type Piles = Record<string, number[]>;
/** What there is to bet on an episode: the free chips first (so many of them on one bet, where the game says), then what the bank may give. */
export interface Purse {
  free: number;
  one: number | null;
  bank: number;
  /** The bank is shown a chip higher than it can give: 2,186.5 is "Bank 2,187", and a bet's a whole number. (Left out: as `bank` itself rounds.) */
  up?: number;
}
/** A question as the table needs it. */
export interface Ask {
  id: string;
  /** How many answers can have chips on them at once. */
  piles: number;
  /** The most there can be on it, where it has its own. */
  cap: number | null;
  /** Whether it can still be changed. */
  open: boolean;
  /** A bet on other bets: its answers are theirs together (`comboKey`), and none stands without every one of them. */
  ticket?: true;
}
/** Why a tap did less than it asked: that's all there is to bet, or all there can be on this one; or there are as many piles as it takes. */
export type Short = "left" | "most" | "piles" | null;

export const onIt = (p: Piles | undefined): number => Object.values(p ?? {}).reduce((t, c) => t + sumOf(c), 0);

const shared = (p: Purse, stakes: number[]) => Math.min(p.free, stakes.reduce((t, n) => t + (p.one == null ? n : Math.min(n, p.one)), 0));
/** What's left to bet, in all; and what of it is free. As it's shown: the bank as the page says it, and what's free, less what's down, so it adds up; nothing at all once no more can go on. */
export function leftIn(p: Purse, stakes: number[]): { left: number; free: number } {
  const used = shared(p, stakes);
  const free = Math.max(0, p.free - used);
  const can = free + Math.max(0, Math.floor(p.bank) - (sumOf(stakes) - used));
  return { left: can && can + (p.up ?? Math.round(p.bank) - Math.floor(p.bank)), free };
}
/** How much more can go on one with `here` on it already, beside the others' stakes. */
export function moreOn(p: Purse, others: number[], here: number, cap: number | null): number {
  const used = shared(p, others);
  const free = Math.min(p.one ?? Infinity, Math.max(0, p.free - used));
  const bank = Math.max(0, Math.floor(p.bank) - (sumOf(others) - used));
  return Math.max(0, Math.min(free + bank, cap ?? Infinity) - here);
}

/** A bet as it's kept: its question, its episode, and what was given for it. */
export type Down = { question: string; episode: number; answer: unknown };
/** Somebody's stakes still to settle (`held`, by `question|episode`), put right by what's been written since they were read (`was`, then `now`: another phone of theirs). Only the ones that are
 *  different have moved, so one that's settled stays settled. */
export function heldAfter(held: Map<string, number>, was: Down[], now: Down[], bets: (question: string) => boolean): Map<string, number> {
  const out = new Map(held);
  const stakes = (rows: Down[]) => new Map(rows.filter((a) => bets(a.question)).map((a) => [`${a.question}|${a.episode}`, Number((a.answer as { stake?: unknown } | null)?.stake) || 0]));
  const [before, after] = [stakes(was), stakes(now)];
  for (const k of new Set([...before.keys(), ...after.keys()])) if ((before.get(k) ?? 0) !== (after.get(k) ?? 0)) out.set(k, after.get(k) ?? 0);
  return out;
}

/** A ticket's answer: the bets it's on, whichever order they were put in. */
export const comboKey = (legs: string[]): string => [...legs].sort().join("+");
export const legsOf = (key: string): string[] => key.split("+");

/** What's saved for an answer, as chips: what's on each, or an even share where it was made before there was one. */
export function pilesOf(v: unknown): Piles {
  const a = v as { answer?: unknown; legs?: unknown; stake?: unknown; each?: unknown } | null;
  const stake = typeof a?.stake === "number" && a.stake > 0 ? a.stake : 0;
  if (!a || !stake) return {};
  if (Array.isArray(a.legs)) return { [comboKey(a.legs as string[])]: pileOf(stake, SIZES) };
  const on = (Array.isArray(a.answer) ? a.answer : [a.answer]).filter((x): x is string => typeof x === "string" && !!x);
  if (on.length === 1) return { [on[0]]: pileOf(stake, SIZES) };
  const each = Array.isArray(a.each) && a.each.length === on.length && sumOf(a.each as number[]) === stake ? (a.each as number[]) : on.map(() => stake / on.length);
  return Object.fromEntries(on.map((x, i) => [x, pileOf(each[i], SIZES)]));
}
/** And back: what's sent, null for nothing on it. */
export function answerOf(p: Piles | undefined, ticket = false): unknown {
  const on = Object.entries(p ?? {}).filter(([, c]) => sumOf(c) > 0);
  if (!on.length) return null;
  const stake = onIt(p);
  if (ticket) return { legs: legsOf(on[0][0]), stake };
  return on.length === 1 ? { answer: on[0][0], stake } : { answer: on.map(([a]) => a), stake, each: on.map(([, c]) => sumOf(c)) };
}

/** An answer tapped. With nothing on it, a chip goes down; with chips on it, it's only the one the next chip goes on. Where there's one pile to a question it comes across whole; where there can be
 *  two, it's another, and a third is refused. */
export function tapped(p: Piles, a: string, ask: Pick<Ask, "piles">, more: number): { piles: Piles; on: string; short: Short } {
  if (p[a]?.length) return { piles: p, on: a, short: null };
  const others = Object.keys(p).filter((k) => p[k].length);
  if (others.length && ask.piles < 2) return { piles: { [a]: p[others[0]] }, on: a, short: null };
  if (others.length >= ask.piles) return { piles: p, on: others[others.length - 1], short: "piles" };
  const pile = addChip([], TAP, more, TAP);
  return { piles: pile.length ? { ...p, [a]: pile } : p, on: a, short: more < TAP ? "left" : null };
}
/** A chip onto an answer, or what fits of it. */
export function chipped(p: Piles, a: string, n: number, more: number): Piles {
  const pile = p[a] ?? [];
  const next = addChip(pile, n, more + sumOf(pile), Infinity);
  return next === pile ? p : { ...p, [a]: next };
}
/** The last chip back off an answer. */
export function takenBack(p: Piles, a: string): Piles {
  const { [a]: pile = [], ...rest } = p;
  return pile.length > 1 ? { ...p, [a]: pile.slice(0, -1) } : rest;
}

type Values = Record<string, unknown>;
type Table = Record<string, Piles>;

/**
 * One game's bets for one episode, on this phone. Every tap is on the table at once and sent a moment after, all that's changed in one go, so the chips on two questions can change places without the
 * server seeing one of them without the other. Only the last one sent counts: a newer one takes an older one's place. Refused, the table goes back to what the server has, and it's said.
 */
export class BetTable {
  private was: Table = {};
  private now: Table = {};
  private touched = new Set<string>();
  private asks = new Map<string, Ask>();
  private purse: Purse = { free: 0, one: null, bank: 0 };
  private sent = 0;
  private waits: (() => void) | null = null;
  private ears = new Set<() => void>();
  /** What took a ticket off with it, till the next tap. */
  dropped = false;
  constructor(
    private o: {
      /** Sends what's changed (null takes a bet off). Throws what the server said of it. */
      send: (values: Values) => Promise<unknown>;
      /** What came back, once nothing here's newer than it. */
      landed?: (got: unknown) => void;
      /** It didn't go in: why. What's drawn is what the server had already. */
      refused: (e: unknown) => void;
      later?: (run: () => void, ms: number) => () => void;
    }
  ) {}
  /** As the server has it: read again, or answered. What's been changed here since and not heard of yet stays as it is. */
  heard(asks: Ask[], purse: Purse, mine: Values) {
    this.asks = new Map(asks.map((a) => [a.id, a]));
    this.purse = purse;
    this.was = Object.fromEntries(asks.map((a) => [a.id, pilesOf(mine[a.id])]));
    const next: Table = {};
    for (const a of asks) {
      if (!a.open) this.touched.delete(a.id);
      const had = this.now[a.id];
      // (The chips as they went down, where they come to the same: a page read again doesn't change twenties into a fifty.)
      next[a.id] = this.touched.has(a.id) || (had && JSON.stringify(answerOf(had, a.ticket)) === JSON.stringify(answerOf(this.was[a.id], a.ticket))) ? (had ?? {}) : this.was[a.id];
    }
    this.now = next;
    this.say();
  }
  on = (q: string): Piles => this.now[q] ?? {};
  /** Everything down, as the answers the server would have. */
  values = (): Values => Object.fromEntries([...this.asks.values()].map((a) => [a.id, answerOf(this.now[a.id], a.ticket)]));
  private others = (q: string) => [...this.asks.keys()].filter((k) => k !== q).map((k) => onIt(this.now[k]));
  left = () => leftIn(this.purse, [...this.asks.keys()].map((k) => onIt(this.now[k])));
  more = (q: string) => moreOn(this.purse, this.others(q), onIt(this.now[q]), this.asks.get(q)?.cap ?? null);
  /** Whether anything's still to send, or to be answered. */
  busy = () => this.touched.size > 0;

  tap(q: string, a: string): { on: string; short: Short } {
    const ask = this.asks.get(q);
    if (!ask?.open) return { on: a, short: null };
    const r = tapped(this.on(q), a, ask, this.more(q));
    this.set(q, r.piles);
    return { on: r.on, short: r.short === "left" && this.left().left > 0 ? "most" : r.short };
  }
  chip(q: string, a: string, n: number): Short {
    if (!this.asks.get(q)?.open) return null;
    const more = this.more(q);
    this.set(q, chipped(this.on(q), a, n, more));
    return more >= n ? null : this.left().left > 0 ? "most" : "left";
  }
  all = (q: string, a: string): Short => this.chip(q, a, this.more(q));
  back(q: string, a: string) {
    if (!this.asks.get(q)?.open) return;
    this.set(q, takenBack(this.on(q), a));
  }
  private set(q: string, p: Piles) {
    this.dropped = false;
    if (p === this.on(q)) return;
    this.now = { ...this.now, [q]: p };
    this.touched.add(q);
    // A bet on this one and another can't stand on nothing.
    if (!onIt(p))
      for (const t of this.asks.values())
        if (t.ticket && Object.keys(this.on(t.id)).some((k) => legsOf(k).includes(q))) {
          this.now = { ...this.now, [t.id]: {} };
          this.touched.add(t.id);
          this.dropped = true;
        }
    this.say();
    this.waits?.();
    this.waits = (this.o.later ?? soon)(() => void this.flush(), 300);
  }
  /** What's changed goes now: the sheet's shut, or the page is going. */
  async flush(): Promise<void> {
    this.waits?.();
    this.waits = null;
    if (!this.touched.size) return;
    const n = ++this.sent;
    const going = Object.fromEntries([...this.touched].map((k) => [k, this.now[k]]));
    const values = Object.fromEntries(Object.entries(going).map(([k, p]) => [k, answerOf(p, this.asks.get(k)?.ticket)]));
    try {
      const got = await this.o.send(values);
      this.was = { ...this.was, ...going };
      if (n !== this.sent || this.waits) return;
      this.touched.clear();
      this.say();
      this.o.landed?.(got);
    } catch (e) {
      // An older one's no is nobody's business: the newer one is on its way with everything it had.
      if (n !== this.sent || this.waits) return;
      this.now = { ...this.now, ...Object.fromEntries([...this.touched].map((k) => [k, this.was[k] ?? {}])) };
      this.touched.clear();
      this.say();
      this.o.refused(e);
    }
  }
  listen = (f: () => void) => {
    this.ears.add(f);
    return () => void this.ears.delete(f);
  };
  private version = 0;
  seen = () => this.version;
  private say() {
    this.version++;
    this.ears.forEach((f) => f());
  }
}
const soon = (run: () => void, ms: number) => {
  const t = setTimeout(run, ms);
  return () => clearTimeout(t);
};
