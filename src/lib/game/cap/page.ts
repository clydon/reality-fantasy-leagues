// "Three people for $100. Change one each episode." (docs/design-round/salary-cap-spec.md): a game where what you paid is what they cost, as its page reads it. The
// sums are the server's (read.ts, off the league's engine); this is their shape and what's said about them, pure and with no engine in it, so a phone and a test can
// both read it. A night's points and what they were for are the table's own (GameView.table's weeks): only what each of them cost is here.

import type { CapTurn } from "../cap-view";

/** Somebody bought: who, the first episode they counted in, what was paid. */
export type CapBuy = [id: string, from: number, paid: number];
export interface CapRead {
  me: string | null;
  each: number;
  total: number;
  /** How many of theirs somebody can change after an episode (whoever goes home is besides). */
  changes: number;
  /** The game's first episode, and yours, where you joined after it. */
  from: number;
  start: number | null;
  /** Everybody each seat has bought, the first first, as far as you've seen. */
  buys: Record<string, CapBuy[]>;
  /** What everybody has cost: `eps`, the episodes; `of`, each of the cast's price going into each (null: not in it then). */
  prices: { eps: number[]; of: Record<string, (number | null)[]> };
  /** Everybody's points so far, as their price goes by. */
  points: Record<string, number>;
  /** Your three for the next episode, whether or not they can still be changed. Null with no seat, before you've anybody, and once it's over. */
  next: { n: number; team: { id: string; cost: number }[] } | null;
  /** What's yours to do now (cap-view.ts); null where nothing is. */
  turn: CapTurn | null;
}

/** A seat as the table has it. */
export interface CapRow {
  playerId: string;
  total: number;
  you: boolean;
  weeks: { episode: number; total: number; started: { id: string; points: number; why: string[] }[] }[];
}
export interface CapLine {
  id: string;
  paid: number;
  points: number;
  why: string[];
}

/** What somebody cost a seat in Episode `n`. */
export function paidAt(cap: CapRead, seat: string, id: string, n: number): number {
  return (cap.buys[seat] ?? []).filter((b) => b[0] === id && b[1] <= n).at(-1)?.[2] ?? 0;
}
/** Who a seat had in Episode `n`, in the order they were bought, with what each made. */
export function linesOf(cap: CapRead, row: CapRow, n: number): CapLine[] {
  const buys = (cap.buys[row.playerId] ?? []).filter((b) => b[1] <= n).map((b) => b[0]);
  const at = (id: string) => buys.lastIndexOf(id);
  return (row.weeks.find((w) => w.episode === n)?.started ?? []).map((l) => ({ id: l.id, paid: paidAt(cap, row.playerId, l.id, n), points: l.points, why: l.why })).sort((a, b) => at(a.id) - at(b.id));
}
/** The episodes there are to look back at. */
export const nightsOf = (rows: CapRow[]): number[] => [...new Set(rows.flatMap((r) => r.weeks.map((w) => w.episode)))].sort((a, b) => a - b);
const r1 = (x: number) => Math.round(x * 100) / 100;
/** A seat's points through Episode `n`. */
export const totalAt = (row: CapRow, n: number | null, last: number): number => (n === null || n >= last ? row.total : r1(row.weeks.filter((w) => w.episode <= n).reduce((t, w) => t + w.total, 0)));

export interface Stand<R extends CapRow = CapRow> {
  row: R;
  total: number;
  place: number;
}
/** Where everybody stood after Episode `n`, level ones sharing a place. */
export function standing<R extends CapRow>(rows: R[], n: number | null, last: number): Stand<R>[] {
  const all = rows.map((row) => ({ row, total: totalAt(row, n, last) })).sort((a, b) => b.total - a.total);
  return all.map((x) => ({ ...x, place: 1 + all.filter((y) => y.total > x.total).length }));
}

const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
/** The whole of the rule. `teams`: a show whose people are teams. */
export function ruleWords(cap: Pick<CapRead, "each" | "total" | "changes">, teams = false): string {
  const many = COUNT[cap.each] ?? String(cap.each), c = cap.changes;
  return `${many} ${teams ? (cap.each === 1 ? "team" : "teams") : cap.each === 1 ? "person" : "people"} for ${cash(cap.total)}. ${c > 0 ? `Change ${(COUNT[c] ?? String(c)).toLowerCase()} each episode.` : ""}`.trim();
}
/** How many lines something takes under a face a third of a phone wide. */
const linesIn = (s: string, wide = 13) => s.split(" ").reduce(({ n, at }, w) => (at && at + 1 + w.length > wide ? { n: n + 1, at: w.length } : { n, at: at + (at ? 1 : 0) + w.length }), { n: 1, at: 0 }).n;
/** What a night's points were for, as there's room for it under a face: two things, or the one where two would run on. */
export const whyWords = (why: string[]): string[] => (why.length ? why.slice(0, why.length > 1 && linesIn(why[0]) + linesIn(why[1]) <= 3 ? 2 : 1) : ["A quiet night"]);

export const list = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
export const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
export const num = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(r1(n))}`;
export const cash = (n: number) => `$${n}`;

/** You against the best of the others: "Kim leads you by 3", "7th, 9 behind Ivy and Pam". `then`: an episode further back. */
export function gapWords(s: Stand[], name: (id: string) => string, then = false): string | null {
  const you = s.find((x) => x.row.you), rest = s.filter((x) => !x.row.you);
  if (!you) return leadWords(s, name, then);
  if (!rest.length) return null;
  const most = Math.max(...rest.map((x) => x.total)), best = rest.filter((x) => x.total === most), by = r1(you.total - most);
  const names = best.length > 2 ? `${best.length} others` : list(best.map((x) => name(x.row.playerId)));
  if (s.length > 3 && you.place > 1) return `${nth(you.place)}, ${num(-by)} behind ${names}`;
  if (by === 0) return `Level with ${names}`;
  return by > 0 ? `You ${then ? "led" : "lead"} by ${num(by)}` : `${names} ${then ? "led" : best.length > 1 ? "lead" : "leads"} you by ${num(-by)}`;
}
/** The same for somebody who isn't in it: "Kim leads by 3". */
function leadWords(s: Stand[], name: (id: string) => string, then: boolean): string | null {
  const top = s.filter((x) => x.place === 1), next = s.filter((x) => x.place > 1), called = (l: Stand[]) => (l.length > 2 ? `${l.length} of them` : list(l.map((x) => name(x.row.playerId))));
  if (s.length < 2) return null;
  if (!next.length || top.length > 1) return `${called(top)} ${then ? "were" : "are"} level`;
  return `${called(top)} ${then ? "led" : "leads"} by ${num(r1(top[0].total - next[0].total))}`;
}
/** How it ended: "You won by 18", "Kim and Dev tied". */
export function wonWords(s: Stand[], name: (id: string) => string): string {
  const top = s.filter((x) => x.place === 1), next = s.find((x) => x.place > 1), called = top.map((x) => (x.row.you ? "You" : name(x.row.playerId)));
  if (top.length > 1) return `${top.length > 2 ? `${top.length} of you` : list(called)} tied`;
  return next ? `${called[0]} won by ${num(r1(top[0].total - next.total))}` : `${called[0]} made ${num(top[0].total)}`;
}

/** Somebody a seat had for as long as it had them in one go. */
export interface Bought {
  seat: string;
  id: string;
  paid: number;
  made: number;
  from: number;
  nights: number;
}
export function boughtBy(cap: CapRead, row: CapRow): Bought[] {
  const out: Bought[] = [], open = new Map<string, Bought>();
  for (const w of [...row.weeks].sort((a, b) => a.episode - b.episode)) {
    const now = new Set(w.started.map((l) => l.id));
    for (const id of open.keys()) if (!now.has(id)) open.delete(id);
    for (const l of w.started) {
      const had = open.get(l.id), paid = paidAt(cap, row.playerId, l.id, w.episode), b = had && had.paid === paid ? had : { seat: row.playerId, id: l.id, paid, made: 0, from: w.episode, nights: 0 };
      if (b !== had) out.push(b);
      open.set(l.id, b);
      b.made = r1(b.made + l.points);
      b.nights++;
    }
  }
  return out;
}
/** The most for the money. (The $10 is so somebody who cost $1 and did next to nothing isn't the buy of the season.) */
export const bestBuy = (cap: CapRead, rows: CapRow[]): Bought | null => rows.flatMap((r) => boughtBy(cap, r)).sort((a, b) => b.made / (b.paid + 10) - a.made / (a.paid + 10) || b.made - a.made)[0] ?? null;
/** What somebody cost going into the last episode, if they were still in it. */
export const atTheEnd = (cap: CapRead, id: string): number | null => cap.prices.of[id]?.at(-1) ?? null;
