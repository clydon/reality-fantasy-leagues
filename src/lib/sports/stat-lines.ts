import type { Spec } from "../game/game-board";
import { defaultsFor, sportOf } from "./index";

// Everything a sport's game could pay for, a line each, where each number's changed (the block's Points, for a game nobody's made yet: src/new/start/board.tsx). Its stats, by the part of the
// game they're in; and where a sport pays by place, by position or by how long a match was, each of those. What's on the block itself is points-glance.ts's. Nothing here is one sport's.
//
// A line's `id` says where its number is: "RTD"; "byPlace/POS/4-10"; "byPosition/G/GK"; "byFormat/5/GW". `lineTap` is the same as the catalogue's control takes it (start-gallery stats.points).

export interface StatLine {
  id: string;
  /** What it's under: "Rushing", "Where they finish". */
  of: string;
  says: string;
  /** 0: it pays nothing. */
  v: number;
  /** Counted by the many, so it's worth a point for so many of them ("1 per 25"). */
  fine: boolean;
}
type Table = Record<string, number>;
const cap = (w: string) => (w ? w[0].toUpperCase() + w.slice(1) : w);
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
/** The parts of a box score that say nothing by themselves. */
const PARTS: Record<string, string> = { box: "Box score", plays: "Plays", result: "The result", draw: "How far they get", playing: "Playing" };
const LONG = /yard|minute|second|foot|feet|strike|metre|meter/i;

/** Every line there could be, in the sport's own order; none for a game that isn't scored by its stats, or that's won stat by stat. */
export function statLines(league: string, score: Spec): StatLine[] {
  const sport = sportOf(league);
  if (!sport || score?.by !== "stats" || Array.isArray(score.categories)) return [];
  const usual = (defaultsFor(sport.id, league.split("/")[1])?.scoring as { points?: Table } | undefined)?.points ?? {};
  const [points, byPosition, byPlace, byFormat] = [score.points ?? {}, score.byPosition ?? {}, score.byPlace ?? {}, score.byFormat ?? {}] as [Table, Record<string, Table>, Record<string, Table>, Record<string, Table>];
  const known = new Map(sport.stats.map((x) => [x.key, x]));
  const part = (key: string) => { const g = known.get(key)?.group ?? ""; return PARTS[g] ?? cap(g.replace(/-/g, " ")); };
  const fine = (key: string) => (Math.abs(usual[key] ?? 0) > 0 && Math.abs(usual[key]) <= 0.2) || LONG.test(known.get(key)?.noun ?? "");
  const group = (key: string) => sport.groups.find((g) => g.key === key)?.label ?? key;
  const out: StatLine[] = [];
  // Where they finish first: it's what a field's sport pays for most.
  for (const [key, table] of Object.entries(byPlace))
    for (const [at, v] of Object.entries(table).sort(([a], [b]) => parseInt(a) - parseInt(b))) {
      const [from, to] = at.split("-").map(Number);
      out.push({ id: `byPlace/${key}/${at}`, of: key === "POS" ? "Where they finish" : (known.get(key)?.label ?? key), says: to ? `${nth(from)} to ${nth(to)}` : nth(from), v, fine: false });
    }
  // (Each by the sport's own word for one of them: "Passing yard, 1 per 25".)
  const all = sport.specStats().filter((x) => !x.place);
  const one = new Map(all.map((x) => [x.key, cap(x.label)]));
  for (const { key } of all) {
    if (byPosition[key]) for (const g of sport.groups) out.push({ id: `byPosition/${key}/${g.key}`, of: part(key), says: `${one.get(key)}: ${group(g.key).toLowerCase()}`, v: byPosition[key][g.key] ?? points[key] ?? 0, fine: false });
    else out.push({ id: key, of: part(key), says: one.get(key)!, v: points[key] ?? 0, fine: fine(key) });
  }
  for (const [n, table] of Object.entries(byFormat)) for (const [key, v] of Object.entries(table)) out.push({ id: `byFormat/${n}/${key}`, of: `Best of ${n}`, says: one.get(key) ?? key, v, fine: false });
  return out;
}
/** A line's new number, as the catalogue's own control takes it. */
export function lineTap(id: string, points: number): { key: string; points: number; by?: string; on?: string } {
  const [by, a, b] = id.split("/");
  return !a ? { key: by, points } : by === "byFormat" ? { by, on: a, key: b, points } : { by, key: a, on: b, points };
}

const round = (n: number) => Math.round(n * 10_000) / 10_000;
/** How many of them make a point, where that's how it's said. */
const per = (v: number): number | null => {
  const n = Math.abs(1 / v);
  return v && Math.abs(v) <= 0.2 && Math.abs(n - Math.round(n)) < 0.05 ? Math.round(n) : null;
};
/** "1 per 25", "+6", "−1.3", "0". */
export const linePoints = (v: number): string => {
  const n = per(v);
  return n ? `${v < 0 ? "−" : ""}1 per ${n}` : v ? `${v < 0 ? "−" : "+"}${Math.round(Math.abs(v) * 100) / 100}` : "0";
};
const FINE = [0, 1 / 100, 1 / 50, 1 / 40, 1 / 30, 1 / 25, 1 / 20, 1 / 15, 1 / 10, 1 / 5, 0.5].map(round);
const MOST = 100;
/** One tap up or down: from "1 per 25" to "1 per 20"; by halves, landing on them; by ones past ten and fives past fifty. Null: that's as far as it goes. */
export function nextPoints({ v, fine }: Pick<StatLine, "v" | "fine">, dir: 1 | -1): number | null {
  if (fine && Math.abs(v) <= 0.5 && !(Math.abs(v) === 0.5 && Math.sign(v) === dir)) {
    const all = [...FINE.slice(1).map((x) => -x).reverse(), ...FINE];
    return (dir > 0 ? all.find((x) => x > v + 1e-6) : all.findLast((x) => x < v - 1e-6)) ?? null;
  }
  const size = Math.abs(v + dir * 1e-6);
  const by = size < 10 ? 0.5 : size < 50 ? 1 : 5;
  const to = dir > 0 ? Math.floor(v / by + 1e-6) * by + by : Math.ceil(v / by - 1e-6) * by - by;
  return Math.abs(to) > MOST ? null : round(to);
}
