// What happened, in the two or three words the table's tag has room for (table.tsx): the number it came to, or the score it was and when. The sentence is under it (call-view.ts resultOf).
import type { CallView, Standing } from "@/lib/sports/call-view";
import type { Play } from "@/lib/sports/sport";

const ORDER = ["", "1st", "2nd", "3rd", "4th"];

export function factOf(plays: Play[], v: CallView, s: Standing, off: boolean, calledOff = false): string {
  if (off) return calledOff ? "Called off" : "Counts for nobody";
  if (s.both) return [...s.both].sort((a, b) => b - a).join(" to ");
  if (v.track && s.now != null) {
    // "34 yards": which kind is in the question.
    const unit = v.track.unit.split(" ").pop()!;
    return `${s.now} ${s.now === 1 ? unit.replace(/s$/, "") : unit}`;
  }
  const p = s.at == null ? null : plays.find((x) => x.at && Date.parse(x.at) === s.at);
  if (!p) return "";
  if (/^end/.test(p.kind)) return p.period === 2 ? "Halftime" : p.period > 4 ? "" : `End of the ${ORDER[p.period]}`;
  const what = /touchdown/i.test(`${p.kind} ${p.text}`) ? "Touchdown" : /field.?goal/i.test(p.kind) && /good/i.test(p.text) ? "Field goal" : /interception/i.test(p.kind) ? "Interception" : "";
  return [what, p.clock].filter(Boolean).join(", ");
}
