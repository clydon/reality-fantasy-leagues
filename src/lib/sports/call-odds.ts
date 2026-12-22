import type { Play } from "./sport";
import FIT from "./call-odds.json";

// How likely each answer to a call is (the user, 2026-12-21: "show projections or odds of one prediction vs the other"): how a side's
// next drive ends, who wins the 2nd half, and a number over its line, in whole percent. NFL only: the rates are the 2025 season's own, every drive of its 285
// games as the app settles them (window.ts windowCall) and each game's line, fitted by scripts/dev-test/call-odds.js (which writes
// call-odds.json and checks them against games they never saw). Pure. No number where nothing's known to say it from.

/** How a drive ends, in the order the fit has them (make-game.ts callOptions' answers). */
export const ENDS = ["Touchdown", "Field goal", "Punt", "Turnover"] as const;

/** The game's line: the home side's expected margin (3.5: favoured by it; -3.5: the away side is), and its total. */
export interface GameLine {
  homeBy: number | null;
  total: number | null;
}

/** Never surer than this, either way: a call's a guess. */
const LEAST = 3;
const MOST = 95;

/** Percents from chances: whole, adding to 100, each 3 to 95. */
export function percents(chances: number[]): number[] {
  const sum = chances.reduce((n, x) => n + x, 0) || 1;
  const raw = chances.map((x) => Math.min(MOST, Math.max(LEAST, (100 * x) / sum)));
  // What the floor added comes off the others, by their size.
  const over = raw.reduce((n, x) => n + x, 0) - 100;
  const room = raw.map((x) => (over > 0 ? x - LEAST : MOST - x));
  const all = room.reduce((n, x) => n + x, 0) || 1;
  const fit = raw.map((x, i) => x - (over * room[i]) / all);
  // Rounded so they add up: the biggest remainders go up.
  const out = fit.map((x) => Math.floor(x + 1e-9));
  const order = fit.map((x, i) => [x - out[i], i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const short = 100 - out.reduce((n, x) => n + x, 0);
  for (let k = 0; k < short; k++) out[order[k][1]]++;
  return out;
}

type DrivePlay = Pick<Play, "kind" | "period" | "clock" | "score" | "spot">;
const clockS = (c: string | null) => {
  const m = /^(\d+):(\d+)/.exec(c ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};

/** What's known of a side's next drive as it's asked: `plays` up to now, `team` the side's id, `home` the home side's. */
export function driveFeatures(plays: DrivePlay[], team: string, home: string, line: GameLine): number[] {
  const p = plays[plays.length - 1];
  // The last snap or kick: a timeout or a quarter's end says where the ball is only through it.
  let i = plays.length - 1;
  while (i > 0 && plays[i].spot?.sport !== "football") i--;
  const spot = plays[i].spot?.sport === "football" ? plays[i].spot : null;
  const ball = spot?.sport === "football" ? spot.ball : null;
  const yard = spot?.sport === "football" ? spot.yardLine : null;
  const half = p.kind === "end-of-half";
  const before = plays[i - 1];
  const kicked = half || (!!before && Object.entries(plays[i].score).some(([t, n]) => (before.score[t] ?? 0) !== n));
  // Yards from the end zone `team` is after.
  const toGo = yard == null ? null : team === home ? 100 - yard : yard;
  const theirs = !kicked && ball === team && toGo != null && plays[i].kind !== "kickoff";
  const z = theirs ? (toGo - 70) / 25 : 0;
  // During the other side's drive: how far that has come, since a stop near its own end leaves this side close.
  const w = !kicked && !theirs && toGo != null ? (50 - toGo) / 25 : 0;
  const period = half ? 3 : p.period;
  const left = half ? 1800 : (period % 2 === 1 ? 900 : 0) + (/^end/.test(p.kind) ? 0 : clockS(p.clock));
  const short = period <= 2 ? Math.max(0, 1 - left / 600) : 0;
  const late = period >= 3 ? Math.max(0, 1 - left / 900) : 0;
  const up = Object.entries(p.score).reduce((n, [t, v]) => n + (t === team ? v : -v), 0);
  const points = line.total == null || line.homeBy == null ? 0 : ((line.total + (team === home ? line.homeBy : -line.homeBy)) / 2 - 22.5) / 5;
  return [1, theirs ? 1 : 0, z, z * z, !theirs && !kicked ? 1 : 0, w, short, late, up < 0 && up >= -8 ? late : 0, up < -8 ? late : 0, points];
}

/** The four ways a drive ends, as chances adding to 1 (ENDS' order; the last class is the fit's nothing). */
export function driveChances(x: number[], fit: number[][] = FIT.drive): number[] {
  const e = [...fit.map((w) => w.reduce((n, a, i) => n + a * x[i], 0)), 0];
  const top = Math.max(...e);
  const y = e.map((v) => Math.exp(v - top));
  const sum = y.reduce((n, v) => n + v, 0);
  return y.map((v) => v / sum);
}

/** How a side's next drive usually ends from here: whole percent by answer. */
export function driveOdds(plays: DrivePlay[], team: string, home: string, line: GameLine): Record<string, number> | null {
  if (!plays.length) return null;
  const pc = percents(driveChances(driveFeatures(plays, team, home, line)));
  return Object.fromEntries(ENDS.map((k, i) => [k, pc[i]]));
}

/** How likely a number is to go over a line the picker set (call-prompt.ts), whole percent. Its lines are set where a season's went over as
 *  often as not (23,000 asks: 50% of passing, rushing and receiving yards alike), so a player's is even; points come in 3s and 7s, so
 *  both teams' lean a little by the number itself (7 or more happens more than 8 or more). */
export function lineOdds(stat: string, line: number, points: Record<string, number> = FIT.points): Record<string, number> {
  const over = (stat === "score" ? points[String(Math.floor(line) + 1)] : null) ?? 50;
  return { over, under: 100 - over };
}

/** Each side's chance to win the 2nd half, whole percent, from the line's margin (a tie counts for nobody, so the two add to 100).
 *  Null without a line. */
export function halfOdds(away: string, home: string, line: GameLine, fit: { home: number; by: number } = FIT.half): Record<string, number> | null {
  if (line.homeBy == null) return null;
  const h = 1 / (1 + Math.exp(-(fit.home + fit.by * line.homeBy)));
  const pc = percents([1 - h, h]);
  return { [away]: pc[0], [home]: pc[1] };
}
