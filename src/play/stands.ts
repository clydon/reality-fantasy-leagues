import type { NightRow } from "../lib/sports/call-points";

// Who's on the podium, and how (podium.tsx). One rule over all of it: the same place is the same step, the same size and a name each, so a tie looks like one
// however many are in it. Pure; tests/nights.test.js.

export interface Stand {
  row: NightRow;
  /** Nobody else has it: the winner alone, whose name is the headline. */
  alone: boolean;
  /** The top step. */
  first: boolean;
  /** Their step and their face, in px. */
  h: number;
  face: number;
  /** How wide beside the others. */
  wide: number;
  /** Rises after this (ms): the last of them first, the winner last. */
  delay: number;
}
/** As many as there's room for on a phone 320 wide. */
const MOST = 5;
const STEP: Record<number, number> = { 1: 104, 2: 46, 3: 22 };
const DELAY: Record<number, number> = { 1: 900, 2: 350, 3: 0 };
/** A face by its place, with up to three of them; and where more than one is first. */
const FACE: Record<number, number> = { 1: 124, 2: 78, 3: 66 };
const SHARED = [0, 124, 104, 84];

/** From left to right; `more`: how many there wasn't room for. `rows`: everybody, as the table has them. */
export function standsOf(rows: NightRow[]): { stands: Stand[]; more: number } {
  const level = rows.every((r) => r.place == null);
  // Everybody level is everybody on the one step.
  const place = (r: NightRow) => (level ? 1 : r.place);
  const all = rows.filter((r) => (place(r) ?? 9) <= 3);
  const on = all.length > MOST ? all.slice(0, MOST - 1) : all;
  const firsts = on.filter((r) => place(r) === 1);
  const cols = on.length + (all.length > on.length ? 1 : 0);
  const size = (p: number) => {
    const at = p === 1 && firsts.length > 1 ? (SHARED[firsts.length] ?? 84) : FACE[p];
    return cols <= 3 ? at : Math.min(at, cols === 4 ? (p === 1 ? 72 : 56) : p === 1 ? 56 : 46);
  };
  const stand = (row: NightRow): Stand => {
    const p = place(row)!;
    const alone = p === 1 && firsts.length === 1;
    return { row, alone, first: p === 1, h: STEP[p], face: size(p), wide: alone ? 1.35 : 1, delay: DELAY[p] };
  };
  // Whoever's first in the middle, the rest out from them: to the left of one winner first, to the right of two.
  const [left, right]: NightRow[][] = [[], []];
  on.filter((r) => place(r) !== 1).forEach((r, i) => (i % 2 === (firsts.length > 1 ? 1 : 0) ? left.unshift(r) : right.push(r)));
  return { stands: [...left, ...firsts, ...right].map(stand), more: all.length - on.length };
}
