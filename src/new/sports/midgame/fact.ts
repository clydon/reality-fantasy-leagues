// What happened, in the two or three words the table's tag has room for (table.tsx): the number it came to, or the score it was and when. The sentence is under it (call-view.ts resultOf).
import type { CallView, Standing } from "@/lib/sports/call-view";
import type { OffWhy } from "@/lib/sports/call-fair";
import type { Play } from "@/lib/sports/sport";

const ORDER = ["", "1st", "2nd", "3rd", "4th"];

export function factOf(plays: Play[], v: CallView, s: Standing, off: boolean, calledOff = false, said?: (p: Play) => string): string {
  if (off) return calledOff ? "Called off" : "Counts for nobody";
  if (s.both) return [...s.both].sort((a, b) => b - a).join(" to ");
  if (v.track && s.now != null) {
    // "34 yards": which kind is in the question.
    const unit = v.track.unit.split(" ").pop()!;
    return `${s.now} ${s.now === 1 ? unit.replace(/s$/, "") : unit}`;
  }
  const then = (x: Play) => !!x.at && Date.parse(x.at) === s.at;
  // (A sport's own: the last that second. A face-off with a second left and the period's end are written down at the same one.)
  const p = s.at == null ? null : said ? plays.findLast(then) : plays.find(then);
  if (!p) return "";
  if (said) return said(p);
  if (/^end/.test(p.kind)) return p.period === 2 ? "Halftime" : p.period > 4 ? "" : `End of the ${ORDER[p.period]}`;
  const what = /touchdown/i.test(`${p.kind} ${p.text}`) ? "Touchdown" : /field.?goal/i.test(p.kind) && /good/i.test(p.text) ? "Field goal" : /interception/i.test(p.kind) ? "Interception" : "";
  return [what, p.clock].filter(Boolean).join(", ");
}

/** Why one was called off, in a few words: what happened, and nothing about points (whoever draws it says whose came back). `who`: the surname of whoever's hurt; `team`: whose drive it was to
 *  be; `snap`: whether what begins a play there is a snap. Null where it wasn't, and only counts for nobody. */
export const whyWords = (why: OffWhy | undefined, o: { who?: string | null; team?: string | null; snap: boolean }): string | null =>
  why === "hurt" ? `${o.who ?? "He"}\u2019s hurt` : why === "back" ? "The play before it was taken back" : why === "none" ? `The ${o.team ?? "other side"} never got the ball` : why === "late" ? `${o.snap ? "The ball was snapped" : "Play started again"} before anybody could answer` : null;
/** And that nobody's lost anything by it, which is the first thing anybody wonders. `bet`: what was yours on it. */
export const backWords = (bet: number | null | undefined): string => (bet ? `Everybody\u2019s chips go back, your ${bet} too` : "Everybody\u2019s chips go back");
