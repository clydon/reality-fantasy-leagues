import type { Play, Stats } from "./sport";

/** What a window reads of a play: a live one (Play) or one kept with a final (final.ts StoredPlay). */
export type WindowPlay = Pick<Play, "id" | "at" | "period" | "half" | "unit" | "team"> & { deltas?: Record<string, Stats>; score?: Record<string, number>; final?: boolean };

// Part of a game (docs/PLAN-make-a-game.md step 1; the user, 2026-11-29: "a game/prediction ... just for the first half, second
// half, or just starting now", and "mid game games should only use stats that can be tracked via the live API, that way a winner
// can be determined mid game as well"). A window is the plays a game counts, from a boundary to a boundary, tested play by play:
// a period's start (or a half inning's), the first play of the next drive after a play, or a moment of the game (a play's time).
// Its stats are its plays' deltas added up, the same live and at the final: the final box score's correction isn't a play inside
// any window, so a window is decided from what happened in it, the moment a play past its end is in.

/** Where a window starts. */
export type WindowStart =
  /** The game's first play. */
  | { kind: "start" }
  /** A period's first play (football's and basketball's quarters, hockey's periods, baseball's innings: `half` its half). */
  | { kind: "period"; period: number; half?: "top" | "bottom" }
  /** The first play of a new unit after the play `after` (football's next drive), `team`'s when set (the next drive of theirs). */
  | { kind: "next-unit"; after: string; team?: string }
  /** The first play at or after a moment of the game (ms; a play's `at`): basketball's and hockey's "2 minutes after Start". */
  | { kind: "moment"; at: number };

/** Where a window ends: the game's end, or a period's last play (a half inning's, with `half`). */
export type WindowEnd = { kind: "end" } | { kind: "period"; period: number; half?: "top" | "bottom" };

export interface PlayWindow {
  from: WindowStart;
  to: WindowEnd;
}

const halfRank = (h: WindowPlay["half"] | undefined) => (h === "bottom" ? 1 : 0);
/** Whether a play is at or past a period's start (its half's, when there is one). */
const atOrAfterPeriod = (p: WindowPlay, period: number, half?: "top" | "bottom") => p.period > period || (p.period === period && (half == null || halfRank(p.half) >= halfRank(half)));
/** Whether a play is past a period's end (its half's). */
const pastPeriod = (p: WindowPlay, period: number, half?: "top" | "bottom") => p.period > period || (p.period === period && half != null && halfRank(p.half) > halfRank(half));
const timeOf = (p: WindowPlay) => (p.at ? Date.parse(p.at) : NaN);

/** The index of the window's first play in `plays` (in order), or null while it hasn't begun. The final's correction never counts. */
export function windowFirst(plays: WindowPlay[], w: PlayWindow): number | null {
  const real = (p: WindowPlay) => !p.final;
  const f = w.from;
  if (f.kind === "start") {
    const i = plays.findIndex(real);
    return i < 0 ? null : i;
  }
  if (f.kind === "period") {
    const i = plays.findIndex((p) => real(p) && atOrAfterPeriod(p, f.period, f.half));
    return i < 0 ? null : i;
  }
  if (f.kind === "moment") {
    const i = plays.findIndex((p) => real(p) && timeOf(p) >= f.at);
    return i < 0 ? null : i;
  }
  const from = plays.findIndex((p) => p.id === f.after);
  if (from < 0) return null;
  const unitThen = plays[from].unit;
  for (let i = from + 1; i < plays.length; i++) {
    const p = plays[i];
    if (!real(p) || !p.unit || p.unit === unitThen) continue;
    if (f.team && p.team !== f.team) continue;
    return i;
  }
  return null;
}

/** Whether a play is past the window's end. */
const pastEnd = (p: WindowPlay, w: PlayWindow) => w.to.kind === "period" && pastPeriod(p, w.to.period, w.to.half);

/** The plays inside the window, in order (none before it begins). */
export function windowPlays<P extends WindowPlay>(plays: P[], w: PlayWindow): P[] {
  const first = windowFirst(plays, w);
  if (first == null) return [];
  const out: P[] = [];
  for (let i = first; i < plays.length; i++) {
    const p = plays[i];
    if (p.final) continue;
    if (pastEnd(p, w)) break;
    out.push(p);
  }
  return out;
}

/** Each person's stats inside the window: its plays' deltas added up. */
export function windowLines(plays: WindowPlay[], w: PlayWindow): Record<string, Stats> {
  const lines: Record<string, Stats> = {};
  for (const p of windowPlays(plays, w))
    for (const [who, d] of Object.entries(p.deltas ?? {})) {
      const line = (lines[who] ??= {});
      for (const [k, v] of Object.entries(d)) if (typeof v === "number") line[k] = (line[k] ?? 0) + v;
    }
  return lines;
}

/** When the window began: its first play's time (ms), or null while it hasn't (or its play has none). Picks close then. */
export function windowOpenedAt(plays: WindowPlay[], w: PlayWindow): number | null {
  const i = windowFirst(plays, w);
  if (i == null) return null;
  const t = timeOf(plays[i]);
  return Number.isFinite(t) ? t : null;
}

/**
 * Whether the window is over, so its game is decided: a play past its end is in, or the game's over (`final`). A window to the
 * game's end is over only at the final.
 */
export function windowDone(plays: WindowPlay[], w: PlayWindow, final: boolean): boolean {
  if (final) return true;
  if (w.to.kind === "end") return false;
  return plays.some((p) => !p.final && pastEnd(p, w));
}

/** Each side's points inside the window (a part's own score: who won the half), by team id: the score after its last play less the
 *  score before its first; zeros while it hasn't begun. */
export function windowScore(plays: WindowPlay[], w: PlayWindow, sides: string[]): Record<string, number> {
  const zero = Object.fromEntries(sides.map((t) => [t, 0]));
  const first = windowFirst(plays, w);
  if (first == null) return zero;
  const inside = windowPlays(plays, w);
  let before: Record<string, number> = zero;
  for (let i = first - 1; i >= 0; i--) if (!plays[i].final && plays[i].score) { before = plays[i].score!; break; }
  const after = [...inside].reverse().find((p) => p.score)?.score ?? before;
  return Object.fromEntries(sides.map((t) => [t, (after[t] ?? 0) - (before[t] ?? 0)]));
}
