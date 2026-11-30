// The NFL's game clock between ESPN's updates (the user, 2026-11-29: "I'd love a way to show an estimated time for NFL ... See if we
// can get within an acceptable threshold"). ESPN's own clock moves in jumps, every 5 to 20 seconds, and its plays come after them,
// so a live view's clock would stand still and leap. This runs it on between them by the rules that stop it: an incomplete pass, a
// score, a turnover or a kick, a timeout, the end of a quarter, a pre-snap foul, and out of bounds late in a half; anything else
// (a run, a catch in bounds) leaves it running, but never past the 40-second play clock after the last play (a longer wait without
// a snap is the clock stopped: an injury, a review, a break). Live, it runs from when ESPN's clock last changed (ESPN updates it
// every 5 to 20 seconds even while it runs, so its standing still says nothing: measured live, 2026-11-29).
//
// Measured on the 14 NFL games of 2026-11-29 (scripts/dev-test/nfl-clock-eval.js: each event's clock against the estimate made
// from the one before it): within 5 seconds of the real clock 86% of the time, within 10 seconds 91%; the misses are mostly a
// timeout called after a break (the clock runs on to the play clock's 40 s, then the timeout's own clock corrects it).

/** The play clock: the longest the game clock runs after a play with no snap (40 s, and a little for the feed). */
export const PLAY_CLOCK_MS = 42_000;

/** "12:22" as seconds; null for anything else. */
export const nflSeconds = (c: string | null | undefined): number | null => {
  const m = /^(\d+):(\d{1,2})$/.exec((c ?? "").trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** Whether the clock stops after a play (until the next snap), from its words, the quarter and the clock at it. */
export function clockStopsAfter(text: string, quarter: number, clock: number): boolean {
  const t = text.toLowerCase();
  // Out of bounds stops it only in the last two minutes of the first half and the last five of the second (it restarts at the
  // ready-for-play signal otherwise).
  const late = (quarter === 2 && clock <= 120) || (quarter >= 4 && clock <= 300);
  if (/incomplete|spiked/.test(t)) return true;
  if (/timeout|two-minute|end quarter|end of (half|game|quarter)|end game/.test(t)) return true;
  if (/touchdown|field goal|extra point|two-point|safety|kick\)|\byd .*(return|run|pass)\b.*\(/.test(t)) return true;
  // A fumble its own side falls on ("and recovers") leaves it running.
  if (/punts|kicks|intercepted|turnover on downs/.test(t) || (/fumbles|recovered by/.test(t) && !/and recovers/.test(t))) return true;
  if (/false start|encroachment|delay of game|neutral zone|illegal formation|illegal shift|offside/.test(t)) return true;
  if (/(ran|pushed|out of bounds|\bob\b)/.test(t)) return late;
  if (/penalty/.test(t) && /no play/.test(t)) return late;
  return false;
}

/** Whether a play is a snap (it takes its own seconds off the clock), not a timeout or a marker. */
const isSnap = (text: string) => !/^(timeout|end |end$|two-minute|official timeout)/i.test(text.trim()) && !/^\s*end (quarter|of)/i.test(text);

/** About how long a snap takes off the clock when it stops it after (an incomplete pass's flight). */
const SNAP_S = 5;
/** Out of bounds outside the late minutes: the clock stops until the ball's spotted (the ready-for-play signal: NFL Rule 4), then
 *  runs. About this long held (tuned on nfl-clock-eval.js's games). */
export const SPOT_PAUSE_S = 4;
const outOfBounds = (t: string) => /(ran|pushed|out of bounds|\bob\b)/.test(t.toLowerCase());

export interface ClockAnchor {
  /** The clock (seconds) as last known, and when it was (ms): live, when ESPN's clock last changed; or a play's, at its time. */
  clock: number;
  at: number;
  /** The last play: its words, its clock (seconds) and when ESPN logged it (ms). */
  play: { text: string; clock: number; at: number } | null;
  quarter: number;
}

/** The clock at `now` (seconds, never below 0): the anchor run on while the clock runs, held where it stops. */
export function estimateNflClock(a: ClockAnchor, now: number): number {
  if (a.clock <= 0) return 0;
  // ESPN's clock changed after the last play: ESPN moves it at the snap, before the play reaches its list, so the clock is running
  // (holding here instead put the estimate 40 s behind on every play: Raiders-Browns, 2026-11-29). On from that change, to the
  // play clock; a stoppage after it (a break, an injury) costs one run-on of up to the play clock until the next change.
  if (a.play && a.at > a.play.at + 1000) return Math.max(0, a.clock - Math.min(Math.max(0, now - a.at), PLAY_CLOCK_MS) / 1000);
  const stopped = a.play ? clockStopsAfter(a.play.text, a.quarter, a.play.clock) : false;
  if (stopped) {
    // A play that stopped it, and the anchor's the play itself: its own seconds come off (the clock as the ball fell incomplete).
    const own = stopped && a.play && a.at === a.play.at && isSnap(a.play.text) ? SNAP_S : 0;
    return Math.max(0, a.clock - own);
  }
  // Running: on from the anchor, but never past the play clock after the last play; out of bounds early, held until the spot.
  const since = a.play ? a.play.at : a.at;
  const room = Math.max(0, since + PLAY_CLOCK_MS - a.at);
  const pause = a.play && a.at === a.play.at && outOfBounds(a.play.text) ? SPOT_PAUSE_S * 1000 : 0;
  return Math.max(0, a.clock - Math.min(Math.max(0, now - a.at - pause), room) / 1000);
}

/** Live, how far the clock runs on from ESPN's value before the next one is waited for (tuned on Raiders-Browns' recorded feed:
 *  42, the play clock, put more of ESPN's next values above the estimate, a clock ticking back up). */
export const LIVE_RUN_S = 35;

/** A break in the play list: the clock's held through it (a TV break, a timeout, the two-minute warning, a quarter's end). */
const isBreak = (text: string) => /^\s*(official timeout|timeout #|two-minute warning|end (quarter|of|game|half))/i.test(text);

export interface LiveClockAnchor {
  /** ESPN's clock (seconds) and when it last changed (ms). */
  clock: number;
  changedAt: number;
  quarter: number;
  /** The newest play in ESPN's list (its quarter: the last quarter's stays newest into the next's first snap), and when it first
   *  appeared there (ms). */
  play: { text: string; clock: number; quarter: number } | null;
  playSince: number | null;
}

/**
 * The NFL's clock live, between ESPN's values (the user, 2026-11-29: "identify moments that threw our prediction off ... and wait
 * until the next official play comes in with the accurate time"). ESPN's live feed shows the clock at each snap 20 to 60 s after it,
 * and the snapped play 0 to 40 s after that, so the clock only runs once that play's in and its rule says it runs: held until then;
 * held through a break (a TV timeout, a team's, the two-minute warning, a quarter's end: every long wait on Raiders-Browns started
 * with one, in the list within 20 s); and a few seconds off and held after a play that stops it. A newer play than ESPN's clock
 * (a timeout after the snap, say) is the anchor itself. Never more than LIVE_RUN_S on, then ESPN's next value is waited for.
 *
 * On Raiders-Browns' first half (nfl-clock-replay.js, 47 changes): ESPN's next value a median 9 s from the estimate when it lands,
 * 90% within 20 s, never over 32 s; ESPN's own frozen clock a median 30 s, up to 52; running on from every change (the first live
 * try) a median 21 s, up to 222, and back up more than 3 s on 64% of them.
 */
export function liveNflClock(a: LiveClockAnchor, now: number): number {
  const p = a.play && a.play.quarter === a.quarter ? a.play : null;
  // The newer of the two: ESPN's clock, or a play past it (the list ahead of the scoreboard).
  // (Never a quarter's end at 0:00: it can reach the list after ESPN's clock is the next quarter's.)
  const ahead = p != null && a.playSince != null && p.clock < a.clock && !(p.clock === 0 && isBreak(p.text));
  const clock = ahead ? p.clock : a.clock;
  const since = ahead ? a.playSince! : a.changedAt;
  if (clock <= 0) return 0;
  // The play snapped at this clock isn't in yet: held.
  if (!p || p.clock !== clock) return clock;
  if (isBreak(p.text)) return clock;
  const gone = Math.max(0, now - since) / 1000;
  if (clockStopsAfter(p.text, a.quarter, p.clock)) return Math.max(0, clock - (isSnap(p.text) ? Math.min(gone, SNAP_S) : 0));
  // Running: from the change of ESPN's clock, its snap; or from when the play came in, when that was long after (a play after a
  // break, at the clock it was held at, has no change of its own).
  const from = a.playSince != null && a.playSince - since > PLAY_CLOCK_MS ? a.playSince : since;
  return Math.max(0, clock - Math.min(Math.max(0, now - from) / 1000, LIVE_RUN_S));
}
