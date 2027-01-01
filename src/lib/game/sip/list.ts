// Take a sip (docs/design-round/take-a-sip-list-spec.md): one list on the table for the night. Six things that happen a lot, a sip each; one that hardly ever does, the whole glass. Nobody's named,
// nothing's counted, and it's made before it starts from what usually happens (the kinds' lists and a show's own moments: lists.ts, own.ts). Pure: the server (lib/server/sip.ts), the page
// (src/new/sip) and tests/sip.test.js all read it here.
import { fnvUnit } from "@/lib/game/fnv.js";
import { shuffled as inOrder } from "./shuffle";
import type { SipCard } from "./own";

/** (A seed's last letter hardly moves that order, so the next list would be this one again: the whole seed goes in as a number.) */
const shuffled = <T>(l: readonly T[], seed: string) => inOrder(l, String(fnvUnit(`${seed}:list`)));

export interface Line {
  words: string;
  /** It hardly ever comes: at the foot, worth the whole glass. */
  rare?: true;
}
/** Six that come and one that hardly does: seven is what's taken in at a glance, and it's what fits a phone in letters you can read from a couch. */
export const USUAL = 6;
/** The longest that fits one line at the list's size. */
export const LINE_MOST = 26;
/** People saying a word, at most: a list of things to see, with a couple to listen for. */
const SPOKEN = 2;

/** As it's read off a table: “Honestly” is somebody saying it, and nobody needs telling. */
export const short = (words: string): string => {
  const said = /^Somebody says “([^”]+)”$/.exec(words);
  return said ? `“${said[1][0].toUpperCase()}${said[1].slice(1)}”` : words;
};
const spoken = (c: { words: string }) => /“/.test(c.words);
const fitting = (bank: readonly SipCard[]) => bank.filter((c) => short(c.words).length <= LINE_MOST);
/** How often the seldomest comes: once or so, but for a long night, which has twice of everything, and a sport we've only the general list for. */
const seldom = (fits: readonly SipCard[]) => Math.min(...fits.filter((c) => !spoken(c)).map((c) => c.n));

/** A list: the show's own first, what comes the most at the top, and one rare one. The same seed, the same list. `not`: what's been on already, last. */
export function listOf(bank: readonly SipCard[], o: { seed: string; not?: readonly string[] }): Line[] {
  const not = new Set(o.not ?? []);
  const fits = shuffled(bank, o.seed).filter((c) => short(c.words).length <= LINE_MOST);
  const fresh = [...fits.filter((c) => !not.has(short(c.words))), ...fits.filter((c) => not.has(short(c.words)))];
  const least = seldom(fits);
  const out: SipCard[] = [];
  const take = (from: SipCard[], most: number) => {
    for (const c of from) {
      if (out.length >= most) return;
      if (out.includes(c) || (c.about && out.some((x) => x.about === c.about)) || (spoken(c) && out.filter(spoken).length >= SPOKEN)) continue;
      out.push(c);
    }
  };
  // The rare one first, and it's the only one about what it's about: a kick that misses at the foot, and no field goal over it.
  const rare = [...fresh.filter((c) => c.own), ...fresh].find((c) => c.n === least && !spoken(c));
  const often = fresh.filter((c) => c.n > least && !(c.about && c.about === rare?.about));
  take(often.filter((c) => c.own), 2);
  take(often.filter((c) => c.near), out.length + 2);
  // (At least half of it comes all the time: a list nothing on happens is no list. After that what was just there is last, so a new list looks like one.)
  const late = often.filter((c) => !not.has(short(c.words)));
  take(late.filter((c) => c.n >= 4), USUAL - 1);
  const busy = out.filter((c) => c.n >= 4).length;
  take(often.filter((c) => c.n >= 4), Math.min(USUAL - 1, out.length + Math.max(0, USUAL / 2 - busy)));
  take(late, USUAL);
  take(often, USUAL);
  const usual = [...out].sort((a, b) => b.n - a.n);
  return [...usual.map((c): Line => ({ words: short(c.words) })), ...(rare ? [{ words: short(rare.words), rare: true as const }] : [])];
}

/** What could go in a line's place: about as common as it was, and not on the list. (Where there aren't enough as common, the nearest to it; for the one to finish on, whatever comes the
 *  least, and something seen.) */
export function others(bank: readonly SipCard[], list: readonly Line[], line: Line, seed: string, most = 5): string[] {
  const on = new Set(list.map((l) => l.words));
  const fits = fitting(bank);
  const least = seldom(fits);
  const of = (l: Line) => fits.find((c) => short(c.words) === l.words);
  const n = of(line)?.n ?? 4;
  const about = new Set(list.flatMap((l) => (l.words === line.words ? [] : (of(l)?.about ?? []))));
  return shuffled(fits, `${seed}:${line.words}`)
    .filter((c) => !on.has(short(c.words)) && !(c.about && about.has(c.about)) && !(line.rare && spoken(c)))
    .map((c, i) => ({ words: short(c.words), i, far: line.rare ? c.n : c.n === least ? 2 : Math.abs(c.n - n) <= 2 ? 0 : 1 }))
    .sort((a, b) => a.far - b.far || a.i - b.i)
    .map((c) => c.words)
    .slice(0, most);
}

/** What somebody typed, as it goes on the list. */
export const typedAs = (v: unknown): string => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

/** The list with one line another's, in its place; or why not. Null: that line isn't on it any more. */
export function swapped(list: readonly Line[], line: string, words: string): Line[] | string | null {
  const i = list.findIndex((l) => l.words === line);
  if (i < 0) return null;
  if (words.length < 2) return "Write what happens";
  if (words.length > LINE_MOST) return `Keep it to ${LINE_MOST} letters`;
  if (list.some((l, k) => k !== i && l.words.toLowerCase() === words.toLowerCase())) return "That one’s on it already";
  return list.map((l, k) => (k === i ? { ...l, words } : l));
}

/** A card of a night that was dealt before this was a list (sip_games.cards). `by`: somebody wrote it. */
export interface DealtCard {
  words: string;
  n: number | null;
  by?: string;
  off?: true;
}
/** That night as a list: what was out on the table, whatever somebody wrote first, and the rest of it new. */
export function fromDeal(cards: readonly DealtCard[], bank: readonly SipCard[], seed: string): Line[] {
  const now = cards.filter((c) => !c.off && typeof c.words === "string").map((c) => ({ words: short(c.words), n: c.n ?? 3, typed: c.n === null }));
  const kept = now.filter((c, i) => (c.typed || c.words.length <= LINE_MOST) && now.findIndex((x) => x.words === c.words) === i);
  const of = (words: string) => bank.find((c) => short(c.words) === words);
  const least = seldom(fitting(bank));
  const foot = kept.find((c) => !c.typed && c.n <= least && !spoken(c));
  const usual = [...kept.filter((c) => c.typed), ...kept.filter((c) => !c.typed)].filter((c) => c !== foot).slice(0, USUAL);
  const about = new Set([...usual, ...(foot ? [foot] : [])].flatMap((c) => of(c.words)?.about ?? []));
  const clear = bank.filter((c) => !(c.about && about.has(c.about)) && !kept.some((k) => k.words === short(c.words)));
  const fresh = listOf(clear, { seed });
  const all = [...usual, ...fresh.filter((l) => !l.rare).slice(0, USUAL - usual.length).map((l) => ({ words: l.words, n: of(l.words)?.n ?? 3 }))].sort((a, b) => b.n - a.n);
  const rare = foot?.words ?? fresh.find((l) => l.rare)?.words;
  return [...all.map((l): Line => ({ words: l.words })), ...(rare ? [{ words: rare, rare: true as const }] : [])];
}
