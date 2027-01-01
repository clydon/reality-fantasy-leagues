import type { QuickAsk } from "./quick";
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
  /** The first play at or after a moment of the game (ms; a play's `at`): basketball's and hockey's "2 minutes after Start". `after`: and
   *  after that play, whatever its time comes to say: a flagged or reviewed play's moves on once the next one's in (sport.ts
   *  holdOutcomes), and a touchdown would land inside the call made after it. */
  | { kind: "moment"; at: number; after?: string };

/**
 * Where a window ends: the game's end, or a period's last play (a half inning's, with `half`). A call's window (step 5, live calls in
 * the chat) ends with what it asks about: its drive's last play (`unit`: the unit it starts in), the next score (`score`: the first
 * play inside it that moves the score), or a side reaching a number (`reach`: the first play where either side's score is `points`
 * or more).
 */
export type WindowEnd =
  | { kind: "end" }
  | { kind: "period"; period: number; half?: "top" | "bottom" }
  | { kind: "unit" }
  | { kind: "score" }
  | { kind: "reach"; points: number };

export interface PlayWindow {
  from: WindowStart;
  to: WindowEnd;
  asks?: PlayAsk;
}

/**
 * What a call with two answers waits for inside its window (the calls that come up during a game: call-prompt.ts), `windowCall` its
 * answer. The first two are a yes the moment a play does it, a no once the window's over; the last two are known at its end.
 * - `scores`: a side (either, left out) puts points on the board; `least`, in one play (6: a touchdown).
 * - `total`: a number gets to `to`: a player's stat (`of`, their provider id, `espn:4426515`), or with neither both sides' points. The
 *   whole game's number, as TV says it ("gets to 60"), whatever was there when it was asked.
 * - `more`: which of two players has more of a stat, the whole game's too; the answer is their name.
 * - `outscores`: which side scores more inside the window; the answer is the side.
 * - `quick`: what the next few minutes bring (a drive's first play, a line to get to), read from the plays whole and never from a window's: quick.ts says what came of it.
 */
export type PlayAsk =
  | { kind: "scores"; team?: string; least?: number }
  | { kind: "total"; of?: string; stat?: string; to: number }
  | { kind: "more"; stat: string; of: { id: string; name: string }[] }
  | { kind: "outscores" }
  | QuickAsk;

const bare = (id: string) => id.replace(/^[a-z]+:/, "");
/** What a play adds to someone's stat, by their id or their provider's (a league's people are renamed: final.ts renamed). */
const adds = (p: WindowPlay, id: string, stat: string) => p.deltas?.[id]?.[stat] ?? p.deltas?.[bare(id)]?.[stat] ?? 0;
/** Someone's stat over the game's plays before `end`. */
export const statBy = (plays: WindowPlay[], id: string, stat: string, end = plays.length) => plays.slice(0, end).reduce((n, p) => (p.final ? n : n + adds(p, id, stat)), 0);

/** The play inside a window (from `first`, before `end`) that makes a yes of what it waits for, or null. */
function doneAt(plays: WindowPlay[], ask: PlayAsk, first: number, end: number): number | null {
  if (ask.kind === "scores") {
    const before = scoreBefore(plays, first);
    let last = before;
    for (let i = first; i < end; i++) {
      const p = plays[i];
      if (p.final || !p.score) continue;
      const was = last;
      last = p.score;
      const sides = ask.team ? [ask.team] : Object.keys(p.score);
      if (sides.some((s) => (ask.least ? (p.score![s] ?? 0) - (was[s] ?? 0) >= ask.least : (p.score![s] ?? 0) > (before[s] ?? 0)))) return i;
    }
    return null;
  }
  if (ask.kind !== "total") return null;
  const { of, stat } = ask;
  let n = of && stat ? statBy(plays, of, stat, first) : 0;
  for (let i = first; i < end; i++) {
    const p = plays[i];
    if (p.final) continue;
    if (of && stat) n += adds(p, of, stat);
    else if (p.score) n = Object.values(p.score).reduce((a, b) => a + b, 0);
    if (n >= ask.to) return i;
  }
  return null;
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
    let i = plays.findIndex((p) => real(p) && timeOf(p) >= f.at);
    if (f.after) {
      let then = plays.findIndex((p) => p.id === f.after);
      // A stoppage the kept plays leave out (below).
      if (then < 0) then = lastBefore(plays, f.after);
      const next = plays.findIndex((p, n) => n > then && real(p));
      i = i < 0 || next < 0 ? -1 : Math.max(i, next);
    }
    return i < 0 ? null : i;
  }
  let from = plays.findIndex((p) => p.id === f.after);
  // Not among them: a stoppage the phone showed last (an official timeout, the two-minute warning, a quarter's end), which the kept
  // plays leave out (final.ts keptPlays): the last play before it, then. Without this a call made during one never opened, nor settled
  // (round 19, 2026-12-03: 24 of a recorded game's 198 plays were such stoppages, when calls get made).
  if (from < 0) from = lastBefore(plays, f.after);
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

/** The last of these plays before the one with `id`, in the game's order: ESPN's ids are the game's number and then its plays'
 *  sequence, counting up (compared as whole numbers: by length, then digits). -1 for an id that isn't one of those. */
function lastBefore(plays: WindowPlay[], id: string): number {
  const num = /^\d+$/;
  if (!num.test(id)) return -1;
  const before = (a: string) => num.test(a) && (a.length !== id.length ? a.length < id.length : a < id);
  for (let i = plays.length - 1; i >= 0; i--) if (before(plays[i].id)) return i;
  return -1;
}

/** The score before a play (the last real play's before it that has one), each side's. */
function scoreBefore(plays: WindowPlay[], i: number): Record<string, number> {
  for (let j = i - 1; j >= 0; j--) if (!plays[j].final && plays[j].score) return plays[j].score!;
  return {};
}

/**
 * Where the window stops, given where it starts: `end`, the index of the first play past it (plays.length while nothing past it is
 * in), and `done`, whether a play past it (or, for a call's end, the play that ends it) is in. The game's final settles the rest.
 */
function windowStop(plays: WindowPlay[], w: PlayWindow, first: number): { end: number; done: boolean; by?: boolean } {
  const stop = windowEnd(plays, w, first);
  const at = w.asks ? doneAt(plays, w.asks, first, stop.end) : null;
  return at == null ? stop : { end: at + 1, done: true, by: true };
}

/** Where its boundary stops it. */
function windowEnd(plays: WindowPlay[], w: PlayWindow, first: number): { end: number; done: boolean } {
  const t = w.to;
  if (t.kind === "end") return { end: plays.length, done: false };
  if (t.kind === "period") {
    for (let i = first; i < plays.length; i++) if (!plays[i].final && pastPeriod(plays[i], t.period, t.half)) return { end: i, done: true };
    return { end: plays.length, done: false };
  }
  if (t.kind === "unit") {
    const unit = plays[first].unit;
    for (let i = first + 1; i < plays.length; i++) {
      const p = plays[i];
      if (!p.final && p.unit && p.unit !== unit) return { end: i, done: true };
    }
    return { end: plays.length, done: false };
  }
  // The next score, or a side reaching a number: the play that does it is the window's last.
  const before = scoreBefore(plays, first);
  for (let i = first; i < plays.length; i++) {
    const p = plays[i];
    if (p.final || !p.score) continue;
    const ends = t.kind === "score" ? Object.entries(p.score).some(([side, n]) => n !== (before[side] ?? 0)) : Object.values(p.score).some((n) => n >= t.points);
    if (ends) return { end: i + 1, done: true };
  }
  return { end: plays.length, done: false };
}

/** The plays inside the window, in order (none before it begins). */
export function windowPlays<P extends WindowPlay>(plays: P[], w: PlayWindow): P[] {
  const first = windowFirst(plays, w);
  if (first == null) return [];
  const { end } = windowStop(plays, w, first);
  return plays.slice(first, end).filter((p) => !p.final);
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
  const first = windowFirst(plays, w);
  return first != null && windowStop(plays, w, first).done;
}

/**
 * When the window was decided (ms), on the game's own timeline: the play that ends it (a drive's: the next drive's first; the next score
 * or a side reaching a number: the play that does it), else the game's last play once it's over; null while it isn't decided (or its
 * play has no time). Someone behind live on their own clock sees a call settle only once they're past it (BACKLOG 308).
 */
export function windowDecidedAt(plays: WindowPlay[], w: PlayWindow, final: boolean): number | null {
  const first = windowFirst(plays, w);
  const stop = first == null ? null : windowStop(plays, w, first);
  const play = stop?.done ? (stop.by || w.to.kind === "score" || w.to.kind === "reach" ? plays[stop.end - 1] : plays[stop.end]) : final ? [...plays].reverse().find((p) => !p.final && p.at) : undefined;
  const t = play ? timeOf(play) : NaN;
  return Number.isFinite(t) ? t : null;
}

/**
 * What a call's window says happened (step 5, live calls in the chat), once it's done (windowDone), or null while it isn't or when it
 * doesn't count:
 * - `unit` (football's next drive): how the drive ended, "Touchdown", "Field goal" (a try, made or not), "Punt" or "Turnover" (an
 *   interception, a lost fumble, on downs, a safety, or the other side scoring); null when the half or the game ran out first.
 * - `score` (who scores next): the side that scored, or "draw" when the game ended with no more scoring.
 * - `reach` (first to a number): the side that got there; null when the game ended first.
 * What it waits for (`asks`) answers first: "yes" or "no", a player's name or a side; null when the two are level.
 * `kicks` and `punts`: the stat keys that mark a field goal try and a punt in a play's deltas (football's FGA, PUNT).
 */
export function windowCall(plays: WindowPlay[], w: PlayWindow, final: boolean, o: { kicks?: string; punts?: string } = {}): string | null {
  const first = windowFirst(plays, w);
  if (first == null) return null;
  const stop = windowStop(plays, w, first);
  if (!stop.done && !final) return null;
  if (w.asks) return asked(plays, w.asks, first, stop);
  const inside = plays.slice(first, stop.end).filter((p) => !p.final);
  const before = scoreBefore(plays, first);
  const last = [...inside].reverse().find((p) => p.score)?.score ?? before;
  const gained = (side: string) => (last[side] ?? 0) - (before[side] ?? 0);
  const sides = [...new Set([...Object.keys(before), ...Object.keys(last)])];
  if (w.to.kind === "score") {
    const scored = sides.filter((s) => gained(s) > 0);
    return stop.done ? (scored[0] ?? null) : final ? "draw" : null;
  }
  if (w.to.kind === "reach") {
    const pts = w.to.points;
    return stop.done ? (sides.find((s) => (last[s] ?? 0) >= pts) ?? null) : null;
  }
  if (w.to.kind !== "unit") return null;
  // The drive's offense: the side most of its plays are for (its kickoff is the other side's); level (a kickoff and one snap: an
  // interception on first down), the later play's, or that drive had the kicking side as its offense and never counted.
  const count = new Map<string, number>();
  for (const p of inside) if (p.team) count.set(p.team, (count.get(p.team) ?? 0) + 1);
  const lastFor = (team: string) => inside.map((p) => p.team).lastIndexOf(team);
  const offense = [...count.entries()].sort((a, b) => b[1] - a[1] || lastFor(b[0]) - lastFor(a[0]))[0]?.[0] ?? null;
  const has = (key: string | undefined) => !!key && inside.some((p) => Object.values(p.deltas ?? {}).some((d) => (d[key] ?? 0) > 0));
  const by = sides.filter((s) => gained(s) > 0);
  if (offense && by.includes(offense)) return gained(offense) >= 6 ? "Touchdown" : "Field goal";
  if (by.length) return "Turnover";
  if (has(o.kicks)) return "Field goal";
  if (has(o.punts)) return "Punt";
  // Nothing scored, kicked or punted: the ball went over (an interception, a fumble, on downs) when the next drive is the other
  // side's in the same half; a drive the half or the game ended doesn't count.
  const next = plays.slice(stop.end).find((p) => !p.final && p.unit);
  if (!stop.done || !next) return null;
  const half = (p: WindowPlay) => Math.ceil(p.period / 2);
  const lastPlay = inside[inside.length - 1];
  if (lastPlay && half(next) !== half(lastPlay)) return null;
  return next.team && offense && next.team !== offense ? "Turnover" : null;
}

/** What a two-answer call's window came to, once it's over. */
function asked(plays: WindowPlay[], ask: PlayAsk, first: number, stop: { end: number; by?: boolean }): string | null {
  if (ask.kind === "scores" || ask.kind === "total") return stop.by ? "yes" : "no";
  if (ask.kind === "quick") return null;
  const by =
    ask.kind === "more"
      ? ask.of.map((x) => [x.name, statBy(plays, x.id, ask.stat, stop.end)] as const)
      : (() => {
          const before = scoreBefore(plays, first);
          const last = [...plays.slice(first, stop.end)].reverse().find((p) => !p.final && p.score)?.score ?? before;
          return Object.keys({ ...before, ...last }).map((s) => [s, (last[s] ?? 0) - (before[s] ?? 0)] as const);
        })();
  const top = [...by].sort((a, b) => b[1] - a[1]);
  return top.length > 1 && top[0][1] > top[1][1] ? top[0][0] : null;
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
