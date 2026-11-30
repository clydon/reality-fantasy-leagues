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
