// The NBA's (and WNBA's) game clock between ESPN's updates, as nfl-clock.ts does the NFL's (the user, 2026-11-29: "Same for other
// games we can observe"). The clock runs while the ball's live: after a rebound, a steal, a made basket (but in the last two
// minutes of the fourth quarter and overtime, when a made basket stops it), and from the inbound after a substitution or a last
// made free throw. A whistle stops it until the inbound: a foul, a timeout, a violation, a dead-ball turnover, the ball out of
// bounds (a team rebound), a jump ball, a review. It never runs past the 24-second shot clock after the last event.
//
// Measured on the NBA games of 2026-11-29 (scripts/dev-test/nfl-clock-eval.js --sport=nba): within 5 seconds 86% of the time,
// within 10 seconds 92%.
import type { ClockAnchor } from "./nfl-clock";

/** The shot clock: the longest the game clock runs after an event with no other (a little for the feed). */
export const SHOT_CLOCK_MS = 24_000;

/** "5:32" or a last minute's "41.3" as seconds; null for anything else. */
export const nbaSeconds = (c: string | null | undefined): number | null => {
  const t = (c ?? "").trim();
  const m = /^(\d+):(\d{1,2})(?:\.\d+)?$/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const s = /^(\d{1,2}(?:\.\d+)?)$/.exec(t);
  return s ? Number(s[1]) : null;
};

/** After an event: the clock held until the next one, or running (after `pause` seconds: the inbound). */
export function nbaAfter(text: string, quarter: number, clock: number): { hold: boolean; pause: number } {
  const t = text.toLowerCase();
  const late = quarter >= 4 && clock <= 120;
  if (/free throw/.test(t)) {
    const last = /free throw (\d) of \1\b/.test(t);
    return last && /makes/.test(t) && !late ? { hold: false, pause: 3 } : { hold: true, pause: 0 };
  }
  if (/enters the game|substitution/.test(t)) return { hold: false, pause: 25 };
  if (/team rebound/.test(t)) return { hold: true, pause: 0 };
  if (/turnover/.test(t) && /steal/.test(t)) return { hold: false, pause: 0 };
  if (/foul|timeout|violation|turnover|out of bounds|jump ball|end of|instant replay|challenge|delay|technical|ejection/.test(t)) return { hold: true, pause: 0 };
  if (/makes/.test(t) && late) return { hold: true, pause: 0 };
  return { hold: false, pause: 0 };
}

/** The clock at `now` (seconds, never below 0): the anchor run on while the ball's live, held at a whistle. */
export function estimateNbaClock(a: ClockAnchor, now: number): number {
  if (a.clock <= 0) return 0;
  // ESPN's clock changed after the last event: it's running now; on from that change, to the shot clock.
  if (a.play && a.at > a.play.at + 1000) return Math.max(0, a.clock - Math.min(Math.max(0, now - a.at), SHOT_CLOCK_MS) / 1000);
  const after = a.play ? nbaAfter(a.play.text, a.quarter, a.play.clock) : { hold: false, pause: 0 };
  if (after.hold) return a.clock;
  const since = a.play ? a.play.at : a.at;
  const room = Math.max(0, since + SHOT_CLOCK_MS - a.at);
  const pause = a.play && a.at === a.play.at ? after.pause * 1000 : 0;
  return Math.max(0, a.clock - Math.min(Math.max(0, now - a.at - pause), room) / 1000);
}
