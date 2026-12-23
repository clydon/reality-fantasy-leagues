import type { Play } from "./sport";
import FIT from "./call-odds.json";

// How likely each answer to a call is (the user, 2026-12-21: "show projections or odds of one prediction vs the other"), from the plays up
// to your moment, the game's line and the week's projections, so every phone at that play says the same. The NFL's own rates: 2025's
// games as the app settles them (window.ts windowCall), fitted by scripts/dev-test/call-odds.js, which writes call-odds.json and holds it
// against weeks it never saw, by kind of question and by the part of the game it's asked over (docs/design-round/midgame-calls-build.md):
// how a drive ends, whether it scores, a number getting to its target, who has more of it by then, which side scores more in the 2nd
// half, who scores next, a side scoring again, a touchdown before the half. Pure. Nothing where there's nothing to say it from.
//
// A number's in two steps. What's to come of it by then: its share of the clock between the two moments (a 1st quarter has 20% of a
// game's points and a 2nd 30%), how the score stands, and whose ball it is. Then how likely that is to be enough.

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

const STOPPED = /timeout|warning|^end/;
/** The last snap or kick, and where it left the ball: a stoppage says so only through it (after a score it has the kick's own spot). */
function lastSpot(plays: DrivePlay[]) {
  let i = plays.length - 1;
  while (i > 0 && (STOPPED.test(plays[i].kind) || plays[i].spot?.sport !== "football")) i--;
  const spot = plays[i].spot?.sport === "football" ? plays[i].spot : null;
  const half = plays[plays.length - 1].kind === "end-of-half";
  const before = plays[i - 1];
  const kicked = half || (!!before && Object.entries(plays[i].score).some(([t, n]) => (before.score[t] ?? 0) !== n));
  return { i, half, kicked, ball: spot?.sport === "football" ? spot.ball : null, yard: spot?.sport === "football" ? spot.yardLine : null };
}

/** Where the ball is as something's asked: whose, and how far that side has to go. A kick to come (after a score, at the half) is `next`'s, the
 *  side that gets it, from its own 25. */
export interface Ball {
  team: string | null;
  toGo: number;
}
export function ballAt(plays: DrivePlay[], home: string, next: string | null): Ball {
  const { ball, yard, kicked } = lastSpot(plays);
  return kicked || yard == null || !ball ? { team: next, toGo: 75 } : { team: ball, toGo: ball === home ? 100 - yard : yard };
}

/** What's known of a side's next drive as it's asked: `plays` up to now, `team` the side's id, `home` the home side's. */
export function driveFeatures(plays: DrivePlay[], team: string, home: string, line: GameLine): number[] {
  const p = plays[plays.length - 1];
  const { i, ball, yard, half, kicked } = lastSpot(plays);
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

/** How much of a usual game's comes by a moment of its clock (seconds gone): points and passing by the minute (FIT.share: next to nothing as
 *  a half's first drive sets off, three times the usual in its last two minutes), running by the clock. */
export function shareBy(stat: string, gone: number): number {
  const q = (FIT.share as Record<string, number[]>)[stat === "RECYDS" ? "PYDS" : stat];
  const m = Math.min(60, Math.max(0, gone / 60));
  const i = Math.min(59, Math.floor(m));
  return q ? q[i] + (q[i + 1] - q[i]) * (m - i) : m / 60;
}
const between = (stat: string, from: number, to: number) => shareBy(stat, to) - shareBy(stat, from);
/** The seconds of a half, and of one's first drive, which the clock's share already has. */
const HALF = 1800;
const OPENS = 300;

/** Both teams' points still to come between two moments: the book's total by the clock, fewer to the game's end the further apart they are,
 *  a drive having to start over taken off (none of it as a half begins), and a side near the goal line added. */
export function pointsToCome(total: number, from: number, to: number, apart: number, ball: Ball): number {
  const { late, place } = FIT.points;
  const near = Math.max(0, 1 - ball.toGo / 75);
  return Math.max(0.5, total * between("score", from, to) * (to >= 2 * HALF ? late[0] + late[1] * apart : 1) + place[0] * Math.min(1, (from % HALF) / OPENS) + place[1] * near * near);
}
/** So many more points when that's what's to come: each number asked about has its own two, since points land on 7, 10, 13 and 17. */
export function pointsChance(more: number, toCome: number): number {
  const w = (FIT.points.more as Record<string, number[]>)[more];
  return w ? kept(sig(w, Math.sqrt(toCome))) : 0.5;
}

/** How a side stands as its players' numbers are asked about. To the half, and to the 3rd quarter's end, the score hardly matters; to the
 *  game's end a side behind by 7 or more throws and one ahead by 7 or more runs. */
export type Cell = "first" | "third" | "trail" | "close" | "ahead";
type Reach = Record<Cell | "ball" | "spread", number>;
const reachOf = (stat: string) => (FIT.reach as Record<string, Reach>)[stat];

/** A player's yards still to come between two moments, the middle of what they come to: his whole game as it looks now (`whole`) by the
 *  clock and the score, and a part of a drive more where his side has the ball or is about to, less where the other has. */
export function yardsToCome(stat: string, whole: number, from: number, to: number, cell: Cell, team: string, ball: Ball): number {
  const f = reachOf(stat);
  const theirs = ball.team == null ? 0 : ball.team === team ? 1 : -1;
  const turn = (theirs * (Math.min(75, ball.toGo) - 45)) / 30;
  return Math.max(0.5, whole * (between(stat, from, to) * f[cell] + f.ball * turn));
}
/** `need` more yards when that's what's to come. On the square root of both the season is as uneven over ten minutes as over thirty, so one
 *  spread a stat does for every length: a quarter's number is far less sure than a half's. */
export const reachChance = (stat: string, need: number, toCome: number): number => kept(sig([0, 1 / reachOf(stat).spread], Math.sqrt(toCome) - Math.sqrt(Math.max(0, need))));

/** One of two people ending with more of a stat than the other: what each has, and what's to come of it. Forty ways it goes for one against
 *  forty for the other, a tie left out (it counts for nobody). */
export function moreChance(stat: string, a: { has: number; toCome: number }, b: { has: number; toCome: number }): number {
  const { spread } = reachOf(stat);
  const ways = (x: typeof a) => Array.from({ length: 40 }, (_, i) => x.has + Math.max(0, Math.sqrt(x.toCome) + spread * Math.log((i + 0.5) / (39.5 - i))) ** 2);
  const [p, q] = [ways(a), ways(b)];
  let [won, lost] = [0, 0];
  for (const x of p) for (const y of q) if (Math.round(x) !== Math.round(y)) x > y ? won++ : lost++;
  return won + lost ? kept(won / (won + lost)) : 0.5;
}

const sig = (w: number[], x: number) => 1 / (1 + Math.exp(-(w[0] + w[1] * x)));
/** Never as good as certain. */
const kept = (p: number) => Math.min(0.97, Math.max(0.03, p));
/** A side a score behind late scoring again: whether it has the ball, or is about to. */
export const againChance = (theirs: boolean) => sig(FIT.again, theirs ? 1 : -1);
/** The side that gets the kick after a score scoring next, by what the book favours it by (minus: the other side is). */
export const nextChance = (by: number) => sig(FIT.next, by);
/** A touchdown in a half's last two minutes, by how far the side with the ball has to go. */
export const touchdownChance = (toGo: number) => sig(FIT.touchdown, Math.max(0, 1 - toGo / 75) ** 2);

/** The home side scoring more in the 2nd half, from the line's margin; even without a line. */
export const halfChance = (line: GameLine) => sig([0, FIT.half], line.homeBy ?? 0);
