import type { LineNote, Why } from "./scoring-page";

// The Scoring page's words (docs/design-round/scoring-spec.md): a number as a person writes it, and why a line of a receipt isn't a
// moment's own points. Plain data in, words out: the page draws them (show/scoring-page.tsx), the tests read them.

/** "+3½", "−½", "0", "+2.6": halves as a person writes them. */
export const pts = (n: number, sign = true): string => {
  const a = Math.abs(Math.round(n * 100) / 100);
  return `${n < 0 && a ? "−" : sign && n > 0 && a ? "+" : ""}${a % 1 === 0.5 ? `${Math.floor(a) || ""}½` : a}`;
};
/** "×2", "×½". */
const by = (n: number) => `×${pts(n, false)}`;
const TIMES: Record<number, string> = { 2: "Double points", 3: "Triple points", 0.5: "Half points", 0: "No points" };

/** Why a line of its own is there: "Captain, ×2", "Double points this episode". */
export function whyWords(w: Why, episode: string): string {
  const e = episode.toLowerCase();
  if (w.k === "captain") return `Captain, ${by(w.times)}`;
  if (w.k === "night") return w.name && w.name !== TIMES[w.times] ? `${w.name}, ${by(w.times)}` : TIMES[w.times] ? `${TIMES[w.times]} this ${e}` : `Points ${by(w.times)} this ${e}`;
  if (w.k === "joined") return `${{ draft: "Drafted", replacement: "Picked up later", swap: "Swapped in" }[w.how]}, ${by(w.times)}`;
  if (w.k === "bets") return "Side bets";
  return "Told once they’ve left";
}
/** What's odd about a moment's own line, under it. */
export function noteWords(n: LineNote, nameOf: (id: string) => string): string {
  if (n.k === "once") return "Counts once";
  if (n.k === "counted") return `Already counted for ${nameOf(n.by)}`;
  return `${n.name}, ${by(n.times)}`;
}
/** What a run of the smallest says on its fold: "4 more, worth +½", "5 more, −½ each". */
export function moreWords(worths: number[], costs: boolean): string {
  const one = worths.every((w) => w === worths[0]);
  if (costs) return `${worths.length} more${one ? `, ${pts(worths[0])}${worths.length > 1 ? " each" : ""}` : ", less than 1 each"}`;
  return `${worths.length} more, worth ${one ? pts(worths[0]) : "less than 1"}`;
}
/** Which moments show, and which small ones wait behind a fold: everything worth 1 or more shows, and the rest fold together, never some
 *  of what's worth the same; a list of `few` or less folds nothing. */
export function folded<T extends { points: number }>(list: T[], few = 7): { shown: T[]; small: T[] } {
  const small = list.filter((m) => Math.abs(m.points) < 1);
  return list.length > few && small.length > 1 && small.length < list.length ? { shown: list.filter((m) => Math.abs(m.points) >= 1), small } : { shown: list, small: [] };
}
