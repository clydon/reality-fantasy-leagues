import { DEEP, REAL, mostProjected } from "./ask-people";
import { calledOff, type FairCall, type Off } from "./call-fair";
import { standingOf } from "./call-view";
import { againChance, ballAt, driveOdds, halfChance, moreChance, nextChance, percents, pointsChance, pointsToCome, reachChance, scoreChance, shareBy, touchdownChance, yardsToCome, type Ball, type Cell } from "./call-odds";
import { keptPlays } from "./final";
import { ruledOut, statusesAt, type GameInjury } from "./live-status";
import { FROM_NOW_MS, byWords, callChoices, makeWords, nextDrive, type GameAt, type MakeAsk, type PartWords } from "./make-game";
import { surname as surnameOf } from "./matchup-game";
import type { ProjectedPlayer } from "./projections";
import { quickOf } from "./quick";
import type { BreakKind } from "./quick-breaks";
import type { FootballQuick } from "./quick-football";
import type { Play, Stats } from "./sport";
import { windowOpenedAt, type PlayWindow } from "./window";

// Calls that come up by themselves during a game (the user, 2026-12-21: "Automatically add the occasional midgame call while you're
// watching ... read the data of the game so far and ask relevant questions"): what to ask, and when; the design:
// docs/design-round/midgame-calls.md. The only picker there is: the game button deals from it too. Everything it makes is Make a
// game's (make-game.ts makeSpec), and call-view.ts says it. Pure, from the plays up to your moment: the same plays give the same
// questions, so someone live and someone an hour behind are asked the same things at the same points of the game. Football only so far.
//
// When: at a break (a score, a turnover, the league's own timeout, the two-minute warning, a quarter's end, the half), never sooner
// than 2¼ minutes of game clock and 5 real ones after the last, or 10 real minutes after a call a person made.
// What: two answers, always. Whether the drive about to start scores; a number to reach, said with what's there now ("gets to 60 by the
// end of the game?"), whoever's ahead of their projection first; one side's player against the other's; both teams' points; who scores
// more in the 2nd half, or next; a touchdown before the half; a side behind late scoring again. Whichever kind hasn't been asked for
// longest, never the same kind or the same person twice running, never one that's still open from the last time it was asked (`stillUp`), and never
// one with an answer likelier than two in three.
// Its odds (call-odds.ts): a target is the round number likeliest to go either way, by what usually comes in that part of the game, given the
// score (a side ahead stops throwing) and the ball.
//
// The game button (the user, 2026-12-21: "suggest the calculated best prediction call to ask. It won't repeat if it was already asked")
// deals the same questions, best first (`bestCalls`), and how the next drive ends (its four endings), without the rules that space them
// out, never one already asked. A person's call stays open two minutes, so whoever's watching has the time to get in.

export type PromptKind = "drive" | "player" | "pair" | "points" | "half" | "touchdown" | "again" | "next" | "ends" | QuickKind;
/** The ones about the next few minutes, each with its sport's name in front (quick.ts), which are asked by another rule (ask-pace.ts). */
export type QuickKind = FootballQuick | BreakKind;

export interface PromptSide {
  id: string;
  /** "Chiefs". */
  short: string;
  /** "KC": the plays' injury notes name a side by it. */
  abbr: string | null;
}

export interface PromptPerson {
  id: string;
  name: string;
  team: string | null;
  position: string | null;
}

export interface PromptIn {
  league: string;
  /** The game's plays up to your moment, in order. */
  plays: Play[];
  /** Away first. */
  sides: PromptSide[];
  /** When it was to begin (ms), for what's asked before it does. */
  starts?: number | null;
  /** The pregame line's total, or null. */
  total: number | null;
  /** Its margin: the home side's (3.5: favoured by it; -3.5: the away side is), or null. */
  homeBy?: number | null;
  /** How much likelier the home side is to win, by the book's money (matchup.ts edgeOf); and what everybody makes a game this season, by their id. For the sports of ask-breaks.ts. */
  edge?: number | null;
  averages?: Record<string, Stats>;
  /** The two teams' projected yards for this game (projections.ts playersOf). */
  projections: ProjectedPlayer[];
  people: PromptPerson[];
  injuries: GameInjury[];
  /** The calls people on the couch made on this game: when each was made on the game's own timeline (ms), its question. They quiet the
   *  app's; the app's own aren't among them. */
  calls: { at: number; text: string }[];
  /** Asked by somebody who's watching, in the place of one of these, at its break and by its id (ask-pace.ts theirTurn): what's asked after goes by what was. */
  theirs?: CallPrompt[];
}

export interface CallPrompt {
  /** The break it came from (its play's id): the same one on every phone. */
  id: string;
  kind: PromptKind;
  /** The break's own time on the game's timeline (ms), and until when it's worth bringing up. */
  at: number;
  until: number;
  /** The question whole, as every other screen says it (makeWords). */
  text: string;
  /** How likely each answer is, whole percent by its value, adding to 100 (call-odds.ts); null where there's nothing to say it from. */
  odds: Record<string, number> | null;
  /** What Make a game is asked for. */
  make: MakeAsk;
  /** Whose it is: a side's, a player's (their provider id, bare), or the two players it's between. */
  team: string | null;
  people: string[];
}

/** Between two of the app's calls: game clock (seconds), and real time. About 12 a game (the user, 2026-12-21: "I think 12 per game is
 *  good"): 12.2 over 2025's 272 games, 10 to 14 in eight of ten, by scripts/dev-test/calls-how-many.js. At 135 s, and with nothing to fall
 *  back on (ORDER), it was 11.3, and 5 in the whole first half of Texans at Eagles (2026-12-24). */
export const PROMPT_GAP_S = 120;
export const PROMPT_GAP_MS = 5 * 60_000;
/** Real time after a call a person made. */
export const AFTER_CALL_MS = 10 * 60_000;
/** It comes this long after the play that made the break, so what happened is seen first. */
export const SETTLE_MS = 8_000;
/** Not asked when one answer is likelier than this. */
export const FAIR = 2 / 3;
/** Two calls this near each other are at the same break (ESPN writes a touchdown again, with its extra point, under another id). */
export const SAME_BREAK_MS = 4 * 60_000;

const QUARTER_S = 900;
export type Break = "score" | "turnover" | "timeout" | "two-minute" | "quarter" | "half";
/** How long after its break one is still worth bringing up. It's gone at the next play whatever this says (promptNow); this is for a
 *  break whose next play is slow to reach the phone. */
const LIFE_MS: Record<Break, number> = { score: 75_000, turnover: 60_000, timeout: 80_000, "two-minute": 90_000, quarter: 110_000, half: 9 * 60_000 };
/** What leads at each break; whichever hasn't been asked for longest goes first, this order settling a tie. The last of each are for when nothing
 *  before them is near even: who wins the 2nd half wasn't, one half-time in three, and the longest break of the game had no question at all. */
const ORDER: Record<Break, PromptKind[]> = {
  score: ["drive", "player", "again", "pair", "points", "next"],
  turnover: ["again", "drive", "player", "pair", "points"],
  timeout: ["player", "pair", "again", "points", "drive"],
  "two-minute": ["touchdown", "again"],
  quarter: ["player", "pair", "points"],
  half: ["half", "player", "pair", "points"],
};

const clockS = (c: string | null) => {
  const m = /^(\d+):(\d+)/.exec(c ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const timeOf = (p: Play) => (p.at ? Date.parse(p.at) : NaN);
const scoreOf = (p: Play | undefined, id: string) => p?.score?.[id] ?? 0;
const totalOf = (p: Play | undefined, sides: PromptSide[]) => sides.reduce((n, s) => n + scoreOf(p, s.id), 0);
const leadOf = (p: Play | undefined, side: string, sides: PromptSide[]) => sides.reduce((n, s) => n + (s.id === side ? 1 : -1) * scoreOf(p, s.id), 0);

/** What kind of break a play leaves, or null. */
export function breakAt(plays: Play[], i: number, sides: PromptSide[]): Break | null {
  const p = plays[i];
  if (p.final) return null;
  if (p.kind === "end-of-half") return "half";
  if (p.kind === "end-period") return "quarter";
  if (p.kind === "two-minute-warning") return "two-minute";
  // The league's own long stops (television's), never a team's.
  if (p.kind === "official-timeout") return "timeout";
  if (/^end|warning|timeout/.test(p.kind)) return null;
  if (totalOf(plays[i - 1], sides) !== totalOf(p, sides)) return "score";
  const ball = p.spot?.sport === "football" ? p.spot.ball : null;
  if (p.kind !== "punt" && p.kind !== "kickoff" && p.team && ball && ball !== p.team) return "turnover";
  return null;
}

/** The numbers a player's asked about: whose touches say they're in the game, how much more to come is worth asking about, the step a target
 *  sits on, how long a part has to be for it (seconds), the usual game's, and how many games his projection counts as beside the one being
 *  played (a receiver's game so far says little of the rest of it). */
export const NUMBERS = [
  { stat: "PYDS", touch: "PATT", touches: 6, least: 35, step: 25, long: 6 * 60, usual: 230, stays: 2 },
  { stat: "RYDS", touch: "RATT", touches: 5, least: 14, step: 10, long: 11 * 60, usual: 65, stays: 1.5 },
  { stat: "RECYDS", touch: "TGT", touches: 2, least: 14, step: 10, long: 11 * 60, usual: 65, stays: 5 },
] as const;
/** So many more points as scores add up to: 8 more with nothing scored yet is no score anyone waits for. */
export const SCORES = [7, 10, 13, 17, 20, 24, 27, 31, 34];
/** Fewer points than this to come, and there's no number to ask about. */
const FEW = 4;

/** A whole game's number as it looks now: the projection, moved by what's happened in the part of the game that's gone. */
export function expected(projected: number, soFar: number, gone: number, stays = 1.5): number {
  return (projected * stays + soFar) / (stays + gone);
}

const plainName = (n: string) =>
  n
    .toLowerCase()
    .normalize("NFD")
    .replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, "")
    .replace(/[^a-z0-9]/g, "");
/** A player's name in a question: their surname as every other screen says it (matchup-game.ts: "St. Brown", "Van Noy"), without a suffix. */
const surname = (n: string) => surnameOf(n.replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, ""));
/** The two ways a question can say it: with its first letter where somebody else on the field has the same one. */
export const calledIn = (n: string) => [surname(n), `${n[0]}. ${surname(n)}`];
/** What they're called just now: by surname, with an initial where somebody else who's done something tonight has the same. */
export const calledNow = (o: Pick<PromptIn, "people">, who: { id: string; name: string }, lines: Record<string, unknown>) => calledIn(who.name)[o.people.some((x) => x.id !== who.id && lines[x.id] && surname(x.name) === surname(who.name)) ? 1 : 0];

/** Where the game is as a question's asked. */
export interface Now {
  period: number;
  /** Seconds left of the period, and of regulation gone. */
  left: number;
  gone: number;
  /** Between periods. */
  between: boolean;
}

/** The part a number's asked over: to the end of this period while there's `least` seconds of it, else the next stop worth naming. Never
 *  across the half: the half itself asks about the 2nd. */
export function partFor(now: Now, least: number): { to: PlayWindow["to"]; seconds: number } | null {
  if (now.period > 4) return null;
  for (let n = now.between ? now.period + 1 : now.period; n <= 4; n++) {
    const seconds = (now.between ? 0 : now.left) + (n - now.period) * QUARTER_S;
    if (seconds >= least) return { to: n === 4 ? { kind: "end" } : { kind: "period", period: n }, seconds };
    if (n === 2) return null;
  }
  return null;
}

/** How a side stands, as its players' numbers to the end of a part are fitted (call-odds.ts Cell). */
export const cellOf = (to: PlayWindow["to"], lead: number): Cell => (to.kind === "period" ? (to.period <= 2 ? "first" : "third") : lead <= -7 ? "trail" : lead >= 7 ? "ahead" : "close");

/** The game as it's asked about: where it is, its plays up to then and everyone's numbers from them. */
export interface Stand {
  now: Now;
  plays: Play[];
  lines: Record<string, Stats>;
  /** The question's window opens at the first play from this moment on: the first after `after`, the break's own play, for one that comes up
   *  by itself. */
  from: number;
  after?: string;
}

export const addLines = (lines: Record<string, Stats>, p: Play) => {
  for (const [who, d] of Object.entries(p.deltas ?? {})) for (const [k, v] of Object.entries(d)) (lines[who] ??= {})[k] = (lines[who][k] ?? 0) + v;
};

/** Everyone a number could be asked about now, with the whole game it looks like. `few`: a touch is enough (one side of a pair). */
export function playersNow(o: PromptIn, at: Pick<Stand, "now" | "plays" | "lines">, few = false) {
  const hurt = new Set(
    statusesAt({ injuries: o.injuries, plays: at.plays, people: o.people, teams: o.sides.map((s) => ({ id: s.id, abbreviation: s.abbr })), lines: at.lines })
      .list.filter((x) => x.kind !== "other" && !(x.kind === "questionable" && !x.play))
      .map((x) => x.id)
  );
  // And whoever the game's report has out now, whatever they did before it said so.
  for (const i of o.injuries) if (ruledOut(i.status)) hurt.add(i.id);
  return o.people.flatMap((who) => {
    const l = at.lines[who.id];
    if (!l || !who.team || hurt.has(who.id)) return [];
    const team = who.team;
    const pr = o.projections.find((x) => x.side === team && plainName(x.name) === plainName(who.name));
    if (!pr) return [];
    const name = calledNow(o, who, at.lines);
    return NUMBERS.flatMap((num) => {
      if (!pr[num.stat] || (l[num.touch] ?? 0) < (few ? 1 : num.touches)) return [];
      // The side's passer now, never one who's come out.
      if (num.stat === "PYDS" && passer(at.plays, team) !== who.id) return [];
      const soFar = l[num.stat] ?? 0;
      return [{ who, team, num, pr, soFar, name, projected: pr[num.stat], whole: expected(pr[num.stat], soFar, shareBy(num.stat, at.now.gone), num.stays) }];
    });
  });
}

/** Who threw a side's last pass. */
function passer(plays: Play[], team: string): string | null {
  for (let i = plays.length - 1; i >= 0; i--) {
    if (plays[i].team !== team) continue;
    const by = Object.entries(plays[i].deltas ?? {}).find(([, d]) => (d.PATT ?? 0) > 0);
    if (by) return by[0];
  }
  return null;
}

export type Made = Omit<CallPrompt, "id" | "at" | "until" | "text"> & { chances: number[] };
export type Used = Pick<CallPrompt, "kind" | "team" | "people">[];

/** The odds are the NFL's own (a check's stand-in league replays its games). */
export const saysOdds = (league: string) => /^(football\/(nfl|zt-)|basketball\/(nba$|zt-)|hockey\/(nhl$|zt-))/.test(league);
const oddsIn = (o: PromptIn) => saysOdds(o.league);
const lineOf = (o: PromptIn) => ({ homeBy: o.homeBy ?? null, total: o.total });
const nearest = (xs: number[], p: (x: number) => number) => xs.reduce((a, b) => (Math.abs(p(b) - 0.5) < Math.abs(p(a) - 0.5) - 0.005 ? b : a));
export const words = (to: PlayWindow["to"], closes = "at the next play"): PartWords => {
  const by = byWords({ to });
  return { label: by.replace(/^b/, "B"), in: by, the: by.replace(/^by /, "").replace(/^halftime$/, "the half"), closes };
};

/** A question as Make a game takes it, with how likely each answer is. */
function asked(o: PromptIn, kind: PromptKind, make: MakeAsk, by: Record<string, number>, whose: { team?: string | null; people?: string[] } = {}): Made {
  const pc = percents(Object.values(by));
  const odds = oddsIn(o) ? Object.fromEntries(Object.keys(by).map((k, i) => [k, pc[i]])) : null;
  return { kind, make, odds, chances: Object.values(by), team: whose.team ?? null, people: whose.people ?? [] };
}
const yes = (p: number) => ({ yes: p, no: 1 - p });

/** What can be asked of a kind, best first (several of the players'), whatever its odds. */
export function ofKind(o: PromptIn, k: PromptKind, at: Stand, used: Used): Made[] {
  const { now, plays } = at;
  const last = plays[plays.length - 1];
  const [away, home] = o.sides;
  const from: PlayWindow["from"] = { kind: "moment", at: at.from, ...(at.after ? { after: at.after } : {}) };
  const next = nextDrive(plays, o.sides);
  const ball = ballAt(plays, home.id, next?.id ?? null);
  const call = (kind: MakeAsk["call"], part: PlayWindow, w: PartWords, ofName?: string): MakeAsk => ({ kind: "call", stat: "", call: kind, part, words: w, ...(ofName ? { ofName } : {}) });
  if (k === "drive" || k === "ends") {
    // A half's last three minutes can end before the drive does.
    if (!next || (k === "drive" && now.period % 2 === 0 && !now.between && now.left < 180)) return [];
    const gameAt: GameAt = { status: "in", period: now.period, half: null, left: now.left / QUARTER_S, lastPlay: keptPlays(plays).at(-1)?.id ?? last.id, moment: at.from, between: now.between, next };
    const c = callChoices(o.league, gameAt, o.sides).find((x) => x.id === "drive");
    if (!c) return [];
    if (k === "ends") return [{ kind: k, make: call("drive", c.part, c.words, next.short), odds: oddsIn(o) ? driveOdds(plays, next.id, home.id, lineOf(o)) : null, chances: [], team: next.id, people: [] }];
    return [asked(o, k, call("yes", { ...c.part, asks: { kind: "scores", team: next.id } }, c.words, next.short), yes(scoreChance(plays, next.id, home.id, lineOf(o))), { team: next.id })];
  }
  if (k === "next") {
    if (!next || (now.period === 4 && now.left < 480) || (now.period === 2 && now.left < 240)) return [];
    const p = nextChance((next.id === home.id ? 1 : -1) * (o.homeBy ?? 0));
    const w: PartWords = { label: "Next score", in: "on the next score", the: "the next score", closes: "at the next play" };
    return [asked(o, k, call("next", { from, to: { kind: "score" } }, w, `${away.short} or ${home.short}`), Object.fromEntries(o.sides.map((s) => [s.id, s.id === next.id ? p : 1 - p])))];
  }
  if (k === "half") {
    if (now.period !== 2) return [];
    const h = halfChance(lineOf(o));
    const w: PartWords = { label: "2nd half", in: "in the 2nd half", the: "the 2nd half", closes: "at the 2nd-half kickoff" }; // start-word: football
    return [asked(o, k, call("outscores", { from: { kind: "period", period: 3 }, to: { kind: "end" }, asks: { kind: "outscores" } }, w), { [away.id]: 1 - h, [home.id]: h })];
  }
  if (k === "touchdown") {
    if (now.period !== 2 || now.between || now.left > 150 || now.left < 75) return [];
    const to: PlayWindow["to"] = { kind: "period", period: 2 };
    return [asked(o, k, call("yes", { from, to, asks: { kind: "scores", least: 6 } }, words(to)), yes(touchdownChance(ball.toGo)))];
  }
  if (k === "again") {
    if (now.period !== 4 || now.left > 440 || now.left < 150) return [];
    const s = o.sides.find((x) => leadOf(last, x.id, o.sides) < 0);
    if (!s || leadOf(last, s.id, o.sides) < -8) return [];
    const to: PlayWindow["to"] = { kind: "end" };
    return [asked(o, k, call("yes", { from, to, asks: { kind: "scores", team: s.id } }, words(to), s.short), yes(againChance(ball.team === s.id)), { team: s.id })];
  }
  if (k === "points") {
    const part = partFor(now, 8 * 60);
    if (!part || !o.total) return [];
    const sum = totalOf(last, o.sides);
    const toCome = pointsToCome(o.total, now.gone, now.gone + part.seconds, Math.abs(leadOf(last, home.id, o.sides)), ball);
    if (toCome < FEW) return [];
    const more = nearest(SCORES, (x) => pointsChance(x, toCome));
    return [asked(o, k, call("yes", { from, to: part.to, asks: { kind: "total", to: sum + more } }, words(part.to)), yes(pointsChance(more, toCome)))];
  }
  if (k === "pair") return pairs(o, at, used, from, ball);
  // A player's number.
  const people = used.filter((x) => x.people.length);
  const recent = people[people.length - 1] ?? null;
  const all: { made: Made; worth: number }[] = [];
  for (const x of playersNow(o, at)) {
    const part = partFor(now, x.num.long);
    if (!part || recent?.people.includes(x.who.id)) continue;
    const toCome = yardsOf(o, x, now, part, last, ball);
    if (toCome < x.num.least) continue;
    // The round number likeliest to go either way, never one a play away.
    const { step } = x.num;
    const least = Math.ceil((x.soFar + x.num.least * 0.7) / step) * step;
    const chance = (t: number) => reachChance(x.num.stat, t - x.soFar, toCome);
    const to = nearest(Array.from({ length: 12 }, (_, i) => least + i * step), chance);
    all.push({
      // Whoever's having the game leads: ahead of what was projected for them by now, then the biggest names, then someone new.
      worth: x.whole / x.num.usual + Math.min(1, Math.max(0, x.soFar / Math.max(1, x.projected * shareBy(x.num.stat, now.gone)) - 1)) - people.filter((q) => q.people.includes(x.who.id)).length * 0.8 - (x.team === recent?.team ? 0.3 : 0),
      made: asked(o, k, call("yes", { from, to: part.to, asks: { kind: "total", of: `espn:${x.who.id}`, stat: x.num.stat, to } }, words(part.to), x.name), yes(chance(to)), { team: x.team, people: [x.who.id] }),
    });
  }
  all.sort((a, b) => b.worth - a.worth || a.made.people[0].localeCompare(b.made.people[0]));
  return all.filter((x, i) => all.findIndex((y) => y.made.people[0] === x.made.people[0]) === i).map((x) => x.made);
}

/** What's to come of a player's number by the end of a part. */
const yardsOf = (o: PromptIn, x: ReturnType<typeof playersNow>[number], now: Now, part: { to: PlayWindow["to"]; seconds: number }, last: Play, ball: Ball) =>
  yardsToCome(x.num.stat, x.whole, now.gone, now.gone + part.seconds, cellOf(part.to, leadOf(last, x.team, o.sides)), x.team, ball);

/**
 * One side's player against the other's (the user, 2026-12-21: "we compare the highest player with projected passing yards for each
 * team. Same for receiving, rushing"; "rule out those who are listed as out"; "if the difference is so great you can compare players with
 * closer projections"): the matchup's own rule (ask-people.ts: each side's most projected, `DEEP` of them, none under a real
 * projection), taken on what's left of the game. The two most projected where that's still a question; else the two of them projected the
 * most between them that are; else none. A stat not asked of a pair yet first.
 */
function pairs(o: PromptIn, at: Stand, used: Used, from: PlayWindow["from"], ball: Ball): Made[] {
  const { now, plays } = at;
  const last = plays[plays.length - 1];
  const here = playersNow(o, at, true);
  const recent = used.filter((x) => x.people.length).at(-1)?.people ?? [];
  const out: { made: Made; order: number }[] = [];
  NUMBERS.forEach((num, order) => {
    const part = partFor(now, num.long);
    if (!part) return;
    const mine = here.filter((x) => x.num === num);
    const [a, b] = o.sides.map((s) => mostProjected(mine.map((x) => x.pr), s.id, num.stat, (p) => p[num.stat] < REAL[num.stat]).slice(0, DEEP).map((p) => mine.find((x) => x.pr === p)!));
    if (!a.length || !b.length) return;
    type One = (typeof mine)[number];
    const chance = (...two: [One, One]) => {
      const [p, q] = two.map((z) => ({ has: z.soFar, toCome: yardsOf(o, z, now, part, last, ball) }));
      return moreChance(num.stat, p, q);
    };
    const fair = (c: number) => c <= FAIR && c >= 1 - FAIR;
    const ways = a.flatMap((x) => b.map((y): [One, One] => [x, y])).filter((two) => fair(chance(...two)) && !two.some((x) => recent.includes(x.who.id)));
    const two = ways.find(([x, y]) => x === a[0] && y === b[0]) ?? ways.sort((x, y) => y[0].projected + y[1].projected - x[0].projected - x[1].projected)[0];
    if (!two) return;
    const same = two[0].name === two[1].name;
    const of = two.map((z) => ({ id: `espn:${z.who.id}`, name: same ? `${z.who.name[0]}. ${surname(z.who.name)}` : z.name }));
    if (of[0].name === of[1].name) return;
    const c = chance(...two);
    const make: MakeAsk = { kind: "call", stat: "", call: "more", part: { from, to: part.to, asks: { kind: "more", stat: num.stat, of } }, words: words(part.to) };
    const times = used.filter((u) => u.kind === "pair" && two.some((z) => u.people.includes(z.who.id))).length;
    out.push({ order: order + times * 3, made: asked(o, "pair", make, { [of[0].name]: c, [of[1].name]: 1 - c }, { people: two.map((z) => z.who.id) }) });
  });
  return out.sort((x, y) => x.order - y.order).map((x) => x.made);
}

export const fairOf = (o: PromptIn, m: Made) => !oddsIn(o) || m.chances.every((x) => x <= FAIR);
export function built(o: PromptIn, m: Made, id: string, at: number, until: number): CallPrompt {
  const { kind, odds, team, people } = m;
  const make = odds ? { ...m.make, odds } : m.make;
  return { id, kind, at, until, text: makeWords(o.league, make).sentence, odds, make, team, people };
}

/** A break as a question's asked at it: which, when, and where the game is; null where there's nothing to ask from yet (the first two and a
 *  half minutes), or no time to (the half's last minute is the half's; the game's last two and a half). */
export function breakOf(plays: Play[], i: number, sides: PromptSide[]): { kind: Break; at: number; now: Now } | null {
  const p = plays[i];
  const kind = p.period <= 4 ? breakAt(plays, i, sides) : null;
  const at = timeOf(p);
  if (!kind || !Number.isFinite(at)) return null;
  const between = kind === "quarter" || kind === "half";
  const left = between ? 0 : clockS(p.clock);
  if (left == null) return null;
  const gone = (p.period - 1) * QUARTER_S + (QUARTER_S - left);
  if ((p.period === 2 && !between && left < 75) || gone < 150 || (p.period === 4 && left < 150)) return null;
  return { kind, at, now: { period: p.period, left, gone, between } };
}
export const standAt = (plays: Play[], i: number, b: { at: number; now: Now }, lines: Stand["lines"]): Stand => ({ now: b.now, plays: plays.slice(0, i + 1), lines, from: b.at + 1, after: plays[i].id });

/** Whether a question's been asked already and nothing's settled it since, at this number or another: "Bigsby gets to 80 by the end of the game?" came up at
 *  64 yards and again at 66, twenty minutes later (Texans at Eagles, 2026-12-24). Once it's settled it can be asked anew: who scores next, a higher number.
 *  Nor one a person on the couch has asked, where only the end of its part settles it (theirs is known by its words alone). */
const ENDS_IT = new Set<PromptKind>(["player", "pair", "points", "half", "touchdown"]);
export const stillUp = (o: PromptIn, x: Made, stand: Stand, out: CallPrompt[]): boolean => {
  const key = askKey(makeWords(o.league, x.make).sentence);
  return out.some((u) => askKey(u.text) === key && standingOf(u.make, stand.plays, false).answer == null) || (ENDS_IT.has(x.kind) && o.calls.some((c) => c.at < stand.from && askKey(c.text) === key));
};

/** Why a call's stopped making sense by these plays, or null (call-fair.ts). */
export const offOf = (o: Pick<PromptIn, "sides" | "people">, c: FairCall, plays: Play[]): Off | null => calledOff(c, plays, { sides: o.sides, people: o.people, isBreak: quickOf(c.make.part?.asks)?.sport.breaks ?? ((ps, i) => breakAt(ps, i, o.sides) != null) });

/** Every call of the game so far, in order. One that's called off (call-fair.ts) is as if it had never been asked, for when the next one is: at the next break,
 *  with no wait. */
export function promptsOf(o: PromptIn): CallPrompt[] {
  if (o.league.split("/")[0] !== "football" || o.sides.length !== 2) return [];
  const out: CallPrompt[] = [];
  const plays = o.plays.filter((p) => !p.final);
  const lines: Record<string, Stats> = {};
  let [gone0, at0] = [-Infinity, -Infinity];
  let [goneWas, atWas] = [gone0, at0];
  for (let i = 0; i < plays.length; i++) {
    addLines(lines, plays[i]);
    const b = breakOf(plays, i, o.sides);
    // (Looked at only where there's a break it could make room for.)
    if (b && out.length && at0 !== atWas && offOf(o, out[out.length - 1], plays.slice(0, i + 1))) [gone0, at0] = [goneWas, atWas];
    if (!b || b.at - at0 < PROMPT_GAP_MS || (b.kind !== "half" && b.now.gone - gone0 < PROMPT_GAP_S)) continue;
    // A call someone made: 10 minutes to itself.
    if (o.calls.some((c) => c.at <= b.at && b.at - c.at < AFTER_CALL_MS)) continue;
    const stand = standAt(plays, i, b, lines);
    let made: Made | undefined;
    for (const k of kindsAt(b.kind, out)) if ((made = ofKind(o, k, stand, out).find((x) => fairOf(o, x) && !stillUp(o, x, stand, out)))) break;
    if (!made) continue;
    out.push(built(o, made, plays[i].id, b.at, b.at + LIFE_MS[b.kind]));
    [goneWas, atWas] = [gone0, at0];
    [gone0, at0] = [b.now.gone, b.at];
  }
  return out;
}

/** Everything that could be asked after a play, every kind and everyone at their own number, whatever's been asked before: what the odds
 *  are measured on (scripts/dev-test/call-odds.js). None where nothing is. */
export function askable(o: PromptIn, i: number): { brk: Break; now: Now; calls: CallPrompt[] } | null {
  const plays = o.plays.filter((p) => !p.final);
  const b = breakOf(plays, i, o.sides);
  if (!b) return null;
  const lines: Record<string, Stats> = {};
  for (const p of plays.slice(0, i + 1)) addLines(lines, p);
  // The break's own, and the game button's.
  const kinds = new Set<PromptKind>([...ORDER[b.kind], "ends", "player", "pair", "again", "points", "half"]);
  const made = [...kinds].flatMap((k) => ofKind(o, k, standAt(plays, i, b, lines), []).filter((x) => k === "ends" || fairOf(o, x)));
  return { brk: b.kind, now: b.now, calls: made.map((x) => built(o, x, plays[i].id, b.at, b.at)) };
}

/** The kinds at a break, whichever hasn't been asked for longest first, never the last one's again. Late in a close game the one that
 *  matters leads, and at the two-minute warning the half's touchdown. */
function kindsAt(kind: Break, used: Used): PromptKind[] {
  const since = (k: PromptKind) => used.map((x) => x.kind).lastIndexOf(k);
  const kinds = ORDER[kind].filter((k) => k !== used[used.length - 1]?.kind).sort((a, b) => since(a) - since(b));
  const late = (k: PromptKind) => k === "again" || k === "touchdown";
  return [...kinds.filter(late), ...kinds.filter((k) => !late(k))];
}

/** Whether a call's window has opened by these plays: nobody can answer it any more. */
export const opened = (plays: Play[], part: PlayWindow | null) => !!part && windowOpenedAt(keptPlays(plays), part) != null;

/** The one to answer still, or null: the last asked, till its window opens (the next play, or the drive's first). */
export function openPrompt(o: PromptIn): CallPrompt | null {
  const p = promptsOf(o).at(-1);
  return p && !opened(o.plays, p.make.part) ? p : null;
}

/** The one to bring up at `moment`, or null: the last, once the play's been seen, while it's still worth it and nothing's scored since
 *  (all of it at your moment, so a clock behind live is asked as live was). */
export function promptNow(o: PromptIn, moment: number, open: CallPrompt | null = openPrompt(o)): CallPrompt | null {
  if (!open || moment < open.at + SETTLE_MS || moment >= open.until) return null;
  const i = o.plays.findIndex((x) => x.id === open.id);
  return o.plays.slice(i + 1).some((x) => !x.final && totalOf(x, o.sides) !== totalOf(o.plays[i], o.sides)) ? null : open;
}

/** ESPN's never had a play sooner than this after it was run (car-tb, 2026-11-30: 21 seconds at the least, 45 in the middle). */
const FEED_LEAST_MS = 15_000;
export interface NextCall {
  /** At a break, whenever that is; at the half's own; in the 2nd half, with the half's asked already; or there are no more. */
  k: "break" | "half" | "second" | "none";
  /** Which part that's after, or in ("1st", "2nd"), in a game with more than one long rest. */
  part?: string;
  /** The soonest it can be, on the game's timeline, where there's a wait first. */
  at?: number;
}
/**
 * When the next call comes, for whoever's looking away till then: only what's known. The soonest it can is `PROMPT_GAP_MS` after the last one's break, and what a play takes to get here; after
 * that it's at a break in the game, and nobody knows when that'll be (in the middle, six and a half minutes later: scripts/dev-test/calls-minute.js), so nothing here says. `asked`: the breaks that
 * have had one, and whether it was called off (it keeps nothing waiting, but its break's been had); `quiet`: a call a person made, or the one a night began with.
 */
export function nextCall(o: { plays: Play[]; asked: { at: number; off?: boolean }[]; quiet: number | null; over: boolean }, pace = { gap: PROMPT_GAP_MS, quiet: AFTER_CALL_MS }): NextCall {
  const last = o.plays.filter((p) => !p.final).at(-1);
  if (!last) return { k: "break" };
  const left = clockS(last.clock) ?? QUARTER_S;
  const between = /^end/.test(last.kind);
  // As breakOf has it: none in the game's last two and a half minutes, nor in the half's last one and a quarter but the half's own.
  if (o.over || last.period > 4 || (last.period === 4 && (between || left < 150))) return { k: "none" };
  const newest = Math.max(-Infinity, ...o.asked.flatMap((a) => (a.off ? [] : [a.at])));
  if (last.kind === "end-of-half") return o.asked.some((a) => a.at >= timeOf(last) - 1_000) ? { k: "second" } : { k: "break" };
  const at = Math.max(newest + pace.gap, (o.quiet ?? -Infinity) + pace.quiet) + SETTLE_MS + FEED_LEAST_MS;
  return { k: last.period === 2 && left < 75 ? "half" : "break", ...(Number.isFinite(at) && { at }) };
}

/** What the couch has at a break already, whoever answered it first. */
export const callAtBreak = <C extends { at: number }>(p: Pick<CallPrompt, "at">, calls: C[]): C | null => calls.find((c) => Math.abs(c.at - p.at) < SAME_BREAK_MS) ?? null;

// ---- the game button's ----

/** How many it deals at most. */
export const BEST = 6;
/** How long after a play its next drive is still worth asking about (ms): clear of nine in ten of the drives after it, measured on
 *  Sunday 2026-12-20's 12 games (from a score 101 s, a punt's timeout 124, a punt or a turnover alone 51, a 4th down coming up 107). */
const OPEN_MS = { score: 95_000, timeout: 110_000, over: 40_000, fourth: 60_000, half: 13 * 60_000 };
/** Surer than this, one of a drive's four endings is as good as settled: no question. */
const SURE = 80;

/** A question without its number, so it's the same one at another ("the 1st quarter" keeps its own). */
export const askKey = (text: string): string => text.toLowerCase().replace(/\b\d+(\.\d+)?\b/g, "#");

/** Whether a question's been asked on this game, whatever its number; one about a drive, only about the same drive. */
function wasAsked(x: { text: string; make: MakeAsk }, plays: Play[], before: { at: number; text: string }[]): boolean {
  return before.some((a) => {
    if (askKey(a.text) !== askKey(x.text)) return false;
    if (x.make.part?.from.kind !== "next-unit") return true;
    const then = plays.filter((p) => timeOf(p) <= a.at).at(-1);
    return !!then && !opened(plays, { from: { kind: "next-unit", after: then.id }, to: { kind: "unit" } });
  });
}

/**
 * The best calls for a person to make at `moment`, best first, up to six, each a different kind or person. Never one in `before` (yours,
 * the couch's, the ones that came up), nor about something about to start; empty when there's nothing good left. `o.plays` are those up to
 * `moment`.
 */
export function bestCalls(o: PromptIn, moment: number, before: { at: number; text: string }[]): CallPrompt[] {
  if (o.league.split("/")[0] !== "football" || o.sides.length !== 2) return [];
  const plays = o.plays.filter((p) => !p.final);
  const last = plays[plays.length - 1];
  if (!last || last.period > 4 || last.kind === "end-of-regulation") return [];
  const between = last.kind === "end-period" || last.kind === "end-of-half";
  const left = between ? 0 : clockS(last.clock);
  if (left == null) return [];
  const lines: Record<string, Stats> = {};
  for (const p of plays) addLines(lines, p);
  const at: Stand = { now: { period: last.period, left, gone: (last.period - 1) * QUARTER_S + (QUARTER_S - left), between }, plays, lines, from: Math.round(moment) + FROM_NOW_MS };

  // The break it's in, past any timeout since, and how long ago that was: whether the next drive is still a while off.
  let i = plays.length - 1;
  while (i > 0 && /timeout|warning/.test(plays[i].kind)) i--;
  const p = plays[i];
  const kind = p.kind === "punt" ? "turnover" : breakAt(plays, i, o.sides);
  const since = moment - timeOf(p);
  const open = kind === "turnover" ? (i < plays.length - 1 ? OPEN_MS.timeout : OPEN_MS.over) : kind === "score" ? OPEN_MS.score : kind === "half" ? OPEN_MS.half : kind == null && p.spot?.sport === "football" && p.spot.down === 4 ? OPEN_MS.fourth : Infinity;
  const next = nextDrive(plays, o.sides);
  // A half's last minute can end before the drive does; ahead in a game's last two, a side only runs the clock out.
  const drives = since < open && (between || last.period % 2 === 1 || (left >= 60 && !(last.period === 4 && left <= 120 && !!next && leadOf(last, next.id, o.sides) > 0)));
  const halfOpen = !between || since < OPEN_MS.half;

  const used: Used = promptsOf(o);
  const lastOf = (k: PromptKind) => used.map((x) => x.kind).lastIndexOf(k === "ends" ? "drive" : k);
  const kinds = (["ends", "player", "pair", "again", "points", "half"] as PromptKind[]).filter((k) => (k === "ends" ? drives : k !== "half" || halfOpen)).sort((a, b) => lastOf(a) - lastOf(b));
  const ways = kinds.map((k) => ofKind(o, k, at, used).filter((x) => (k === "ends" ? !Object.values(x.odds ?? {}).some((n) => n > SURE) : fairOf(o, x))));
  // One of each kind, then the next players.
  const made = [...ways.flatMap((x) => x.slice(0, 1)), ...ways.flatMap((x) => x.slice(1))].map((x) => {
    const c = built(o, x, last.id, Math.round(moment), Infinity);
    return x.make.part?.from.kind === "moment" ? { ...c, make: { ...c.make, words: { ...c.make.words, closes: "in 2 minutes" } } } : c;
  });
  return made.filter((x) => !wasAsked(x, plays, before)).slice(0, BEST);
}
