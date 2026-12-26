import { viewOf } from "../lib/sports/call-view";
import type { Alone } from "./alone";
import { cameOf } from "./game";
import type { Shot } from "./podium";

/** The one you had that fewest would have: what came of it, what you'd said and at what chance, and how many of the others had it too. */
export function longest(g: Alone, now: number): (Shot & { id: string; others: number }) | null {
  const calls = g.calls(now);
  const of = calls.flatMap((c, k) => {
    const mine = c.answers.find((x) => x.you);
    return mine && !c.off && c.right?.includes(mine.answer) ? [{ k, pc: c.odds?.[mine.answer] ?? 50, others: c.answers.filter((x) => !x.you && c.right!.includes(x.answer)).length }] : [];
  });
  const best = of.sort((a, b) => a.pc - b.pc || a.others - b.others)[0];
  if (!best) return null;
  const a = g.saved.asked[best.k];
  const v = viewOf(a.q.make, a.q.at, g.plays, g.facts.sides, g.facts.people);
  const won = g.betOn(a, now);
  return { id: a.q.id, what: cameOf(g, a, v, now).what, said: v.answers.find((z) => z.value === a.mine!.answer)?.label ?? "", pc: Math.round(best.pc), win: won?.bet ? won.win : 0, others: best.others };
}
