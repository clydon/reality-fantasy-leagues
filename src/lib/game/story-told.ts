import { fold } from "./formats/cast-listed.js";
import { firstNamed, namesIn, sentencesOf, type Named } from "./recap-text";

// What a story's write-ups say of each of its people (docs/PLAN-story-games.md, "What a story keeps of its people"): the sentences that name them, by episode. Worked out from what's there
// already, so a character's page has words where it had numbers nobody could vouch for. Pure (tests/story-told.test.js); whoever reads it is handed only the episodes they've seen.

/** A sentence or two of an episode's write-up, and who's named in it (by their place in the season's people). */
export interface Told {
  ep: number;
  words: string;
  who: number[];
}

/** A sentence that opens on somebody it doesn't name says nothing without the one before it ("She tells Carmen the truth"). */
const LEANS = /^["“'‘(]?(?:he|she|they|it|his|her|their|hers|theirs|him|them|both|this|that|these|those|there|then|so|but|and|instead|afterwards?|later|meanwhile)\b/i;
/** What stands before a name and is nobody's by itself: "The" opens a sentence as well as "The Porter", and there's more than one Mrs. in most stories. */
const BEFORE = /^(?:the|dr|doctor|prof|professor|mr|mrs|ms|miss|sir|lord|lady|king|queen|prince|princess|captain|chief|detective|officer|agent|nurse|father|mother|sister|brother|aunt|uncle|old|young|little|big)$/;
/** As many as stand together: past that it's the write-up again. */
const MOST = 3;

/** Everybody a line names, in the order it names them: by their whole name, what the show calls them, or a name only one of them has. A family by its name ("the Dursleys") is everybody in it. */
export function everyNamed(line: string, cast: Named[], known: Set<string> = new Set()): number[] {
  const out = new Set<number>();
  const starts = [...line.matchAll(/(?<![\p{L}\p{N}'’])\p{Lu}[\p{L}\p{N}'’.-]*/gu)];
  let from = 0;
  for (const m of starts) {
    if (m.index < from) continue;
    const word = fold(m[0]);
    if (/s$/.test(word)) {
      const family = cast.flatMap((c, i) => (word === `${fold(c.name).split(" ").at(-1)}s` && fold(c.name).includes(" ") ? [i] : []));
      if (family.length && /\bthe\s+$/i.test(line.slice(0, m.index))) {
        family.forEach((i) => out.add(i));
        continue;
      }
    }
    // (Only somebody named right here: anybody further on is met at their own word, whatever name before them is nobody's for certain.)
    const hit = firstNamed(line.slice(m.index), cast, known);
    if (!hit || hit === "unsure" || hit.at !== 0 || BEFORE.test(fold(hit.said))) continue;
    out.add(cast.findIndex((c) => c.name === hit.name));
    from = m.index + hit.said.length;
  }
  return [...out];
}

/** Each episode's write-up in the pieces that name somebody, first to last. `rows`: only the episodes they've seen. */
export function toldOf(rows: { ep: number; words: string }[], cast: Named[]): Told[] {
  const known = namesIn(rows.map((r) => r.words));
  return [...rows]
    .sort((a, b) => a.ep - b.ep)
    .flatMap(({ ep, words }) => {
      const pieces: { said: string[]; who: number[] }[] = [];
      for (const s of sentencesOf(words)) {
        const who = everyNamed(s, cast, known);
        const last = pieces.at(-1);
        if (last && LEANS.test(s) && last.said.length < MOST) {
          last.said.push(s);
          last.who = [...new Set([...last.who, ...who])];
        } else pieces.push({ said: [s], who });
      }
      return pieces.filter((p) => p.who.length).map((p): Told => ({ ep, words: p.said.join(" "), who: p.who }));
    });
}
