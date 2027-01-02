// How a night's gone, in numbers (docs/design-round/guests-shape.md, "Fifteen people"): what your answers came to by what you put on them and by
// what they were about, what's still riding, and the night's turns in the order they happened. Everything's worked out from the same list as the
// points (call-points.ts). Pure.
import { ledgerOf, type NightRow, type PointCall } from "../lib/sports/call-points";
import { quickOf } from "../lib/sports/quick";
import { standings, YOU, type Asked } from "./alone";

export interface Tally {
  name: string;
  right: number;
  of: number;
  points: number;
}
/** What a question's about, as somebody would say it. */
export function kindOfAsk(a: Asked): string {
  const w = a.q.make.part?.asks;
  const quick = quickOf(w);
  if (quick) return { score: "Who scores", player: "Players", drive: quick.sport.breaks ? "What happens next" : "The next drive" }[quick.sport.about(quick.a)];
  if (w?.kind === "total" && !w.of) return "Points in all";
  if (w?.kind === "total" || w?.kind === "more") return "Players";
  return "Who scores";
}
const add = (m: Map<string, Tally>, name: string, won: boolean, points: number) => {
  const t = m.get(name) ?? { name, right: 0, of: 0, points: 0 };
  m.set(name, { name, right: t.right + Number(won), of: t.of + 1, points: t.points + points });
};
/** How much was on one, in the four there's a line for: chips add up, so there's an amount for every five from 5 to 80. */
const SIZES = [[10, "5 or 10"], [20, "15 or 20"], [40, "25 to 40"], [Infinity, "More than 40"]] as const;
const sizeOf = (bet: number) => SIZES.find(([to]) => bet <= to)![1];
/** Your settled answers, by what was on them and by what they were about; and what's on the ones still open. */
export function recordOf(calls: PointCall[], asked: Asked[]): { stakes: Tally[]; kinds: Tally[]; riding: number; open: number } {
  const [stakes, kinds] = [new Map<string, Tally>(), new Map<string, Tally>()];
  let [riding, open] = [0, 0];
  for (const [i, b] of ledgerOf(calls, YOU).bets) {
    if (b.came == null) {
      riding += b.bet;
      open++;
    }
    if (b.came !== "won" && b.came !== "lost") continue;
    const points = b.came === "won" ? b.win : -b.bet;
    add(stakes, sizeOf(b.bet), b.came === "won", points);
    add(kinds, kindOfAsk(asked[i]), b.came === "won", points);
  }
  const size = (t: Tally) => SIZES.findIndex(([, name]) => name === t.name);
  return { stakes: [...stakes.values()].sort((a, b) => size(b) - size(a)), kinds: [...kinds.values()].sort((a, b) => b.of - a.of), riding, open };
}

/** The list as it was at a moment: what was settled after it still open. */
const asAt = (calls: PointCall[], t: number) => calls.map((c) => ((c.settled ?? Infinity) <= t ? c : { ...c, right: null, off: false, settled: null }));
const times = (calls: PointCall[]) => [...new Set(calls.flatMap((c) => (c.settled != null && (c.right || c.off) ? [c.settled] : [])))].sort((a, b) => a - b);

export interface Turn {
  bank: number;
  /** The middle one of everybody else. */
  mid: number;
  /** Whoever was in front. */
  top: number;
  place: number | null;
  /** What it did for you: null where nothing of yours was in it. */
  right: boolean | null;
}
/** The night as it happened: your points and your place each time something was settled, in that order and no other. */
export function turnsOf(calls: PointCall[], others: { id: string; name: string }[]): Turn[] {
  let was = 200;
  return times(calls).map((t) => {
    const then = asAt(calls, t);
    const rows = standings(then, others);
    const you = rows.find((r) => r.you)!;
    const banks = rows.filter((r) => !r.you && r.bank != null).map((r) => r.bank!).sort((a, b) => a - b);
    const bank = you.bank ?? was;
    const mine = calls.some((c) => c.settled === t && !c.off && c.answers.some((a) => a.you));
    const turn = { bank, mid: banks[Math.floor(banks.length / 2)] ?? 200, top: Math.max(bank, ...banks), place: you.place, right: mine && bank !== was ? bank > was : null };
    was = bank;
    return turn;
  });
}
/** How many places each has gone up (or down) since the last thing that was settled. */
export function movedOf(calls: PointCall[], others: { id: string; name: string }[], now: NightRow[]): Map<string, number> {
  const last = times(calls).at(-1);
  if (last == null) return new Map();
  const before = new Map(standings(asAt(calls, last - 1), others).map((r) => [r.who, r.place]));
  return new Map(now.flatMap((r) => ((b) => (b != null && r.place != null && b !== r.place ? [[r.who, b - r.place] as [string, number]] : []))(before.get(r.who))));
}
/** Everything somebody's said that's settled, the newest first: which it was, what they said and what it did. */
export function saidBy(calls: PointCall[], who: string): { i: number; answer: string; points: number; right: boolean }[] {
  const { bets } = ledgerOf(calls, who);
  return calls
    .flatMap((c, i) => {
      const a = c.answers.find((x) => x.who === who);
      const b = bets.get(i);
      return a && c.right && !c.off ? [{ i, answer: a.answer, right: c.right.includes(a.answer), points: !b ? 0 : b.came === "won" ? b.win : -b.bet, t: c.settled ?? 0 }] : [];
    })
    .sort((a, b) => b.t - a.t);
}
