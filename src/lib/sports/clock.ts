// A game's clock for someone (docs/PLAN-start-a-game-gpt.md track L, step L2; the engine's live pieces, A15, use it unchanged):
// where they are in a game, as a moment on the game's own clock. Every fact has a time it became known (a sport's play: ESPN's
// wallclock; a show's: its airing's start plus the runtime), and every game is worked out as of a moment, so the clock is what
// picks the moment: now for someone watching live, their own for a later watch in step with their TV, a fixed one for someone
// looking back (the end, for anyone not watching).
//
// Pure and plain data: a clock is JSON, kept on the phone (and shared only when someone chooses to), and every function takes
// the viewer's real time (`wall`, ms) rather than reading one, so the phone, the server, a 60x replay and the tests agree.
import { backAfter } from "@/lib/game/watch-saved";
import { msOf, type GameState, type Play, type TeamSport } from "./sport";

/** A moment on a game's own clock, in ms since 1970: for a sport, real time as ESPN stamps its plays (a Play's `at`); for a
 *  show, its airing's start plus the runtime. */
export type Moment = number;

/**
 * Someone's clock in a game:
 * - `live`: now. They see everything known so far.
 * - `synced`: a later watch in step with their TV (the sports plan's decision: start when you press play, pause, 30 s either
 *   way, or tap the last play you saw). At their real time `wall` the game was at `at`; it runs on from there in real time,
 *   or stays there while paused. Never ahead of live.
 * - `snapped`: fixed at a moment, which shows as the last play at or before it (playAt); `at: null` is the end, for anyone not
 *   watching.
 */
export type GameClock =
  | { mode: "live" }
  | ({ mode: "synced"; at: Moment; wall: number; running: boolean } & Ways)
  | { mode: "snapped"; at: Moment | null };
/** What's kept with a clock of somebody's own as it's stopped and started (tv-game.ts). */
export interface Ways {
  /** What they're watching: the broadcast itself, behind it or stopped (`live`), or a copy of it with no ads, ads they sit through, or ads they skip. Not said: as the phone last had it. */
  copy?: "live" | "stream" | "ads" | "rec";
  /** The start of what it's been taken to, till it's got there. */
  to?: Moment | null;
  /** Where they last told us they were. */
  told?: { at: Moment; to: Moment | null };
}
const waysOf = (c: GameClock): Ways => (c.mode === "synced" ? { ...(c.copy && { copy: c.copy }), ...(c.to != null && { to: c.to }), ...(c.told && { told: c.told }) } : c.mode === "live" ? { copy: "live" } : {});

export const live = (): GameClock => ({ mode: "live" });

/** Fixed at a moment; `null`: the end (someone not watching sees how it ended). */
export const snapped = (at: Moment | null): GameClock => ({ mode: "snapped", at });

/** The end: the clock for anyone not watching. */
export const ended = (): GameClock => snapped(null);

/** Press play: the game at `from` (its start, or wherever the recording begins) at the viewer's real time `wall`, running. */
export function startAt(from: Moment, wall: number): GameClock {
  return syncedAt(from, wall, true);
}

/**
 * The game's moment on a clock at the viewer's real time `wall`. Live is `wall`; a synced clock is never past it (nobody's
 * ahead of live); the snapped end is Infinity (every play, the final's correction too).
 */
export function momentOf(clock: GameClock, wall: number): Moment {
  if (clock.mode === "live") return wall;
  if (clock.mode === "snapped") return clock.at ?? Infinity;
  return Math.min(clock.running ? clock.at + (wall - clock.wall) : clock.at, wall);
}

/** A synced clock at `at` from `wall` on; caught up with live while running, it's live again. */
function syncedAt(at: Moment, wall: number, running: boolean, ways: Ways = {}): GameClock {
  if (running && at >= wall) return live();
  return { mode: "synced", at: Math.min(at, wall), wall, running, ...ways };
}

/** Pause: the game stays where it is on this clock (pausing live TV leaves you behind it). A snapped clock doesn't move anyway. */
export function pause(clock: GameClock, wall: number): GameClock {
  if (clock.mode === "snapped") return clock;
  return { mode: "synced", at: momentOf(clock, wall), wall, running: false, ...waysOf(clock) };
}

/** Play: a paused clock runs on from where it stopped, and a snapped one from its moment (the end can't run). */
export function resume(clock: GameClock, wall: number): GameClock {
  if (clock.mode === "live" || (clock.mode === "synced" && clock.running)) return clock;
  if (clock.mode === "snapped" && clock.at == null) return clock;
  return syncedAt(clock.at as Moment, wall, true, waysOf(clock));
}

/**
 * Nudge by `ms` (the sports plan's 30 s either way). Back from live is a synced clock that far behind (a stream's delay);
 * forward never passes live (a running clock that reaches it is live again).
 */
export function nudge(clock: GameClock, wall: number, ms: number): GameClock {
  if (clock.mode === "snapped") return clock.at == null ? clock : snapped(clock.at + ms);
  if (clock.mode === "live" && ms >= 0) return clock;
  return syncedAt(momentOf(clock, wall) + ms, wall, clock.mode === "live" || clock.running, waysOf(clock.mode === "synced" ? { ...clock, to: undefined } : clock));
}

/**
 * Set the clock to a moment: "tap the last play you saw" sets it to that play's (`playMoment`). A synced clock keeps running
 * or stays paused; any other one runs from there, since they're watching.
 */
export function setTo(clock: GameClock, wall: number, at: Moment): GameClock {
  return syncedAt(at, wall, clock.mode === "synced" ? clock.running : true);
}

/** How far behind live a clock is, in ms (0 live); null for a snapped one. */
export function behind(clock: GameClock, wall: number): number | null {
  if (clock.mode === "snapped") return null;
  return wall - momentOf(clock, wall);
}

export const runsOn = (c: GameClock | null): c is GameClock => c?.mode === "live" || (c?.mode === "synced" && c.running);
/** Left running with nobody there: stopped where they left it, so every other page and phone of theirs holds it there too, and asked where they are: all of it covered (`away`), or the talk waiting (`gone`). `ran`: the clock as it was, which
 *  they may have kept up with. */
export interface LeftSince {
  clock: GameClock;
  stand: { is: "away" | "gone"; ran: GameClock };
}
/** Out of sight (or untouched) since then, by the wall: null where it just goes on. Live under twenty minutes does: the score's what they came back for. */
export function leftSince(clock: GameClock, since: number, wall: number): LeftSince | null {
  // (One that's only been running since has only run since.)
  const from = clock.mode === "synced" ? Math.max(since, clock.wall) : since;
  const is = backAfter(wall - from, runsOn(clock));
  return is === "on" || (is === "gone" && clock.mode === "live") ? null : { clock: pause(clock, from), stand: { is, ran: clock } };
}

/** A play's moment, or null when it has no time (a final with no timed plays). */
export const playMoment = (p: Pick<Play, "at">): Moment | null => msOf(p.at);

/**
 * The last play at or before a moment (a snapped clock's play: where someone is), or null before the first. Plays' times never
 * go back (inOrder), so it's the last of the first so many; a play with no time is only the end's.
 */
export function playAt<P extends Pick<Play, "at">>(plays: P[], at: Moment): P | null {
  let found: P | null = null;
  for (const p of plays) {
    const t = msOf(p.at);
    if (t == null ? at !== Infinity : t > at) break;
    found = p;
  }
  return found;
}

/* ---- Setting the marker from what someone's screen shows (the user, 2026-11-28: "the clock is not a running clock locally,
   it's just a syncing tool"; docs/design-round/decisions.md). Each names a play; the clock runs on from its moment in real time,
   so the plays after it come at the gaps they had, whatever the game clock does between them (setTo). ---- */

/** How far a clock typed between two plays is kept short of the later one: the game clock doesn't run evenly between plays. */
export const SAFETY_MS = 5000;

/**
 * The game clock on someone's screen at their moment: between the last play reached and the next, as far as the moment is
 * between them (momentAtClock's inverse: the span ends SAFETY_MS short of the next), reaching the next play's clock then. Seconds, or
 * null when it can't say (no clock, past the period's last play, live).
 */
export function clockAtMoment(plays: Pick<Play, "at" | "period" | "clock">[], at: Moment): number | null {
  if (!Number.isFinite(at)) return null;
  let last: Pick<Play, "at" | "period" | "clock"> | null = null;
  let next: Pick<Play, "at" | "period" | "clock"> | null = null;
  for (const p of plays) {
    const t = playMoment(p);
    if (t == null) continue;
    if (t <= at) last = p;
    else {
      next = p;
      break;
    }
  }
  const c1 = clockSeconds(last?.clock);
  if (!last || c1 == null) return null;
  const c2 = next && next.period === last.period ? clockSeconds(next.clock) : null;
  const [t1, t2] = [playMoment(last)!, next ? playMoment(next) : null];
  if (c2 == null || t2 == null || t2 - SAFETY_MS <= t1) return c1;
  const f = Math.max(0, Math.min(1, (at - t1) / (t2 - SAFETY_MS - t1)));
  return Math.round(c1 + f * (c2 - c1));
}

/** "12:22" as seconds, and a last minute as ESPN writes it ("41.3", basketball): null for anything else. */
function clockSeconds(clock: string | null | undefined): number | null {
  const t = String(clock ?? "").trim();
  const m = /^(\d+):(\d{1,2})(?:\.\d+)?$/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const s = /^(\d{1,2})(?:\.\d+)?$/.exec(t);
  return s ? Number(s[1]) : null;
}

/**
 * A sport with a game clock: where someone's screen is, from the period and clock it shows. The last play in that period whose
 * clock had reached it (at or below it for a clock that counts down: football, basketball; at or above it for one that counts
 * up), so nothing past their screen is shown. Typed before the period's first play with a clock, it's the last play before the
 * period (the period's start), else that first play; null when the period has no play with a clock (not reached yet).
 */
export function momentAtClock(plays: Pick<Play, "at" | "period" | "clock">[], period: number, clock: string, countsDown = true): Moment | null {
  const want = clockSeconds(clock);
  if (want == null) return null;
  const inPeriod = plays.filter((p) => p.period === period && clockSeconds(p.clock) != null);
  if (!inPeriod.length) return null;
  let found: Pick<Play, "at" | "clock"> | null = null;
  let next: Pick<Play, "at" | "clock"> | null = null;
  for (const p of inPeriod) {
    const s = clockSeconds(p.clock)!;
    if (countsDown ? s >= want : s <= want) found = p;
    else if (found && !next) next = p;
  }
  if (found) {
    // Between it and the next play (the user, 2026-11-29: "I set time to 6:30 but the game clock says otherwise"): as far between
    // their moments as the clock typed is between their clocks, the span ending SAFETY_MS short of the next, so it never comes early.
    const t1 = playMoment(found);
    const t2 = next ? playMoment(next) : null;
    const [c1, c2] = [clockSeconds(found.clock)!, next ? clockSeconds(next.clock) : null];
    if (t1 == null || t2 == null || c2 == null || c1 === c2 || t2 - SAFETY_MS <= t1) return t1;
    const f = Math.max(0, Math.min(1, (c1 - want) / (c1 - c2)));
    return t1 + f * (t2 - SAFETY_MS - t1);
  }
  const first = plays.indexOf(inPeriod[0]);
  const before = first > 0 ? playMoment(plays[first - 1]) : null;
  return before ?? playMoment(inPeriod[0]);
}

/**
 * Baseball (no clock): the first pitch of a half-inning, as someone taps it watching: that half's first play, so its plays come
 * as they happened from there. ESPN's first is the half's own start ("Top of the 2nd inning"), stamped as it begins, a little
 * before the pitch, so the clock can only fall a moment behind their screen, never ahead. Null when the half has no play yet.
 */
export function momentAtHalf(plays: Pick<Play, "at" | "period" | "half">[], inning: number, half: "top" | "bottom"): Moment | null {
  const first = plays.find((p) => p.period === inning && p.half === half && playMoment(p) != null);
  return first ? playMoment(first) : null;
}

/** The game on someone's clock at their real time `wall`: `sport.reduce` of the plays up to its moment (the end's Infinity:
 *  every play; a clock stored badly, NaN: none), `sides` 0-0 before the first. */
export function stateOn(sport: TeamSport, plays: Play[], clock: GameClock, wall: number, sides: string[] = []): GameState {
  return sport.reduce(plays, momentOf(clock, wall), sides);
}

/* ---- For the engine's live pieces (A15): a question open between two moments, a call stamped with its moment. ---- */

/** A stretch of a game's clock a question is open in: from `opens` up to `closes` (null: from the start; until the end). The
 *  engine resolves a spec's words ("minute 30", "the last 10 minutes", "this at-bat") to moments; the clock only compares. */
export interface GameWindow {
  opens: Moment | null;
  closes: Moment | null;
}

/** Whether a moment is in a window: from its opening, up to but not at its close. */
export function isOpen(w: GameWindow, at: Moment): boolean {
  return (w.opens == null || at >= w.opens) && (w.closes == null || at < w.closes);
}

/** Whether someone's clock has reached a window's close: their own lock, so a later watch locks as late as their TV does. */
export function isLocked(w: GameWindow, clock: GameClock, wall: number): boolean {
  return w.closes != null && momentOf(clock, wall) >= w.closes;
}

/** A call stamped with its moment: the game's moment on the caller's clock (what it's judged by), the real time it was made, and
 *  which clock it was (live calls trust the viewer's clock: the plan's risk, and the stakes stay social). */
export interface Stamp {
  at: Moment;
  wall: number;
  mode: GameClock["mode"];
}

export function stamp(clock: GameClock, wall: number): Stamp {
  return { at: momentOf(clock, wall), wall, mode: clock.mode };
}

/** How early in a window a moment came: 1 at its opening, 0 at its close (earlier worth more: the engine's scoring decides how
 *  much); null outside it, or for a window without both ends. */
export function earliness(w: GameWindow, at: Moment): number | null {
  if (w.opens == null || w.closes == null || w.closes <= w.opens || !isOpen(w, at)) return null;
  return (w.closes - at) / (w.closes - w.opens);
}

/** A unit's stretch (an at-bat, a drive, a possession: a Play's `unit`): from its first play's moment to its last's, when its
 *  outcome became known; null when no timed play has it. */
export function unitWindow(plays: Play[], unit: string): GameWindow | null {
  let opens: Moment | null = null;
  let closes: Moment | null = null;
  for (const p of plays) {
    if (p.unit !== unit) continue;
    const t = msOf(p.at);
    if (t == null) continue;
    if (opens == null) opens = t;
    closes = t;
  }
  return opens == null ? null : { opens, closes };
}
