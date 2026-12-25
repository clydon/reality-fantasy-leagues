import type { LineNote, Why } from "./scoring-page";
import { POINTS_NAMES, type SetSaid } from "./scoring-worth";

// The Scoring page's words (docs/design-round/scoring-spec.md): a number as a person writes it, and why a line of a receipt isn't a
// moment's own points. Plain data in, words out: the page draws them (show/scoring-page.tsx), the tests read them.

/** "+3½", "−½", "0", "+2.6": halves as a person writes them. */
export const pts = (n: number, sign = true): string => {
  const a = Math.abs(Math.round(n * 100) / 100);
  return `${n < 0 && a ? "−" : sign && n > 0 && a ? "+" : ""}${a % 1 === 0.5 ? `${Math.floor(a) || ""}½` : a}`;
};
/** "×2", "×½". */
export const timesSay = (n: number) => `×${pts(n, false)}`;
const by = timesSay;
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
/** What a run of the smallest says on its fold, what pays and what costs alike: "4 more, +½ each". */
export function moreWords(worths: number[]): string {
  return `${worths.length} more, ${worths.every((w) => w === worths[0]) ? pts(worths[0]) : "less than 1"} each`;
}
/** Which moments show, and which small ones wait behind a fold: everything worth 1 or more shows, and the rest fold together, never some
 *  of what's worth the same; a list of `few` or less folds nothing. */
export function folded<T extends { points: number }>(list: T[], few = 7): { shown: T[]; small: T[] } {
  const small = list.filter((m) => Math.abs(m.points) < 1);
  return list.length > few && small.length > 1 && small.length < list.length ? { shown: list.filter((m) => Math.abs(m.points) >= 1), small } : { shown: list, small: [] };
}

/** The page's order: what pays most first, and within one worth what's happened most (the show's own order till something has). */
export function ordered<T extends { points: number; did: [number, string[]][] }>(moments: T[]): T[] {
  const n = (m: T) => m.did.reduce((t, [, ids]) => t + ids.length, 0);
  return moments.map((m, i) => ({ m, i })).sort((a, b) => b.m.points - a.m.points || n(b.m) - n(a.m) || a.i - b.i).map(({ m }) => m);
}

// ---------- changing them (release 2) ----------

/** "1st", "2nd", "11th". */
export const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const things = (n: number) => (n === 1 ? "1 thing" : `${n} things`);
/** What a change of points does that no other setting of a game does, said where the others say "From Episode 8", and with its Undo. */
export const countsAgain = (part: string) => `Counts every ${part.toLowerCase()} again`;

/** How many of a game's numbers differ from the usual ones: never "changed", where nobody may have changed them. */
export const differ = (n: number) => `${n} ${n === 1 ? "differs" : "differ"} from ${POINTS_NAMES.show}`;

/** What a change was, in Recent changes. */
export function savedLine(o: { set: SetSaid; things: number; scored: boolean }): string {
  const s = o.set;
  const what = !s ? `Changed what ${things(o.things)} ${o.things === 1 ? "is" : "are"} worth` : "name" in s ? `Put the points on “${s.name}”` : s.to === "show" ? `Went back to ${POINTS_NAMES.show}` : s.to === "nominus" ? "Stopped anything costing points" : "Cleared the points and picked what scores";
  return `${what}${o.scored ? ". Every episode was counted again" : ""}`;
}
/** What it did to one thing: "Won Immunity is +3 now, not +2". */
const thingLine = (x: { label: string; from: number; to: number }) => `${x.label}: ${pts(x.to)} now, was ${pts(x.from)}`;
/**
 * Everybody else in the game is told once: who, what, and what it did to their own season as far as they've watched. `labels`: what
 * changed that they may know of, the biggest first; `hidden`: how many more there are.
 */
export function changedNotice(o: { who: string; game: string; label: string; set: SetSaid; things: { label: string; from: number; to: number }[]; hidden: number; total: { was: number; now: number } | null; scored: boolean }): { title: string; body: string } {
  const s = o.set;
  const n = o.things.length + o.hidden;
  const what =
    s && "name" in s
      ? `They’re “${s.name}” now.`
      : s?.to === "show"
        ? `They’re on ${POINTS_NAMES.show} again.`
        : s?.to === "nominus"
          ? "Nothing costs points now."
          : o.things.length && n <= 2 && !o.hidden
            ? `${o.things.map(thingLine).join(". ")}.`
            : `${things(n)} ${n === 1 ? "is" : "are"} worth something else now.`;
  const yours = !o.scored ? "" : ` Every episode was counted again${o.total ? (o.total.now === o.total.was ? ", and your points are the same" : `: you’ve ${pts(o.total.now, false)}, not ${pts(o.total.was, false)}`) : ""}.`;
  return { title: `${o.who} changed the points in ${o.game}`, body: `${o.label} · ${what}${yours}` };
}
/** It was taken back after they'd been told. */
export const backNotice = (o: { game: string; label: string; total: number | null }) => ({ title: `The points in ${o.game} are back as they were`, body: `${o.label} · The change was undone.${o.total !== null ? ` You’ve ${pts(o.total, false)}.` : ""}` });
