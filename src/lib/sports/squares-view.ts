// A squares game as its page shows it (lane 6 of the game-type plan, S5: the `squares` module, docs/design-round/l6-p14-s5-shape.md):
// the board (who holds each square), the digits once they're drawn at the lock and each pay as it comes (its quarter, the score then,
// the winning square and whose it is). The board and digits are the game's as it stands (nobody's spoiler); the pays are read off the
// viewer's copy, so a held game's wait as a game not yet played does. The square the score is on now is the page's, from its live
// score (held there as the score is). Pure but for the engine.
import StateLogic from "../game/state-logic.js";
import type { LeagueState } from "../game/types";
import type { SquaresDigits, SquaresPay } from "../game/sequence/squares";

export interface SquaresView {
  /** 10 (a digit a row) or 5 (two a row). */
  grid: number;
  take: "pick" | "deal";
  /** The most squares a seat may take (null: as many as are left). */
  each: number | null;
  /** The episode (the game) the board is for, its game's sides: `rows` the side whose last digit picks the row (ESPN's first, the home
   *  side), `cols` the other; null until the game's linked facts say. */
  episode: number;
  rows: string | null;
  cols: string | null;
  /** Each square's holder (seat id), by square number (row by row). */
  holders: Record<number, string>;
  mine: number[];
  /** Drawn at the lock; null before it. */
  digits: SquaresDigits | null;
  /** Each pay in the order it comes, as the engine settles it (sequence/squares.js squaresPays). */
  pays: SquaresPay[];
  /** Whether you can take (or change) squares now, and until when (the game's start). */
  open: boolean;
  locksAt: string | null;
}

/** The square of two scores on a drawn grid (sequence/squares.js cellOf's, which the sequence's index doesn't carry). */
export function cellOf(digits: SquaresDigits, rowScore: number, colScore: number): number {
  const r = digits.rows.findIndex((g) => g.includes(rowScore % 10));
  const c = digits.cols.findIndex((g) => g.includes(colScore % 10));
  return r * digits.cols.length + c;
}

type Ep = { number: number; airsAt?: string | null; gameScore?: { status: string; sides: { id: string; score: number }[] } | null };

/**
 * A squares game's page read for one seat. `full`: the game as it stands (the board, the lock and the digits drawn at it are nobody's
 * spoiler: a held game's board still shows whose squares are whose and their numbers); `view`: the seat's copy at their mark, which
 * the pays are read from (a held game's score is out of it, so its pays wait).
 */
export function squaresOf(view: LeagueState, full: LeagueState, playerId: string | null): SquaresView | null {
  const L = StateLogic.SquaresLogic;
  let parts: ReturnType<typeof L.parts> = null;
  try {
    parts = L.on(full) ? L.parts(full) : null;
  } catch {
    parts = null;
  }
  if (!parts) return null;
  const eps = (full.episodes ?? []) as (Ep & Parameters<typeof L.pays>[1])[];
  const next = eps.find((e) => e.number === (L.openFrom(full) ?? -1));
  // The game the board is for: the latest one in play that's locked, else the next to come (a team's schedule draws each game again).
  const drawn = eps.filter((e) => L.digitsAt(full, e) !== null).sort((a, b) => b.number - a.number)[0];
  const ep = drawn ?? next ?? eps[0];
  if (!ep) return null;
  const digits = L.digitsAt(full, ep);
  const holders: Record<number, string> = {};
  if (digits) {
    for (const [seat, cells] of Object.entries(L.heldAt(full, ep.number))) for (const c of cells) if (!(c in holders)) holders[c] = seat;
  } else {
    // Before the lock everyone's picks are the board (first come, so everyone sees what's taken).
    const picks = ((full as unknown as { squares?: { picks?: Record<string, { cells?: number[] }> } }).squares?.picks ?? {}) as Record<string, { cells?: number[] }>;
    for (const [seat, pk] of Object.entries(picks)) for (const c of pk?.cells ?? []) if (!(c in holders)) holders[c] = seat;
  }
  // The pays off the seat's copy (nothing past their mark); its episode as the copy has it.
  const seen = (view.episodes ?? []).find((e) => e.number === ep.number) as (Ep & Parameters<typeof L.pays>[1]) | undefined;
  const { pays } = seen ? L.pays(view, seen) : { pays: [] };
  const sides = seen?.gameScore?.sides?.length === 2 ? seen.gameScore.sides : null;
  const mine = playerId ? L.mine(full, playerId) : [];
  const seated = !!playerId && (full.players ?? []).some((p) => p.id === playerId);
  // Open while the game hasn't locked, or after it for a seat with none while a game's still open (the engine's own rule: takeProblem).
  const open = parts.take === "pick" && seated && (!L.locked(full) || (!mine.length && L.openFrom(full) !== null));
  return {
    grid: parts.grid,
    take: parts.take,
    each: parts.each,
    episode: ep.number,
    rows: sides?.[0]?.id ?? null,
    cols: sides?.[1]?.id ?? null,
    holders,
    mine,
    digits,
    pays,
    open,
    locksAt: (next ?? ep).airsAt ?? null,
  };
}
