// Everybody a part of an episode put in order (the judges' scores, the order in at a Pit Stop), the best first, by the part's own rule (part-rules.ts
// BoardRule): for every page that shows it, the episode's board (record/moments.ts) and its reveal (server/reveal-night.ts). Pure;
// tests/episode-moments.test.js.
import type { BoardRule } from "./part-rules";

/** `n`: what they scored, or where they came; `place`: where that puts them, two level sharing it. */
export interface Ranked {
  name: string;
  n: number;
  place: number;
}
/** `said`: a night's results. Null where fewer than three are known: that's nobody's order yet. */
export function rankedBy(rule: BoardRule, said: readonly { name: string; type: string; n?: number | null }[]): Ranked[] | null {
  const told = said.filter((f) => f.type === rule.key).map((f) => [f.name, f.n ?? 1] as const);
  // (Somebody told twice keeps the first.)
  const of = new Map([...told].reverse());
  if (of.size < 3) return null;
  const better = (a: number, b: number) => (rule.kind === "score" ? a > b : a < b);
  return [...of].map(([name, n]) => ({ name, n, place: 1 + [...of.values()].filter((x) => better(x, n)).length })).sort((a, b) => a.place - b.place || a.name.localeCompare(b.name));
}
