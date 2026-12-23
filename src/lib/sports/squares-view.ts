// A squares game as its page shows it (lane 6 of the game-type plan, S5: the `squares` module, docs/design-round/l6-p14-s5-shape.md):
// the board (who holds each square), the digits once they're drawn at the lock and each pay as it comes (its quarter, the score then,
// the winning square and whose it is). The board and digits are the game's as it stands (nobody's spoiler); the pays are read off the
// viewer's copy, so a held game's wait as a game not yet played does. The square the score is on now is the page's, from its live
// score (held there as the score is). Pure but for the engine.
import StateLogic from "../game/state-logic.js";
import type { LeagueState } from "../game/types";
import { squaresPays, type SquaresDigits, type SquaresPay } from "../game/sequence/squares";
import type { SquaresParts } from "../game/game-spec";
import { someNamed } from "../game/people-named";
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
  /** The pays' rule (the spec's: when each pays and what, a square nobody holds, a period's end unread): nobody's spoiler, so the watch
   *  along can pay the board at your own moment from the plays you've reached (lane 6 part 32: squaresAtMoment). */
  rule: Pick<SquaresParts, "pays" | "empty" | "unread">;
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
  // Which side runs down the board and which across is nobody's spoiler (its ids only, from the game as it stands when the seat's copy
  // has no score yet: lane 6 part 32, so the watch along pays a held board at your own moment).
  const sides = seen?.gameScore?.sides?.length === 2 ? seen.gameScore.sides : ep.gameScore?.sides?.length === 2 ? ep.gameScore.sides : null;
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
    rule: { pays: parts.pays, empty: parts.empty, unread: parts.unread },
  };
}

/**
 * The board's pays at your own moment (lane 6 part 32, the NFL live test's bug 3: a holder watching on a delay saw "–" after their
 * clock passed the half their square won): the engine's own pays (sequence/squares.js squaresPays) over the game as far as you've
 * reached it, `ends` each period's end you've passed (its two sides' scores), `score` the score at your moment, `over` the final
 * reached. Nothing past your moment: a period you haven't seen end waits. Pure.
 */
export function squaresAtMoment(
  v: Pick<SquaresView, "rule" | "digits" | "holders" | "rows" | "cols">,
  at: { started: boolean; over: boolean; score: Record<string, number>; ends: Record<string, number>[] },
  regulation: number,
  sides: [string, string] | null = null
): { pays: SquaresPay[]; totals: Record<string, number> } {
  // The sides down and across: the view's, else the caller's (a live game's episode has no score stamped yet: the home side down, as
  // the board draws it).
  const [rows, cols] = v.rows && v.cols ? [v.rows, v.cols] : (sides ?? [null, null]);
  if (!v.rule || !rows || !cols) return { pays: [], totals: {} };
  const facts = {
    status: at.over ? "final" : at.started ? "in" : "pre",
    sides: [rows, cols].map((id) => ({ id, score: at.score[id] ?? 0 })),
    periods: at.ends,
  };
  return squaresPays({ grid: 10, take: "pick", each: null, ...v.rule } as SquaresParts, facts as unknown as Parameters<typeof squaresPays>[1], { digits: v.digits, holders: v.holders, regulation });
}

type PayAt = SquaresPay["at"];
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The sport's regulation periods (halftime's: half of them), 4 where it doesn't say. */
export function regulationOf(league: string): number {
  return (sportOf(league) as unknown as { periods?: { regulation?: number } } | null)?.periods?.regulation ?? 4;
}

/** A pay's tag ("Q1", "Half", "Q3", "Final") and its words ("the 1st quarter", "the half", "the final score": never "the final" alone, which read as the game), the sport's own period. */
export function payNames(league: string): (at: PayAt) => { tag: string; words: string; when: string } {
  const p = (sportOf(league) as unknown as { periods?: { word?: string; regulation?: number } } | null)?.periods;
  const word = p?.word ?? "period";
  const reg = p?.regulation ?? 4;
  const nth = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
  return (at) => {
    if (at === "final") return { tag: "Final", words: "the final score", when: "the final" };
    if (at === "half" || (reg % 2 === 0 && at === reg / 2 && reg > 2)) return { tag: "Half", words: "the half", when: "halftime" };
    return { tag: `${word[0].toUpperCase()}${at}`, words: `the ${nth(at)} ${word}`, when: `the end of the ${nth(at)} ${word}` };
  };
}

/**
 * A square's word for a screen reader, and what a tap on it says (release 1.1, the NBA live test: after the lock an empty square
 * still read "open" and a tap said nothing; human guards: every tap answers). `holder` the first name of whoever else holds it,
 * `start` the sport's start word (make-game.ts startWord). `tap` null: the tap takes it or gives it back (the board is open).
 */
export function cellSays(o: { open: boolean; yours: boolean; holder: string | null; start: string }): { who: string; tap: string | null } {
  if (o.holder) return { who: `${o.holder}'s`, tap: `${o.holder}'s square` };
  if (o.open) return { who: o.yours ? "yours" : "open", tap: null };
  return o.yours ? { who: "yours", tap: "Your square" } : { who: "nobody's", tap: `Nobody's square · locked at ${o.start}` };
}

/** Whoever won the most on a board: one, or everyone level on it, named together ("Christopher and Sam", `each`); null with nobody on it. */
export function squaresLeader(rows: { name: string; points: number }[]): { name: string; points: number; each: boolean } | null {
  const points = Math.max(0, ...rows.map((r) => r.points));
  const top = rows.filter((r) => r.points === points);
  return top.length ? { name: someNamed(top.map((r) => r.name)), points, each: top.length > 1 } : null;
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
  leader: ReturnType<typeof squaresLeader>;
  names: (at: PayAt) => { tag: string; words: string; when: string };
  kick: string | null;
  finalLine: string | null;
  /** The sport's start in its own word (make-game.ts startWord: "tip-off"; the live test's fix, b7ae637b, then one source in part 35); "the start" where not given. */
  start?: string;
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
  if (v.open) return { lead: o.picked ? `You have ${plural(o.picked, "square")}` : "Take your squares", when: `Locks at ${o.start ?? "the start"}${o.kick ? `, ${o.kick}` : ""}` };
  if (o.held) return { lead: mine ? `Your ${plural(mine, "square")}` : "You have no squares", when: "The points show with the score" };
  if (o.now) return { lead: `On ${whose(o.now.seat)} · ${digits(o.now.score)}`, when: next ? `Live · ${next}` : "Live" };
  if (mineWon.length) {
    const pts = mineWon.reduce((t, p) => t + p.points, 0);
    // Over, whoever won the most leads, as every game's end does; the pays under it say which were yours (lane 6 part 65).
    if (o.over && o.leader && o.leader.points > pts) return { lead: `${o.leader.name} won with ${plural(o.leader.points, "point")}${o.leader.each ? " each" : ""} · you had ${pts}`, when: o.finalLine };
    const lead = mineWon.length === 1 ? `You won ${names(mineWon[0].at).words} · ${plural(pts, "point")}` : `You won ${plural(pts, "point")} · ${mineWon.map((p) => names(p.at).tag).join(", ")}`;
    return { lead, when: o.over ? o.finalLine : next ? `Next, ${next}` : null };
  }
  if (settled.length) {
    // Over with every pay on a square nobody took: no "yet" (the NBA live test's final read "No points for you yet"; 7bcc2bf8).
    const lead = o.over && o.leader && o.leader.points > 0 ? `${o.leader.name} won ${plural(o.leader.points, "point")}${o.leader.each ? " each" : ""} · none for you` : o.over ? "Nobody's square won" : "No points for you yet";
    return { lead, when: o.over ? o.finalLine : next ? `Next, ${next}` : null };
  }
  return { lead: mine ? `Your ${plural(mine, "square")}` : "You have no squares", when: v.digits ? `Digits drawn${o.kick && !o.begun ? ` · ${o.start ?? "starts"} ${o.kick}` : ""}` : null };
}
