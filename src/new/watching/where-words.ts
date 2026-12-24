// What moving where you are does, said before it's saved (docs/design-round/looks-show.md, 4). Pure: tests/where-words.test.js.

/** "Episode 7", "Episodes 7 and 8", "Episodes 7 to 12"; by name where they have names ("Chiefs at Bills"). */
export function runName(from: number, to: number, w: { one: (n: number) => string; many: string; named: boolean }): string {
  if (from === to) return w.one(from);
  if (w.named) return `${w.one(from)} ${to - from === 1 ? "and" : "to"} ${w.one(to)}`;
  return `${w.many} ${from} ${to - from === 1 ? "and" : "to"} ${to}`;
}

/** The line under the move. `plays`: your games here come up with it, an episode at a time. */
export function whereChange(from: number, to: number, w: { one: (n: number) => string; many: string; named: boolean; plays: boolean }): string {
  if (to === from) return "";
  if (to < from) return to === 0 ? "Hides every one of them again." : `Hides ${runName(to + 1, from, w)} again.`;
  const run = runName(from + 1, to, w);
  if (w.plays) return to - from === 1 ? `Shows ${run}’s results, in all your games.` : `Shows the results of ${run}, one at a time, in all your games.`;
  return `Shows you ${run}: what happened, the stats, what was said.`;
}
