// Where the words over a season's line stand (block.tsx Line): which one's next, and what counts double. What's at its end, whoever plays for it and the trophy, takes the room over the
// bars before it; a word that would run into that, or into another, goes under its own bars instead. Worked out at the narrowest the line's ever drawn (a phone of 320), so it's the same line
// on every phone. Nothing is ever left out for want of room.

/** The line on a phone of 320, in pixels. */
export const NARROWEST = 260;
/** How big the next one's number is, and what's said of the ones that count double. */
export const SIZES = { next: 19, times: 15 };
/** Half of a word, in the app's narrow figures, with the room it wants beside it. */
export const halfOf = (text: string, size: number) => text.length * size * 0.24 + 2.5;

export interface LineWord {
  text: string;
  size: number;
  /** The bars it's about, first and last: it stands at the middle of them. */
  from: number;
  to: number;
  under: boolean;
  /** How far from that middle, in pixels, where it had to make room under the line. */
  off: number;
}
export type LineTimes = { at: number; /** The last of a run of them. */ to?: number; says: string };

export function lineWords({ total, next, last, end, times }: { total: number; next: number; last: number; /** How wide what's at its end is; 0: nothing is. */ end: number; times: LineTimes[] }): LineWord[] {
  const bar = NARROWEST / total;
  const mid = (n: number) => (n - 0.5) * bar;
  // (The way the line draws it: to the left of its last bar late in the season, to the right of it near the start.)
  const left = last > total / 2 ? last * bar - end : last < 4 ? (last - 1) * bar : mid(last) - end / 2;
  type Took = { from: number; to: number; word?: LineWord };
  const over: Took[] = end ? [{ from: left, to: left + end }] : [];
  const under: Took[] = [];
  const free = (row: Took[], x: number, half: number, but?: Took) => row.every((t) => t === but || x + half <= t.from || x - half >= t.to);
  const words: LineWord[] = [];
  const put = (text: string, size: number, from: number, to: number) => {
    const at = mid((from + to) / 2);
    const half = halfOf(text, size);
    const word: LineWord = { text, size, from, to, under: !free(over, at, half), off: 0 };
    let x = at;
    if (word.under) {
      // Two about the same one stand side by side in the middle of it; any other takes the nearest room there is.
      const beside = under.find((t) => t.word?.from === from && t.word.to === to && !t.word.off);
      const its = beside ? (beside.to - beside.from) / 2 : 0;
      if (beside?.word && free(under, at - its, half, beside) && free(under, at + half, its, beside)) {
        x = at - its;
        Object.assign(beside, { from: at + half - its, to: at + half + its });
        beside.word.off = Math.round(half);
      } else x = Array.from({ length: NARROWEST }, (_, i) => at + (i % 2 ? -1 : 1) * Math.ceil(i / 2)).find((v) => (v === at || (v >= half && v <= NARROWEST - half)) && free(under, v, half)) ?? at;
    }
    word.off = Math.round(x - at);
    (word.under ? under : over).push({ from: x - half, to: x + half, word });
    words.push(word);
  };
  // What's last says its own beside the trophy. Neighbours that would run together are said once, for the run of them.
  const stop = end ? last - 1 : last;
  const says = new Map<number, string>();
  for (const t of times) for (let n = t.at; n <= Math.min(t.to ?? t.at, stop); n++) says.set(n, t.says);
  const runs: { from: number; to: number; says: string }[] = [];
  for (const [n, text] of [...says].sort(([a], [z]) => a - z)) {
    const was = runs[runs.length - 1];
    const one = times.some((t) => t.to && n > t.at && n <= t.to);
    if (was && was.to === n - 1 && was.says === text && (one || bar < 2 * halfOf(text, SIZES.times))) was.to = n;
    else runs.push({ from: n, to: n, says: text });
  }
  for (const r of runs) put(r.says, SIZES.times, r.from, r.to);
  if (next >= 1 && next <= last) put(String(next), SIZES.next, next, next);
  return words;
}
