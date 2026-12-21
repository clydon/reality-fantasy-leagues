// A squares game as its page shows it (lane 6 of the game-type plan, S5: the `squares` module, docs/design-round/l6-p14-s5-shape.md):
// the board (who holds each square), the digits once they're drawn at the lock and each pay as it comes (its quarter, the score then,
// the winning square and whose it is). The board and digits are the game's as it stands (nobody's spoiler); the pays are read off the
// viewer's copy, so a held game's wait as a game not yet played does. The square the score is on now is the page's, from its live
// score (held there as the score is). Pure but for the engine.
import StateLogic from "../game/state-logic.js";
import type { LeagueState } from "../game/types";
import type { SquaresDigits, SquaresPay } from "../game/sequence/squares";
import { sportOf } from ".";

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

type PayAt = SquaresPay["at"];
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A pay's tag ("Q1", "Half", "Q3", "Final") and its words ("the 1st quarter", "the half", "the final"), the sport's own period. */
export function payNames(league: string): (at: PayAt) => { tag: string; words: string; when: string } {
  const p = (sportOf(league) as unknown as { periods?: { word?: string; regulation?: number } } | null)?.periods;
  const word = p?.word ?? "period";
  const reg = p?.regulation ?? 4;
  const nth = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
  return (at) => {
    if (at === "final") return { tag: "Final", words: "the final", when: "the final" };
    if (at === "half" || (reg % 2 === 0 && at === reg / 2 && reg > 2)) return { tag: "Half", words: "the half", when: "halftime" };
    return { tag: `${word[0].toUpperCase()}${at}`, words: `the ${nth(at)} ${word}`, when: `the end of the ${nth(at)} ${word}` };
  };
}

/**
 * The board's lead, the one sentence that answers a squares game's state, and the line under it (the page's board and the watch along's
 * row kicker say the same: lane 6 part 31, the row said "Nothing scored yet" under a board saying "On Sam's square · 7–3"). `now`: the
 * square the score is on (live and shown, or at your moment in the watch along), its two scores down then across; `held`: the score
 * held from you (the board's points wait with it). `seatName` a seat's first name ("You" for yours is never asked: yours is "your").
 */
export function squaresLead(o: {
  v: Pick<SquaresView, "open" | "mine" | "digits" | "pays">;
  me: string | null;
  picked: number;
  held: boolean;
  now: { score: [number, number]; seat: string | null } | null;
  over: boolean;
  begun: boolean;
  seatName: (seat: string) => string;
  leader: { name: string; points: number } | null;
  names: (at: PayAt) => { tag: string; words: string; when: string };
  kick: string | null;
  finalLine: string | null;
}): { lead: string; when: string | null } {
  const { v, me, names } = o;
  const pays = o.held ? [] : v.pays;
  const mine = v.mine.length;
  const mineWon = pays.filter((p) => p.state === "paid" && p.seat === me);
  const settled = pays.filter((p) => p.state === "paid" || p.state === "empty" || p.state === "void");
  const nextPay = pays.find((p) => p.state === "waiting");
  const next = nextPay ? `a square wins at ${names(nextPay.at).when}` : null;
  // "Open" is a square you can take before the lock; after it, a square nobody holds is nobody's (part 15's check).
  const whose = (seat: string | null) => (!seat ? "nobody's square" : seat === me ? "your square" : `${o.seatName(seat)}'s square`);
  // A pair of digits in the scoreboard's order, the away side first (across the top), then the home side (down the side).
  const digits = (s: [number, number]) => `${s[1] % 10}–${s[0] % 10}`;
  if (v.open) return { lead: o.picked ? `You have ${plural(o.picked, "square")}` : "Take your squares", when: o.kick ? `Locks at kickoff, ${o.kick}` : "Locks at kickoff" };
  if (o.held) return { lead: mine ? `Your ${plural(mine, "square")}` : "You have no squares", when: "The points show with the score" };
  if (o.now) return { lead: `On ${whose(o.now.seat)} · ${digits(o.now.score)}`, when: next ? `Live · ${next}` : "Live" };
  if (mineWon.length) {
    const pts = mineWon.reduce((t, p) => t + p.points, 0);
    const lead = mineWon.length === 1 ? `You won ${names(mineWon[0].at).words} · ${plural(pts, "point")}` : `You won ${plural(pts, "point")} · ${mineWon.map((p) => names(p.at).tag).join(", ")}`;
    return { lead, when: o.over ? o.finalLine : next ? `Next, ${next}` : null };
  }
  if (settled.length) {
    const lead = o.over && o.leader && o.leader.points > 0 ? `${o.leader.name} won ${plural(o.leader.points, "point")} · none for you` : "No points for you yet";
    return { lead, when: o.over ? o.finalLine : next ? `Next, ${next}` : null };
  }
  return { lead: mine ? `Your ${plural(mine, "square")}` : "You have no squares", when: v.digits ? `Digits drawn${o.kick && !o.begun ? ` · kickoff ${o.kick}` : ""}` : null };
}
