// Take a sip as one list for the episode (docs/design-round/take-a-sip-list-spec.md): what goes on it, from the bank the app has already (src/lib/game/sip:
// the kinds' lists, and a show's own moments with how often they've come). Pure: tests/sip-lab.test.js.
import { fnvUnit } from "@/lib/game/fnv.js";
import { shuffled as inOrder } from "@/lib/game/sip/shuffle";
import type { SipCard } from "@/lib/game/sip/own";

/** (A seed's last letter hardly moves that order, so the next list would be this one again: the whole seed goes in as a number.) */
const shuffled = <T>(l: readonly T[], seed: string) => inOrder(l, String(fnvUnit(`${seed}:list`)));

export interface Line {
  words: string;
  /** About once a night, if that: it's in the foot, worth the whole glass. */
  rare?: true;
  own?: true;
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

/** A list: the show's own first, what comes the most at the top, and one rare one. The same seed, the same list. `not`: what's been on already, last. */
export function listOf(bank: readonly SipCard[], o: { seed: string; not?: readonly string[] }): Line[] {
  const not = new Set(o.not ?? []);
  const fits = shuffled(bank, o.seed).filter((c) => short(c.words).length <= LINE_MOST);
  const fresh = [...fits.filter((c) => !not.has(short(c.words))), ...fits.filter((c) => not.has(short(c.words)))];
  const out: SipCard[] = [];
  const spoken = (c: SipCard) => /“/.test(c.words);
  const take = (from: SipCard[], most: number) => {
    for (const c of from) {
      if (out.length >= most) return;
      if (out.includes(c) || (c.about && out.some((x) => x.about === c.about)) || (spoken(c) && out.filter(spoken).length >= SPOKEN)) continue;
      out.push(c);
    }
  };
  // The rare one first, and it's the only one about what it's about: a kick that misses at the foot, and no field goal over it.
  const rare = [...fresh.filter((c) => c.own), ...fresh].find((c) => c.n === 1 && !spoken(c));
  const often = fresh.filter((c) => c.n >= 2 && !(c.about && c.about === rare?.about));
  take(often.filter((c) => c.own), 2);
  take(often.filter((c) => c.near), out.length + 2);
  // (At least half of it comes all the time: a list nothing on happens is no list.)
  take(often.filter((c) => c.n >= 4), USUAL - 1);
  take(often, USUAL);
  const usual = [...out].sort((a, b) => b.n - a.n);
  return [...usual.map((c): Line => ({ words: short(c.words), ...(c.own ? { own: true as const } : {}) })), ...(rare ? [{ words: short(rare.words), rare: true as const }] : [])];
}

/** What could go in a line's place: as rare as it was, and not on the list. */
export function others(bank: readonly SipCard[], list: readonly Line[], line: Line, seed: string, most = 6): string[] {
  const on = new Set(list.map((l) => l.words));
  return shuffled(bank, `${seed}:${line.words}`)
    .filter((c) => (line.rare ? c.n === 1 : c.n >= 2) && short(c.words).length <= LINE_MOST && !on.has(short(c.words)))
    .map((c) => short(c.words))
    .slice(0, most);
}
