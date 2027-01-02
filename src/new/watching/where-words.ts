import { nightWords } from "@/lib/game/show-words";

// What moving where you are does, said before it's saved, and how far everybody else has got (docs/design-round/looks-show.md, 4; the drawing of
// 2026-12-25: board-lab/where-everyone.tsx on `game-board`). Pure: tests/where-words.test.js.

/** What the show calls its episodes: `one` by its name aloud ("Episode 7", "Chiefs at Bills"), `many` ("Episodes"), and whether they have names. */
export interface Runs {
  one: (n: number) => string;
  many: string;
  named: boolean;
}

/** "Episode 7", "Episodes 7 and 8", "Episodes 7 to 12"; of ones with names, how many: "3 games". */
export function runName(from: number, to: number, w: Runs): string {
  if (from === to) return w.one(from);
  if (w.named) return `${to - from + 1} ${w.many.toLowerCase()}`;
  return `${w.many} ${from} ${to - from === 1 ? "and" : "to"} ${to}`;
}

/** On the button that does it. `plays`: your games here come up with it, an episode at a time, in the reveal. `night`: it's one night, with no number to say. */
export function whereChange(from: number, to: number, w: Runs & { plays: boolean; night?: boolean }): string {
  if (to === from) return "";
  if (w.night && !w.plays) return to > from ? "Shows who won" : "Hides who won again";
  if (w.plays) return to - from === 1 ? "Its reveal is next" : "Their reveals are next";
  if (to > from) return `Shows ${runName(from + 1, to, w)}`;
  return to === 0 && from > 1 ? `Hides all ${from} again` : `Hides ${runName(to + 1, from, w)} again`;
}

/** Somebody else, by what they've still to watch: never "2 behind" (nobody's late). */
export const farWords = (seen: number, aired: number, night = false): string => (night ? (aired ? nightWords(seen) : "") : seen <= 0 ? "Not started" : seen >= aired ? "All caught up" : `${aired - seen} to watch`);
