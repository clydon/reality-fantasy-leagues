import type { ProjectedPlayer } from "@/lib/sports/projections";
import type { Play, Stats } from "@/lib/sports/sport";
import { FAIR, againChance, driveChances, nextChance, reachChance, touchdownChance } from "./chances";

// Dev only: the question maker the mid-game calls' mocks are drawn from (docs/design-round/midgame-calls.md). It starts from the first
// version's picker (branch midgame-v1, src/lib/sports/call-prompt.ts: the breaks, the projection moved by the game so far) and changes
// what the proof said to: two answers always, a total to reach rather than a part's own number ("50 by halftime?", with the number so far
// said), lines that know the score, and shorter parts. The kept version is that file: these rules move there once a look is picked.
//
// Pure: the same plays, projections and calls give the same questions, so every phone agrees with no server's help.
// Football only. Proof: scripts/dev-test/midgame-maker.js (its numbers fitted on 2025's 272 games, tried on Week 15 of 2026).

export interface Side {
  id: string;
  /** "Cowboys". */
  short: string;
  abbr?: string | null;
}
export interface Person {
  id: string;
  name: string;
  team: string | null;
}
export interface MakerIn {
  /** The game's plays up to a moment, in order. */
  plays: Play[];
  /** Away first. */
  sides: Side[];
  /** The pregame line's total. */
  total: number | null;
  projections: ProjectedPlayer[];
  people: Person[];
  /** Those the injury list has out (ids), as the plays say them so far. */
  out?: Set<string>;
  /** The couch's own calls on this game: when each was made (ms, the game's time). They quiet the app's. */
  calls?: { at: number }[];
  /** Someone else on the couch is watching: now and then a call to make instead of one to answer. */
  others?: boolean;
  pace?: Pace;
}
/** How often: at least this much game clock (seconds) and real time (ms) after the app's last one. */
export interface Pace {
  clock: number;
  real: number;
}
export const PACES = { calm: { clock: 9 * 60, real: 18 * 60_000 }, usual: { clock: 5 * 60, real: 9 * 60_000 }, lots: { clock: 150, real: 5 * 60_000 } } satisfies Record<string, Pace>;
/** After a call someone on the couch made, the app's wait this long. */
export const QUIET_MS = 10 * 60_000;

export type Kind = "drive" | "player" | "points" | "half" | "touchdown" | "again" | "next";
type Until = { kind: "drive" } | { kind: "score" } | { kind: "period"; period: number } | { kind: "end" };

export interface Question {
  /** The break's play id. */
  id: string;
  /** An invitation: a call to make, its answers waiting for others. */
  invite?: boolean;
  kind: Kind;
  at: number;
  period: number;
  clock: string;
  /** What's true now, in a line ("Lamb has 48 receiving yards"), and the question ("75 by halftime?"). */
  lead: string;
  ask: string;
  /** The question on its own, for the Calls chip and the bell ("Lamb: 75 receiving yards by halftime"). */
  title: string;
  answers: { value: string; label: string; team?: string }[];
  /** Its window's end: with the drive, at the next score, with a period (its last play), or with the game. */
  until: Until;
  /** What to watch climb: whose number, from what, to what. */
  track: { stat: string; who: string | null; from: number; to: number; unit: string } | null;
  team: string | null;
  person: string | null;
  /** What it's about how long, in words ("by halftime"). */
  by: string;
  /** What the chance of a total is worked out from: a whole game's number over the part's share, before its middle, and how the score
   *  stands ("first", "trail", "close", "ahead"). */
  basis?: { base: number; cell: string };
  /** A drive's: yards to the goal line where the ball is now; null when a kickoff comes first. */
  togo?: number | null;
  /** How likely each answer is, as things stand (chances.ts). */
  chances: Record<string, number>;
}

type Break = "score" | "turnover" | "quarter" | "half" | "two-minute" | "timeout";
const Q = 900;
export const clockS = (c: string | null | undefined) => {
  const m = /^(\d+):(\d+)/.exec(c ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const timeOf = (p: Play) => (p.at ? Date.parse(p.at) : NaN);
const total = (p: Play | undefined, sides: Side[]) => sides.reduce((n, s) => n + (p?.score?.[s.id] ?? 0), 0);
const ballOf = (p: Play) => (p.spot?.sport === "football" ? p.spot.ball : null);

export function breakAt(plays: Play[], i: number, sides: Side[]): Break | null {
  const p = plays[i];
  if (p.final) return null;
  if (p.kind === "end-of-half") return "half";
  if (p.kind === "end-period") return "quarter";
  if (p.kind === "two-minute-warning") return "two-minute";
  // The league's own long stops (a television break), never a team's.
  if (p.kind === "official-timeout") return "timeout";
  if (/^end|timeout/.test(p.kind)) return null;
  if (total(plays[i - 1], sides) !== total(p, sides)) return "score";
  const ball = ballOf(p);
  if (p.kind !== "punt" && p.kind !== "kickoff" && p.team && ball && ball !== p.team) return "turnover";
  return null;
}

/** The numbers a person's asked about: whose touches say they're playing, how much more is worth asking, the step a target sits on. */
export const NUMBERS = [
  { stat: "PYDS", touch: "PATT", touches: 6, least: 35, step: 25, words: "passing yards", usual: 230 },
  { stat: "RYDS", touch: "RATT", touches: 5, least: 14, step: 10, words: "rushing yards", usual: 65 },
  { stat: "RECYDS", touch: "TGT", touches: 2, least: 14, step: 10, words: "receiving yards", usual: 65 },
] as const;
type Num = (typeof NUMBERS)[number];

/** How far a game so far moves a projection: it counts as this many games beside the one being played (v1's). */
const STAYS = 1.5;
export const wholeGame = (projected: number, soFar: number, gone: number) => (projected * STAYS + soFar) / (STAYS + gone);

/** The middle result over the share of a whole game left in the part (2025's 272 games, every break a player could be asked at): the 1st
 *  half whatever the score; after it, trailing by 7 or more, close, ahead by 7 or more. A side ahead stops throwing. */
export const MIDDLE: Record<string, Record<string, number>> = {
  PYDS: { first: 1, trail: 1.38, close: 1.02, ahead: 0.55 },
  RYDS: { first: 0.74, trail: 0.48, close: 0.79, ahead: 0.8 },
  RECYDS: { first: 0.73, trail: 0.89, close: 0.75, ahead: 0.3 },
};
/** Both teams' points the same way. */
export const POINTS_MIDDLE = { first: 1.02, after: 1 };

export const surname = (n: string) => {
  const w = n.replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, "").trim().split(/\s+/);
  return /^st\.?$/i.test(w[w.length - 2] ?? "") ? w.slice(-2).join(" ") : (w[w.length - 1] ?? n);
};
export const plainName = (n: string) =>
  n
    .toLowerCase()
    .normalize("NFD")
    .replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, "")
    .replace(/[^a-z0-9]/g, "");

export interface Now {
  period: number;
  left: number;
  /** Seconds of regulation gone. */
  gone: number;
  between: boolean;
}

/** The part a total is asked over: to the end of this period while there's `least` seconds of it, else the next stop worth naming. */
export function partFor(now: Now, least: number): { until: Until; seconds: number; by: string } | null {
  const { period: p, left } = now;
  const END: Record<number, { until: Until; by: string }> = {
    1: { until: { kind: "period", period: 1 }, by: "by the end of the 1st quarter" },
    2: { until: { kind: "period", period: 2 }, by: "by halftime" },
    3: { until: { kind: "period", period: 3 }, by: "by the end of the 3rd quarter" },
    4: { until: { kind: "end" }, by: "by the end of the game" },
  };
  if (p > 4) return null;
  const first = now.between ? p + 1 : p;
  for (let n = first; n <= 4; n++) {
    const seconds = (now.between ? 0 : left) + (n - p) * Q;
    if (seconds >= least) return { ...END[n], seconds };
    // Never across the half: the half itself asks about the 2nd.
    if (n === 2) return null;
  }
  return null;
}

export const leadOf = (score: Record<string, number>, side: string, sides: Side[]) => {
  const other = sides.find((s) => s.id !== side);
  return (score[side] ?? 0) - (other ? (score[other.id] ?? 0) : 0);
};
export const cellOf = (period: number, between: boolean, lead: number) => ((between ? period + 1 : period) <= 2 ? "first" : lead <= -7 ? "trail" : lead >= 7 ? "ahead" : "close");
export const middleOf = (stat: string, period: number, between: boolean, lead: number) => MIDDLE[stat][cellOf(period, between, lead)];

const passer = (plays: Play[], team: string) => {
  for (let i = plays.length - 1; i >= 0; i--) {
    if (plays[i].team !== team) continue;
    const by = Object.entries(plays[i].deltas ?? {}).find(([, d]) => (d.PATT ?? 0) > 0);
    if (by) return by[0];
  }
  return null;
};

/** Everyone a number could be asked about now, with the whole game it looks like (shared with the fit). */
export function playersNow(o: MakerIn, plays: Play[], lines: Record<string, Stats>, now: Now): { who: Person; num: Num; soFar: number; whole: number; projected: number; name: string }[] {
  const out: ReturnType<typeof playersNow> = [];
  for (const who of o.people) {
    const l = lines[who.id];
    if (!l || !who.team || o.out?.has(who.id)) continue;
    const pr = o.projections.find((x) => x.side === who.team && plainName(x.name) === plainName(who.name));
    if (!pr) continue;
    for (const num of NUMBERS) {
      if (!pr[num.stat] || (l[num.touch] ?? 0) < num.touches) continue;
      if (num.stat === "PYDS" && passer(plays, who.team) !== who.id) continue;
      const two = o.people.some((x) => x.id !== who.id && lines[x.id] && surname(x.name) === surname(who.name));
      out.push({ who, num, projected: pr[num.stat], soFar: l[num.stat] ?? 0, whole: wholeGame(pr[num.stat], l[num.stat] ?? 0, now.gone / (4 * Q)), name: two ? `${who.name[0]}. ${surname(who.name)}` : surname(who.name) });
    }
  }
  return out;
}

const SCORES = [7, 10, 13, 17, 20, 24, 27, 31, 34];
const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];
/** The one of these whose chance is nearest to even (the first of two alike). */
const nearest = (xs: number[], p: (x: number) => number) => xs.reduce((a, b) => (Math.abs(p(b) - 0.5) < Math.abs(p(a) - 0.5) - 0.005 ? b : a));
const yesNo = (yes: number) => ({ yes, no: 1 - yes });
/** What a side's attack is meant to gain this week: its passer's yards and everyone's running. */
const attack = (o: MakerIn, side: string) => o.projections.filter((p) => p.side === side).reduce((n, p) => n + p.RYDS + (p.position === "QB" ? p.PYDS : 0), 0) || 290;
type Made = Omit<Question, "id" | "at" | "period" | "clock">;

/** Whose drive starts now: after a score whoever receives, after a turnover the side with the ball. */
function ballNext(plays: Play[], sides: Side[]): Side | null {
  let i = plays.length - 1;
  while (i > 0 && /timeout|warning|^end/.test(plays[i].kind)) i--;
  const p = plays[i];
  if (!p || p.kind === "kickoff" || p.kind === "punt") {
    const b = p ? ballOf(p) : null;
    return b ? (sides.find((s) => s.id === b) ?? null) : null;
  }
  const up = sides.find((s) => (p.score?.[s.id] ?? 0) > (plays[i - 1]?.score?.[s.id] ?? 0));
  if (up) return (p.score[up.id] ?? 0) - (plays[i - 1]?.score?.[up.id] ?? 0) === 2 && p.kind === "safety" ? up : (sides.find((s) => s.id !== up.id) ?? null);
  const ball = ballOf(p);
  return ball && ball !== p.team ? (sides.find((s) => s.id === ball) ?? null) : null;
}

/** Yards to the goal line for the side whose ball it is now; null after a score (a kickoff comes first). */
function toGo(plays: Play[], team: string, sides: Side[]): number | null {
  const p = [...plays].reverse().find((x) => !/timeout|warning|^end/.test(x.kind));
  const spot = p?.spot?.sport === "football" ? p.spot : null;
  if (!spot || spot.yardLine == null || spot.ball !== team || total(plays[plays.indexOf(p!) - 1], sides) !== total(p, sides)) return null;
  return sides[1].id === team ? 100 - spot.yardLine : spot.yardLine;
}

function makers(o: MakerIn, brk: Break, now: Now, plays: Play[], lines: Record<string, Stats>, used: Question[]): Record<Kind, () => Made | null> {
  const last = plays[plays.length - 1];
  const score = last.score ?? {};
  const sum = total(last, o.sides);
  const half = brk === "half";
  return {
    drive: () => {
      const s = ballNext(plays, o.sides);
      if (!s || (now.period % 2 === 0 && now.left < 180)) return null;
      const other = o.sides.find((x) => x.id !== s.id)!;
      const togo = toGo(plays, s.id, o.sides);
      const yes = driveChances({ togo, left: now.left + (now.period % 2 ? Q : 0), period: now.period, lead: leadOf(score, s.id, o.sides), off: attack(o, s.id), def: attack(o, other.id) }).scores;
      return { kind: "drive", chances: yesNo(yes), lead: `${s.short} get the ball`, ask: "Do they score on this drive?", title: `${s.short} score on their next drive`, answers: YES_NO, until: { kind: "drive" }, track: null, team: s.id, person: null, by: "this drive", togo };
    },
    next: () => {
      const s = ballNext(plays, o.sides);
      if (!s || (now.period === 4 && now.left < 480) || (now.period === 2 && now.left < 240) || brk === "turnover") return null;
      const lead = `${s.short} get the ball`;
      const p = nextChance(attack(o, s.id), attack(o, o.sides.find((x) => x.id !== s.id)!.id));
      return { kind: "next", chances: Object.fromEntries(o.sides.map((x) => [x.id, x.id === s.id ? p : 1 - p])), lead, ask: "Who scores next?", title: "Who scores next", answers: o.sides.map((x) => ({ value: x.id, label: x.short, team: x.id })), until: { kind: "score" }, track: null, team: null, person: null, by: "the next score" };
    },
    half: () =>
      half
        ? { kind: "half", chances: Object.fromEntries(o.sides.map((x) => [x.id, 0.5])), lead: "A tie counts for nobody", ask: "Who scores more in the 2nd half?", title: "Most points in the 2nd half", answers: o.sides.map((x) => ({ value: x.id, label: x.short, team: x.id })), until: { kind: "end" }, track: null, team: null, person: null, by: "the 2nd half" }
        : null,
    touchdown: () => {
      if (now.period !== 2 || now.between || now.left > 150 || now.left < 75) return null;
      return { kind: "touchdown", chances: yesNo(touchdownChance), lead: brk === "two-minute" ? "Two minutes to the half" : `${last.clock} to the half`, ask: "A touchdown before halftime?", title: "A touchdown before halftime", answers: YES_NO, until: { kind: "period", period: 2 }, track: null, team: null, person: null, by: "by halftime" };
    },
    again: () => {
      if (now.period !== 4 || now.left > 440 || now.left < 150) return null;
      const s = o.sides.find((x) => leadOf(score, x.id, o.sides) < 0);
      const by = s ? -leadOf(score, s.id, o.sides) : 0;
      if (!s || by > 8) return null;
      return { kind: "again", chances: yesNo(againChance(now.left)), lead: `${s.short} are down ${by}`, ask: "Do they score again by the end?", title: `${s.short} score again`, answers: YES_NO, until: { kind: "end" }, track: null, team: s.id, person: null, by: "by the end of the game" };
    },
    points: () => {
      const part = partFor(now, 8 * 60);
      if (!part || !o.total) return null;
      const whole = wholeGame(o.total, sum, now.gone / (4 * Q));
      const more = whole * (part.seconds / (4 * Q)) * ((now.between ? now.period + 1 : now.period) <= 2 ? POINTS_MIDDLE.first : POINTS_MIDDLE.after);
      if (more < 5) return null;
      // So many more as scores add up to (a touchdown's 7, then 10, 13...), the one likeliest to go either way: 8 with nothing scored yet is no score anyone waits for.
      const cell = (now.between ? now.period + 1 : now.period) <= 2 ? "first" : "after";
      const base = whole * (part.seconds / (4 * Q));
      const to = sum + nearest(SCORES, (x) => reachChance("score", cell, x - 1.5, base));
      return { kind: "points", chances: yesNo(reachChance("score", cell, to - sum - 1.5, base)), lead: sum ? `${sum} points so far, both teams together` : "No points yet", ask: `Do they get to ${to} ${part.by}?`, title: `${to} points between them ${part.by}`, answers: YES_NO, until: part.until, track: { stat: "score", who: null, from: sum, to, unit: "points" }, team: null, person: null, by: part.by, basis: { base, cell } };
    },
    player: () => {
      const people = used.filter((x) => x.person);
      const lastTeam = people[people.length - 1]?.team ?? null;
      const all: { made: Made; worth: number }[] = [];
      for (const x of playersNow(o, plays, lines, now)) {
        // A pass or two is a quarter's worth of a passer; a runner or a catcher needs longer to say anything.
        const part = partFor(now, x.num.stat === "PYDS" ? 6 * 60 : 11 * 60);
        if (!part || !x.who.team || people[people.length - 1]?.person === x.who.id) continue;
        const lead = leadOf(score, x.who.team, o.sides);
        const more = x.whole * (part.seconds / (4 * Q)) * middleOf(x.num.stat, now.period, now.between, lead);
        if (more < x.num.least) continue;
        const { step } = x.num;
        // The round number likeliest to go either way, never one a play away.
        const cell = cellOf(now.period, now.between, lead);
        const base = x.whole * (part.seconds / (4 * Q));
        const from = Math.ceil((x.soFar + x.num.least * 0.7) / step) * step;
        const to = nearest(Array.from({ length: 12 }, (_, i) => from + i * step), (t) => reachChance(x.num.stat, cell, t - x.soFar, base));
        const has = x.soFar > 0 ? `${x.name} has ${x.soFar} ${x.num.words}` : `${x.name} has no ${x.num.words} yet`;
        all.push({
          // Whoever's having the game leads: ahead of what was projected for them by now, then the biggest names, then someone new.
          worth: x.whole / x.num.usual + Math.min(1, Math.max(0, x.soFar / Math.max(1, x.projected * (now.gone / (4 * Q))) - 1)) - people.filter((q) => q.person === x.who.id).length * 0.8 - (x.who.team === lastTeam ? 0.3 : 0),
          made: { kind: "player", chances: yesNo(reachChance(x.num.stat, cell, to - x.soFar, base)), lead: has, ask: `Gets to ${to} ${part.by}?`, title: `${x.name}: ${to} ${x.num.words} ${part.by}`, answers: YES_NO, until: part.until, track: { stat: x.num.stat, who: x.who.id, from: x.soFar, to, unit: x.num.words }, team: x.who.team, person: x.who.id, by: part.by, basis: { base, cell } },
        });
      }
      return all.sort((a, b) => b.worth - a.worth || (a.made.person ?? "").localeCompare(b.made.person ?? ""))[0]?.made ?? null;
    },
  };
}

/** What leads at each break; whichever hasn't been asked for longest goes first, this order settling a tie. */
const ORDER: Record<Break, Kind[]> = {
  score: ["drive", "player", "again", "points", "next"],
  turnover: ["again", "drive", "player"],
  quarter: ["player", "points"],
  half: ["half"],
  "two-minute": ["touchdown", "again"],
  timeout: ["player", "again", "points"],
};

/** Every question of the game so far, in order. */
export function questionsOf(o: MakerIn): Question[] {
  if (o.sides.length !== 2) return [];
  const pace = o.pace ?? PACES.usual;
  const plays = o.plays.filter((p) => !p.final);
  const lines: Record<string, Stats> = {};
  const out: Question[] = [];
  let gone0 = -Infinity;
  let at0 = -Infinity;
  for (let i = 0; i < plays.length; i++) {
    const p = plays[i];
    for (const [who, d] of Object.entries(p.deltas ?? {})) for (const [k, v] of Object.entries(d)) (lines[who] ??= {})[k] = (lines[who][k] ?? 0) + v;
    if (p.period > 4) continue;
    const brk = breakAt(plays, i, o.sides);
    const at = timeOf(p);
    const between = brk === "quarter" || brk === "half";
    const left = between ? 0 : clockS(p.clock);
    if (!brk || !Number.isFinite(at) || left == null) continue;
    const gone = (p.period - 1) * Q + (Q - left);
    // The half always has its question; anything else waits its turn, and leaves the half its own.
    if (brk !== "half" && (gone - gone0 < pace.clock || at - at0 < pace.real)) continue;
    if (brk !== "half" && p.period === 2 && left < 75) continue;
    if (gone < 150 || (p.period === 4 && left < 150)) continue;
    if ((o.calls ?? []).some((c) => c.at <= at && at - c.at < QUIET_MS)) continue;
    const now: Now = { period: p.period, left, gone, between };
    const seen = plays.slice(0, i + 1);
    const make = makers(o, brk, now, seen, lines, out);
    const lastKind = out[out.length - 1]?.kind;
    const since = (k: Kind) => out.map((x) => x.kind).lastIndexOf(k);
    const kinds = ORDER[brk].filter((k) => k !== lastKind).sort((a, b) => since(a) - since(b));
    // Late in a close game the one that matters leads; at the two-minute warning, the half's touchdown.
    for (const k of ["again", "touchdown"] as Kind[]) if (kinds.includes(k)) kinds.unshift(...kinds.splice(kinds.indexOf(k), 1));
    // Never one with an answer that's nearly sure (chances.ts FAIR).
    const made = kinds.map((k) => make[k]()).find((x) => x && Math.max(...Object.values(x.chances)) <= FAIR) ?? null;
    if (!made) continue;
    // With others watching, a drive now and then is theirs to ask: after a turnover, or every third.
    const invite = !!o.others && made.kind === "drive" && (brk === "turnover" || out.filter((x) => x.kind === "drive").length % 3 === 1);
    out.push({ ...made, ...(invite ? { invite } : {}), id: p.id, at, period: p.period, clock: p.clock ?? "0:00" });
    gone0 = gone;
    at0 = at;
  }
  return out;
}

export interface Standing {
  /** Its answer once it's known; "off" when it counts for nobody (level). */
  answer: string | "off" | null;
  /** The number watched, now (or where it ended). */
  value: number | null;
  /** The play that settled it, and when. */
  play: string | null;
  at: number | null;
}

/** How a question stands after these plays (all of them up to a moment): settled the moment it's known, a yes at the play that does it. */
export function standing(q: Question, all: Play[], sides: Side[], over: boolean): Standing {
  const plays = all.filter((p) => !p.final);
  const from = plays.findIndex((p) => p.id === q.id);
  const none: Standing = { answer: null, value: q.track?.from ?? null, play: null, at: null };
  if (from < 0) return none;
  const base = plays[from].score ?? {};
  const done = (answer: string, value: number | null, p: Play | undefined): Standing => ({ answer, value, play: p?.id ?? null, at: p?.at ? Date.parse(p.at) : null });
  // A part is over at its own end play, not at the next one's kickoff: halftime says how "by halftime" went.
  const past = (p: Play) => q.until.kind === "period" && (p.period > q.until.period || (p.period === q.until.period && (p.kind === "end-period" || p.kind === "end-of-half")));
  const lastOf = plays[plays.length - 1];
  if (q.kind === "drive") {
    let unit: string | null = null;
    let last: Play | null = null;
    for (const p of plays.slice(from + 1)) {
      if (!p.unit || p.kind === "kickoff" || /timeout|warning|^end/.test(p.kind)) continue;
      if (unit == null) {
        if (p.unit === plays[from].unit && p.team !== q.team) continue;
        unit = p.unit;
      }
      if (p.unit !== unit) return done("no", null, last ?? p);
      if ((p.score?.[q.team!] ?? 0) > (base[q.team!] ?? 0)) return done("yes", null, p);
      last = p;
    }
    return over && last ? done("no", null, last) : none;
  }
  if (q.kind === "next") {
    const p = plays.slice(from + 1).find((x) => sides.some((s) => (x.score?.[s.id] ?? 0) > (base[s.id] ?? 0)));
    if (p) return done(sides.find((s) => (p.score?.[s.id] ?? 0) > (base[s.id] ?? 0))!.id, null, p);
    return over ? done("off", null, lastOf) : none;
  }
  if (q.kind === "half") {
    if (!over) return none;
    const [a, b] = sides.map((s) => (lastOf.score?.[s.id] ?? 0) - (base[s.id] ?? 0));
    return done(a === b ? "off" : a > b ? sides[0].id : sides[1].id, null, lastOf);
  }
  if (q.kind === "again") {
    const p = plays.slice(from + 1).find((x) => (x.score?.[q.team!] ?? 0) > (base[q.team!] ?? 0));
    return p ? done("yes", null, p) : over ? done("no", null, lastOf) : none;
  }
  if (q.kind === "touchdown") {
    for (let i = from + 1; i < plays.length; i++) {
      const p = plays[i];
      if (past(p)) return done("no", null, plays[i - 1]);
      if (sides.some((s) => (p.score?.[s.id] ?? 0) - (plays[i - 1].score?.[s.id] ?? 0) >= 6)) return done("yes", null, p);
    }
    return over ? done("no", null, lastOf) : none;
  }
  // A total to reach.
  const t = q.track!;
  let v = t.from;
  for (let i = from + 1; i < plays.length; i++) {
    const p = plays[i];
    if (past(p)) return done("no", v, plays[i - 1]);
    v = t.who ? v + (p.deltas?.[t.who]?.[t.stat] ?? 0) : total(p, sides);
    if (v >= t.to) return done("yes", v, p);
  }
  return over ? done("no", v, lastOf) : { ...none, value: v };
}
