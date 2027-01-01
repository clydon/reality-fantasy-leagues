// Take a sip (docs/PLAN-show-calls.md, "Take a sip"): everybody's dealt one thing that happens on this show, and there's one for everybody; it happens, whoever sees it taps it, and whoever's it is
// sips. Nobody wins, nothing's looked up and nothing's settled. What's dealt, who shares, two taps as one, and what's said, with no database: the server (lib/server/sip.ts), the screens
// (src/new/sip) and tests/sip.test.js all read it here.
import { shuffled } from "./shuffle";
import type { SipCard } from "./own";

/** More people than this share a card with somebody. */
export const HANDFUL = 5;
/** The most a night's cards come to for anybody, by the numbers they show. */
export const SIPS = 10;
/** One somebody wrote says no number; it's reckoned as this. */
const WRITTEN = 3;
export const WORDS_MOST = 42;

/** A card on the table. `n`: about how often, null for one somebody wrote. */
export interface Card {
  id: string;
  words: string;
  n: number | null;
  who: string[] | "all";
  about?: string;
  own?: true;
  /** Whoever wrote it, and where they were in it (ms), with what it took the place of: somebody not there yet has that one till they are. */
  by?: string;
  at?: number;
  /** What was known of their copy then (two-copies.ts). */
  copy?: number | null;
  aired?: number | null;
  late?: number | null;
  was?: { id: string; words: string; n: number | null };
  /** Not on the table any more: its count is kept for the end. */
  off?: true;
}
export interface Dealt {
  cards: Card[];
  /** Goes up with each deal. */
  round: number;
}

const live = (cards: readonly Card[]) => cards.filter((c) => !c.off);
export const allOf = (cards: readonly Card[]): Card | null => live(cards).find((c) => c.who === "all") ?? null;
const theirs = (cards: readonly Card[]) => live(cards).filter((c): c is Card & { who: string[] } => c.who !== "all");
export const cardOf = (cards: readonly Card[], who: string): Card | null => theirs(cards).find((c) => c.who.includes(who)) ?? null;
/** What a night comes to for somebody. */
export const sipsOf = (cards: readonly Card[], who: string): number => [cardOf(cards, who), allOf(cards)].reduce((n, c) => n + (c ? (c.n ?? WRITTEN) : 0), 0);

/** Who has which: one each up to a handful, then round again. */
export function shares(people: readonly string[]): string[][] {
  const out: string[][] = Array.from({ length: Math.min(HANDFUL, people.length) }, () => []);
  people.forEach((p, i) => out[i % HANDFUL].push(p));
  return out;
}

const quotes = (c: { words: string }) => /“/.test(c.words);
/** One from the bank that goes with what's out: not said already, nor about the same, nor too many of people saying a word. */
function draw(bank: readonly SipCard[], out: readonly { words: string; about?: string }[], fits: (c: SipCard) => boolean, spoken: number): SipCard | null {
  const free = bank.filter((c) => fits(c) && !out.some((x) => x.words === c.words || (!!c.about && x.about === c.about)));
  return (out.filter(quotes).length >= spoken ? free.find((c) => !quotes(c)) : null) ?? free[0] ?? null;
}

const asCard = (c: SipCard, id: string, who: Card["who"]): Card => ({ id, words: c.words, n: c.n, who, ...(c.about ? { about: c.about } : {}), ...(c.own ? { own: true as const } : {}) });

/**
 * A deal: a card a person (or a few people), one for everybody. The show's own go first, then what's about what it has: the one for everybody, and about half of the rest. `not`: words that have been out already, which wait
 * till there's nothing else. The same seed, the same deal.
 */
export function deal(o: { bank: readonly SipCard[]; people: readonly string[]; seed: string; round?: number; not?: readonly string[] }): Card[] {
  const round = o.round ?? 1;
  const not = new Set(o.not ?? []);
  const mixed = shuffled(o.bank, `${o.seed}:${round}`);
  const fresh = [...mixed.filter((c) => !not.has(c.words)), ...mixed.filter((c) => not.has(c.words))];
  const own = [...fresh.filter((c) => c.own), ...fresh.filter((c) => c.near)].filter((c) => !not.has(c.words));
  const rest = fresh.filter((c) => !c.own && !c.near);
  const groups = shares(o.people);
  const spoken = Math.ceil((groups.length + 1) / 2);
  // Everybody's: not too often, since it's on top of everybody's own.
  const all = draw([...own, ...rest], [], (c) => c.n <= 3, spoken) ?? fresh[0];
  if (!all) return [];
  const out: SipCard[] = [all];
  const most = SIPS - all.n;
  const ours = Math.ceil(groups.length / 2);
  groups.forEach((_, i) => {
    const from = i < ours ? [...own, ...rest] : rest;
    const c = draw(from, out, (x) => x.n >= 2 && x.n <= most, spoken) ?? draw(fresh, out, (x) => x.n <= most, spoken) ?? draw(fresh, [], (x) => x.n <= most, 99);
    if (c) out.push(c);
  });
  // (Whose is the show's own is luck too.)
  const cards = shuffled(out.slice(1), `${o.seed}:${round}:whose`);
  return [...cards.map((c, i) => asCard(c, `${round}-${i + 1}`, groups[i])), asCard(all, `${round}-all`, "all")];
}

/** Somebody's come: a card of their own while there's under a handful, else they share the one fewest have. Nobody else's changes. */
export function dealIn(d: Dealt, who: string, bank: readonly SipCard[], seed: string): Card[] {
  if (cardOf(d.cards, who)) return d.cards;
  const held = theirs(d.cards);
  const all = allOf(d.cards);
  if (held.length < HANDFUL) {
    const out = d.cards.map((c) => ({ words: c.words, about: c.off ? undefined : c.about }));
    const mixed = shuffled(bank, `${seed}:${d.round}:${who}`);
    const most = SIPS - (all ? (all.n ?? WRITTEN) : 0);
    const c = draw(mixed, out, (x) => x.n >= 2 && x.n <= most, 2) ?? draw(mixed, live(d.cards), (x) => x.n <= most, 99);
    if (c) {
      const id = `${d.round}-${1 + Math.max(0, ...d.cards.flatMap((x) => (x.id.startsWith(`${d.round}-`) ? [Number(x.id.slice(`${d.round}-`.length)) || 0] : [])))}`;
      return [...d.cards.filter((x) => x !== all), asCard(c, id, [who]), ...(all ? [all] : [])];
    }
  }
  const least = [...held].sort((a, b) => a.who.length - b.who.length)[0];
  return least ? d.cards.map((c) => (c === least ? { ...c, who: [...least.who, who] } : c)) : d.cards;
}

/** Somebody's sitting it out: their card goes with them, but for one they share. */
export function dealOut(cards: readonly Card[], who: string): Card[] {
  const c = cardOf(cards, who);
  if (!c || c.who === "all") return [...cards];
  const left = c.who.filter((x) => x !== who);
  return cards.map((x) => (x !== c ? x : left.length ? { ...x, who: left } : { ...x, off: true as const }));
}

/** A card as a phone puts it down: its words, and whose. */
export interface Put {
  words: string;
  who: string[] | "all";
}
const sameWho = (a: Card["who"], b: Card["who"]) => a === "all" || b === "all" ? a === b : a.length === b.length && a.every((x) => b.includes(x));

/**
 * The table laid: a deal, another one, one put back, or somebody's own words in place of a card. One that's been on it with the same people is that card again, its count with it. Words that
 * aren't the bank's are whoever put them down's own (`by`): they're there for anybody who's got as far as they had when they wrote them (`at`), and till then it's the card they took the place of.
 */
export function put(d: Dealt, next: readonly Put[], o: { by: string; at: number | null; bank: readonly SipCard[]; kept?: Pick<Card, "copy" | "aired" | "late"> }): Dealt {
  const round = d.round + 1;
  const had = [...live(d.cards), ...d.cards.filter((c) => c.off).reverse()];
  let n = 0;
  const cards = next.map((x): Card => {
    const again = had.find((c) => c.words === x.words && sameWho(c.who, x.who));
    if (again) return { ...again, off: undefined };
    const id = x.who === "all" ? `${round}-all` : `${round}-${++n}`;
    const from = o.bank.find((c) => c.words === x.words);
    if (from) return asCard(from, id, x.who);
    const over = live(d.cards).find((c) => sameWho(c.who, x.who));
    // (Over one somebody else wrote further on, it's what was there before that one: never theirs early.)
    const was = over && (over.was && over.at && over.at > (o.at ?? 0) ? over.was : { id: over.id, words: over.words, n: over.n });
    return { id, words: x.words, n: null, who: x.who, by: o.by, ...(o.at && was ? { at: o.at, was, ...(o.kept?.copy != null ? { copy: o.kept.copy } : {}), ...(o.kept?.aired != null ? { aired: o.kept.aired } : {}), ...(o.kept?.late ? { late: o.kept.late } : {}) } : {}) };
  });
  const on = new Set(cards.map((c) => c.id));
  return { round, cards: [...cards, ...d.cards.filter((c) => !on.has(c.id)).map((c) => ({ ...c, off: true as const }))].map(({ off, ...c }) => (off ? { ...c, off } : c)) };
}
/** Why a table can't be laid so, or null. */
export function wontDo(next: readonly Put[], bank: readonly SipCard[]): string | null {
  const own = next.filter((x) => x.who !== "all");
  if (own.length < 1 || own.length > HANDFUL || next.length !== own.length + 1) return "A card a person, and one for everybody";
  const who = own.flatMap((x) => x.who);
  if (new Set(who).size !== who.length || own.some((x) => !x.who.length)) return "One card each";
  if (new Set(next.map((x) => x.words.toLowerCase())).size !== next.length) return "That one's out already";
  if (next.some((x) => x.words.length < 2 || x.words.length > WORDS_MOST)) return `Keep it to ${WORDS_MOST} letters`;
  const n = (x: Put) => bank.find((c) => c.words === x.words)?.n ?? WRITTEN;
  const all = n(next.find((x) => x.who === "all")!);
  return own.some((x) => n(x) + all > SIPS) ? "That's a lot of sips" : null;
}

/** Where somebody is: `at` null before they've started. `seen`: it's nothing new to them wherever they are. */
export interface At {
  me: string;
  at: number | null;
  seen?: boolean;
}
/** The table as somebody sees it. */
export function onTable(cards: readonly Card[], v: At): (Omit<Card, "was" | "at" | "copy" | "aired" | "late" | "off" | "about" | "own">)[] {
  return live(cards).map((c) => {
    const early = !!c.at && c.by !== v.me && !v.seen && (v.at ?? 0) < c.at;
    return early && c.was ? { id: c.was.id, words: c.was.words, n: c.was.n, who: c.who } : { id: c.id, words: c.words, n: c.n, who: c.who, ...(c.by ? { by: c.by } : {}) };
  });
}
/** Whether it's one that's been on it, by anybody's place. */
export const known = (cards: readonly Card[], id: string): boolean => cards.some((c) => c.id === id || c.was?.id === id);

// ---------- taps ----------

/** One tap: `at`, where whoever tapped was in it (ms); `wall`, when their thumb came down. */
export interface Tap {
  card: string;
  who: string;
  at: number;
  wall: number;
  /** The sip it's one of. */
  sip: string;
}
/** Two people who see the same thing tap it within this. */
export const SAME_MS = 8_000;
/** And one person's thumb twice. */
export const TWICE_MS = 1_200;
/** Two televisions as far apart as this can still be on the same second of it. */
const DRIFT_MS = 60_000;

/** The sip a tap is one of, where somebody's tapped it already: by where they were in it, or, on two televisions a little apart, by the clock on the wall. */
export function sipOf(taps: readonly Tap[], t: Omit<Tap, "sip">): string | null {
  const near = taps.filter((x) => {
    if (x.card !== t.card) return false;
    const [at, wall] = [Math.abs(x.at - t.at), Math.abs(x.wall - t.wall)];
    return x.who === t.who ? at <= TWICE_MS && wall <= TWICE_MS * 2 : at <= SAME_MS || (wall <= SAME_MS && at <= DRIFT_MS);
  });
  // (One person's own two are two: a sip they've had a hand in already isn't this one, unless it's the one thumb.)
  const free = near.filter((x) => x.who === t.who || !taps.some((y) => y.sip === x.sip && y.who === t.who));
  return free.sort((a, b) => Math.abs(a.at - t.at) - Math.abs(b.at - t.at))[0]?.sip ?? null;
}

export interface Sip {
  id: string;
  card: string;
  /** Where it was in it, and who saw it: the first of them. */
  at: number;
  who: string;
}
/** The sips there've been, by the first tap of each, in order. */
export function sipsIn(taps: readonly Tap[]): Sip[] {
  const by = new Map<string, Tap>();
  for (const t of taps) {
    const had = by.get(t.sip);
    if (!had || t.wall < had.wall) by.set(t.sip, t);
  }
  return [...by.values()].map((t) => ({ id: t.sip, card: t.card, at: t.at, who: t.who })).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
}

/** What the show did: each card that came, and how many times, the most first. Never whose it was. */
export function tallied(cards: readonly Card[], sips: readonly Sip[]): { words: string; n: number }[] {
  const words = new Map<string, string>();
  for (const c of cards) {
    words.set(c.id, c.words);
    if (c.was) words.set(c.was.id, c.was.words);
  }
  const n = new Map<string, number>();
  for (const s of sips) if (words.has(s.card)) n.set(words.get(s.card)!, (n.get(words.get(s.card)!) ?? 0) + 1);
  return [...n].map(([w, k]) => ({ words: w, n: k })).sort((a, b) => b.n - a.n);
}

// ---------- words ----------

export const often = (n: number | null): string => (n === null ? "Who knows" : n === 1 ? "Once or so" : `About ${n} times`);

/** "Mo", "Rose and Mo", "Rose, Mo and Sam", "Rose, Mo and 2 more"; you first. */
export function named(who: readonly string[], me: string, name: (id: string) => string): string {
  const all = [...(who.includes(me) ? ["You"] : []), ...who.filter((x) => x !== me).map(name)];
  if (all.length < 2) return all[0] ?? "";
  return all.length < 4 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : `${all.slice(0, 2).join(", ")} and ${all.length - 2} more`;
}
/** Whose sip it is: "Mo, take a sip"; yours alone, "Take a sip". */
export function takeIt(who: Card["who"], me: string, name: (id: string) => string): string {
  if (who === "all") return "Everybody, take a sip";
  return who.length === 1 && who[0] === me ? "Take a sip" : `${named(who, me, name)}, take a sip`;
}
/** Who saw it: "Rose heard “come on in”", "Rose saw it: An idol turns up". */
export function sawIt(words: string, by: string): string {
  const said = /“[^”]+”/.exec(words)?.[0];
  return said ? `${by} heard ${said}` : `${by} saw it: ${words}`;
}
