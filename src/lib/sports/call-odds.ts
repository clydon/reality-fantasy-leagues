import type { Play } from "./sport";
import FIT from "./call-odds.json";

// How likely each answer to a call is (the user, 2026-12-21: "show projections or odds of one prediction vs the other"), from the plays up
// to your moment, the game's line and the week's projections, so every phone at that play says the same. The NFL's own rates: 2025's
// games as the app settles them (window.ts windowCall), fitted by scripts/dev-test/call-odds.js, which writes call-odds.json and holds it
// against weeks it never saw. One model a kind of question, the better of the two that were tried on the same weeks
// (docs/design-round/midgame-calls-build.md): how a drive ends, whether it scores, a number getting to its target, who has more of it by
// then, which side scores more in the 2nd half, who scores next, a side scoring again. Pure. Nothing where there's nothing to say it from.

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

/** How a drive ends, as chances adding to 1, in FIT.ends' order: a touchdown, a field goal made, a punt, a turnover, a try missed, and the
 *  half running out on it. */
export function driveChances(x: number[], fit: number[][] = FIT.drive): number[] {
  const e = fit.map((w) => w.reduce((n, a, i) => n + a * x[i], 0));
  const top = Math.max(...e);
  const y = e.map((v) => Math.exp(v - top));
  const sum = y.reduce((n, v) => n + v, 0);
  return y.map((v) => v / sum);
}
/** Those as a call on its end has them (ENDS): a try is a field goal, made or not, and the half running out counts for nobody. */
export function fourEnds(c: number[]): number[] {
  const four = [c[0], c[1] + c[4], c[2], c[3]];
  const sum = four.reduce((n, v) => n + v, 0);
  return four.map((v) => v / sum);
}

/** How a side's next drive usually ends from here: whole percent by answer. */
export function driveOdds(plays: DrivePlay[], team: string, home: string, line: GameLine): Record<string, number> | null {
  if (!plays.length) return null;
  const pc = percents(fourEnds(driveChances(driveFeatures(plays, team, home, line))));
  return Object.fromEntries(ENDS.map((k, i) => [k, pc[i]]));
}

/** How likely a side's next drive is to score. */
export function scoreChance(plays: DrivePlay[], team: string, home: string, line: GameLine): number {
  const c = driveChances(driveFeatures(plays, team, home, line));
  return c[0] + c[1];
}

/** How the score stands for a side as a number of its players' is asked about: any 1st half, then trailing by 7 or more, close, or ahead by
 *  7 or more (it stops throwing). Both teams' points: the 1st half, or after it. */
export type Cell = "first" | "trail" | "close" | "ahead" | "after";
type Reach = Record<string, number[]>;
const reachOf = (stat: string, cell: Cell, fit: Reach) => fit[`${stat}:${cell}`] ?? null;

/** A number getting `need` more, where `base` was expected of the time left: FIT.reach has what a season's came to over what was expected,
 *  least to most, by the stat and the score. */
export function reachChance(stat: string, cell: Cell, need: number, base: number, fit: Reach = FIT.reach): number {
  const q = reachOf(stat, cell, fit);
  if (!q || base <= 0) return 0.5;
  const r = need / base;
  const i = q.findIndex((x) => x >= r);
  const at = i < 0 ? 1 : i === 0 ? 0 : (i - 1 + (r - q[i - 1]) / Math.max(1e-6, q[i] - q[i - 1])) / (q.length - 1);
  return Math.min(0.97, Math.max(0.03, 1 - at));
}

/** One of two people ending with more of a stat than the other: what each has, and what was expected of each in the time left. Every way
 *  the season's went for one against every way it went for the other, a tie left out (it counts for nobody). */
export function moreChance(stat: string, a: { has: number; base: number; cell: Cell }, b: { has: number; base: number; cell: Cell }, fit: Reach = FIT.reach): number {
  const ways = (x: typeof a) => {
    const q = reachOf(stat, x.cell, fit);
    return q ? q.slice(1).map((v, i) => x.has + x.base * ((v + q[i]) / 2)) : [x.has + x.base];
  };
  const [p, q] = [ways(a), ways(b)];
  let [won, lost] = [0, 0];
  for (const x of p) for (const y of q) if (Math.round(x) !== Math.round(y)) x > y ? won++ : lost++;
  return won + lost ? Math.min(0.97, Math.max(0.03, won / (won + lost))) : 0.5;
}

const sig = (w: number[], x: number) => 1 / (1 + Math.exp(-(w[0] + w[1] * x)));
/** A side a score behind scoring again with this long left (seconds). */
export const againChance = (left: number) => sig(FIT.again, left);
/** The side with the ball scoring next, by the yards its attack and the other's are projected. */
export const nextChance = (off: number, def: number) => sig(FIT.next, (off - def) / 60);
/** A touchdown in a half's last two minutes. */
export const touchdownChance = () => FIT.touchdown;

/** The home side scoring more in the 2nd half, from the line's margin; even without a line. */
export const halfChance = (line: GameLine, fit: { home: number; by: number } = FIT.half) => (line.homeBy == null ? 0.5 : 1 / (1 + Math.exp(-(fit.home + fit.by * line.homeBy))));
