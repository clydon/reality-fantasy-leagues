import { ruledOut, statusesAt, type GameInjury } from "./live-status";
import { lineFor, partShare } from "./lines";
import { keptPlays } from "./final";
import { driveOdds, halfOdds, lineOdds } from "./call-odds";
import { callChoices, makeWords, nextDrive, partChoices, type CallChoice, type GameAt, type MakeAsk, type PartChoice, type PartWords } from "./make-game";
import type { ProjectedPlayer } from "./projections";
import type { Play, Stats } from "./sport";
import { windowOpenedAt } from "./window";

// Calls that come up by themselves during a game (the user, 2026-12-21: "Automatically add the occasional midgame call while you're
// watching ... read the data of the game so far and ask relevant questions"): what to ask, and when. Everything a prompt makes is
// Make a game's (make-game.ts makeSpec): this only picks one. Pure, from the plays up to your moment: the same plays give the same
// prompts, so someone live and someone an hour behind are asked the same things at the same points of the game. Football only so far.
//
// When: at a break (a score, a punt gone to a timeout, a turnover, a quarter's end, the half), never sooner than 2 minutes of game
// clock and 5 real ones after the last prompt, or 10 real minutes after a call a person made. The last 2 minutes before the half ask
// nothing, so the half itself always can; the last 2 of the game don't either (what's left is over too soon).
// What: something that starts now (the user: "something in the short term to watch for"): how the next drive ends, a player's yards or
// both teams' points from here to the half or the end, in the next quarter at a quarter's break, in the 2nd half (and who wins it) at
// the half. Whichever kind hasn't been asked for longest; never the same kind or the same person twice running.
//
// The game button (the user, 2026-12-21: "suggest the calculated best prediction call to ask. It won't repeat if it was already asked")
// deals from the same list, best first (`bestCalls`): the same questions, lines and odds, without the rules that space them out, never
// one already asked, nor about something that's about to start.

export type PromptKind = "drive" | "winner" | "player" | "points";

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
  /** The pregame line's total, or null. */
  total: number | null;
  /** Its margin: the home side's (3.5: favoured by it; -3.5: the away side is), or null. */
  homeBy?: number | null;
  /** The two teams' projected yards for this game (projections.ts playersOf). */
  projections: ProjectedPlayer[];
  people: PromptPerson[];
  injuries: GameInjury[];
  /** The couch's calls on this game: when each was made on the game's own timeline (ms), and its question. */
  calls: { at: number; text: string }[];
}

export interface CallPrompt {
  /** The break it came from (its play's id): the same prompt on every phone. */
  id: string;
  kind: PromptKind;
  /** When it's asked, on the game's timeline (ms), and until when it's worth showing. */
  at: number;
  until: number;
  /** The question, as the call made from it asks it too (makeWords): the couch's calls are known by it. */
  text: string;
  /** What helps answer it, quietly under it ("Projected 230 · 61 so far · heading for 210"), or null. */
  note: string | null;
  /** How likely each answer is, whole percent by its value, adding to 100 (call-odds.ts); null where there's nothing to say it from. A
   *  number over a line is about even: the line's set where either side's as likely. */
  odds: Record<string, number> | null;
  /** What Make a game is asked for. */
  make: MakeAsk;
  /** A side its picture is (a drive's), or the person a number is about (their provider id, bare). */
  team: string | null;
  person: string | null;
}

/** Between two of the app's prompts: game clock (seconds), and real time. About 12 a game (the user, 2026-12-21: "I think 12 per game is
 *  good"): 10 to 16 in Sunday 2026-12-20's games, eleven real minutes apart in the middle (scripts/dev-test/call-prompts-replay.js). */
export const PROMPT_GAP_S = 2 * 60;
export const PROMPT_GAP_MS = 5 * 60_000;
/** Real time after a call a person made. */
export const AFTER_CALL_MS = 10 * 60_000;
/** A prompt's call counts as the prompt's own (never a person's) when it asks the same thing this soon after. */
const SAME_MS = 5 * 60_000;

const QUARTER_S = 900;
type Break = "score" | "punt" | "turnover" | "quarter" | "half";
/** How long after its break a prompt is still worth showing: clear of the next snap (measured on Sunday 2026-12-20's 12 games: a
 *  kickoff comes 70 s or more after a score, the snap after a punt's timeout 2 minutes or more in all but 3 of 65, a quarter 3 minutes
 *  after the last, the 2nd half 13 or more after the 1st). */
const LIFE_MS: Record<Break, number> = { score: 75_000, punt: 75_000, turnover: 40_000, quarter: 110_000, half: 9 * 60_000 };
/** Which kind leads at each break, before turns are taken. */
const FIRST: Record<Break, PromptKind[]> = {
  score: ["drive", "player", "points"],
  punt: ["drive", "player", "points"],
  turnover: ["drive", "player"],
  quarter: ["player", "points"],
  half: ["winner", "player", "points"],
};

const clockS = (c: string | null) => {
  const m = /^(\d+):(\d+)/.exec(c ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const timeOf = (p: Play) => (p.at ? Date.parse(p.at) : NaN);
const scoreOf = (p: Play | undefined, id: string) => p?.score?.[id] ?? 0;
const moved = (a: Play | undefined, b: Play, sides: PromptSide[]) => sides.some((s) => scoreOf(a, s.id) !== scoreOf(b, s.id));

/** What kind of break a play leaves, or null. */
function breakAt(plays: Play[], i: number, sides: PromptSide[]): Break | null {
  const p = plays[i];
  if (p.final) return null;
  if (p.kind === "end-of-half") return "half";
  if (p.kind === "end-period") return "quarter";
  // A punt alone isn't one (the next snap can be 30 seconds away), but the timeout TV takes after it is.
  if (p.kind === "official-timeout" && plays[i - 1]?.kind === "punt") return "punt";
  if (/^end|warning|timeout/.test(p.kind)) return null;
  if (moved(plays[i - 1], p, sides)) return "score";
  const ball = p.spot?.sport === "football" ? p.spot.ball : null;
  if (p.kind !== "punt" && p.kind !== "kickoff" && p.team && ball && ball !== p.team) return "turnover";
  return null;
}

/** The stats a player is asked about: whose touches say they're in the game, how big a number is worth asking, the usual game's. */
const NUMBERS = [
  { stat: "PYDS", touch: "PATT", touches: 4, least: 30, usual: 230 },
  { stat: "RYDS", touch: "RATT", touches: 3, least: 12, usual: 60 },
  { stat: "RECYDS", touch: "TGT", touches: 1, least: 12, usual: 60 },
] as const;

/** Where the middle of what happened sat, over what was expected, by the part asked about and how the player's side stands as it's
 *  asked (behind by 7 or more, close, ahead by 7 or more: a side ahead stops throwing, one behind stops running), and both teams'
 *  points: set so each line went over as often as not in the 2025 season's 272 games, asked as the picker asks (scripts/dev-test/
 *  call-odds.js --numbers says how often each did). 0: nothing as often as not, so never asked. */
type Middle = [behind: number, close: number, ahead: number];
type Span = "q2" | "half1" | "half2" | "h2" | "rest3" | "q4" | "rest4";
const MIDDLE: Record<Span, Record<(typeof NUMBERS)[number]["stat"], Middle> & { score: number }> = {
  q2: { PYDS: [1.04, 1.02, 0.91], RYDS: [0.7, 0.67, 0.67], RECYDS: [0.78, 0.71, 0.62], score: 1.26 },
  half1: { PYDS: [1.12, 0.94, 0.89], RYDS: [0.7, 0.8, 0.72], RECYDS: [0.84, 0.8, 0.55], score: 1.03 },
  half2: { PYDS: [1.18, 1.14, 0.89], RYDS: [0.66, 0.67, 0.8], RECYDS: [0.85, 0.81, 0.7], score: 1.12 },
  h2: { PYDS: [1.18, 0.98, 0.73], RYDS: [0.7, 0.95, 0.94], RECYDS: [0.98, 0.66, 0.46], score: 1.01 },
  rest3: { PYDS: [1.35, 1.05, 0.59], RYDS: [0.56, 0.9, 0.85], RECYDS: [0.94, 0.71, 0.34], score: 1.03 },
  q4: { PYDS: [1.45, 1.05, 0], RYDS: [0.34, 0.61, 0.54], RECYDS: [0.7, 0.72, 0], score: 1.14 },
  rest4: { PYDS: [1.57, 1.17, 0], RYDS: [0.34, 0.66, 0.5], RECYDS: [0.72, 1, 0], score: 0.96 },
};
const spanOf = (part: PartChoice, period: number): Span => (part.id === "rest1" ? (period === 1 ? "half1" : "half2") : part.id === "h2" ? "h2" : part.id === "p2" ? "q2" : part.id === "rest" ? (period === 3 ? "rest3" : "rest4") : "q4");
/** How much a game so far moves a player's projection: the projection counts as this many games beside the one being played. */
const STAYS = 1.5;

/** A whole game's number as it looks now: the projection, moved by what's happened in the part of the game that's gone. */
export function expected(projected: number, soFar: number, gone: number): number {
  return (projected * STAYS + soFar) / (STAYS + gone);
}

const plainName = (n: string) =>
  n
    .toLowerCase()
    .normalize("NFD")
    .replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, "")
    .replace(/[^a-z0-9]/g, "");
const surname = (n: string) => {
  const w = n.replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, "").trim().split(/\s+/);
  return /^st\.?$/i.test(w[w.length - 2] ?? "") ? w.slice(-2).join(" ") : (w[w.length - 1] ?? n);
};

const share = (part: PartChoice, at: GameAt) => (part.part ? partShare(4, part.part, { period: at.period, left: at.left }) : 0);
const wordsOf = (c: PartChoice): PartWords => ({ label: c.label, in: c.in, the: c.the, closes: c.closes });

/** The part of the game a question at this break is about, starting now: the 2nd half at the half, the next quarter at a quarter's
 *  break, else from the next snap to the half or the game's end. */
function partFor(kind: Break, at: GameAt, league: string): PartChoice | null {
  const by = new Map(partChoices(league, at).choices.map((c) => [c.id, c]));
  if (kind === "half") return by.get("h2") ?? null;
  if (kind === "quarter") return by.get(`p${at.period + 1}`) ?? null;
  const rest = by.get("rest");
  if (!rest?.part) return null;
  if (at.period <= 2) return { ...rest, id: "rest1", label: "Rest of the half", in: "in the rest of the half", the: "the rest of the half", part: { from: rest.part.from, to: { kind: "period", period: 2 } } };
  return { ...rest, label: "Rest of the game", in: "in the rest of the game" };
}

/** Every prompt of the game so far, in order. */
export function promptsOf(o: PromptIn): CallPrompt[] {
  if (o.league.split("/")[0] !== "football" || o.sides.length !== 2) return [];
  const out: CallPrompt[] = [];
  const plays = o.plays.filter((p) => !p.final);
  const lines: Record<string, Stats> = {};
  let lastAt: { gone: number; at: number } | null = null;
  const used: { kind: PromptKind; person: string | null }[] = [];
  for (let i = 0; i < plays.length; i++) {
    const p = plays[i];
    for (const [who, d] of Object.entries(p.deltas ?? {})) for (const [k, v] of Object.entries(d)) (lines[who] ??= {})[k] = (lines[who][k] ?? 0) + v;
    const kind = breakAt(plays, i, o.sides);
    const at = timeOf(p);
    if (!kind || !Number.isFinite(at) || p.period > 4) continue;
    const between = kind === "quarter" || kind === "half";
    const left = between ? 0 : clockS(p.clock);
    if (left == null) continue;
    const gone = (p.period - 1) * QUARTER_S + (QUARTER_S - left);
    // The half always asks its own, however lately the last one was.
    if (lastAt && kind !== "half" && (gone - lastAt.gone < PROMPT_GAP_S || at - lastAt.at < PROMPT_GAP_MS)) continue;
    // The half's own question keeps its place, and the end of a game has nothing left worth calling.
    if ((p.period === 2 && !between && left < PROMPT_GAP_S) || (p.period === 4 && left < PROMPT_GAP_S)) continue;
    // A call someone made: 10 minutes to itself. One made from a prompt is that prompt's, not a person's.
    const theirs = o.calls.filter((c) => !out.some((x) => sameCall(x, c)));
    if (theirs.some((c) => c.at <= at && at - c.at < AFTER_CALL_MS)) continue;

    const seen = plays.slice(0, i + 1);
    const now: GameAt = { status: "in", period: p.period, half: null, left: left / QUARTER_S, lastPlay: keptPlays(seen).at(-1)?.id ?? p.id, moment: at, between, next: nextDrive(seen, o.sides) };
    const made = pick(o, kind, now, seen, lines, used, gone / (4 * QUARTER_S));
    if (!made) continue;
    out.push({ ...made, text: makeWords(o.league, made.make).sentence, id: p.id, at, until: at + LIFE_MS[kind] });
    used.push({ kind: made.kind, person: made.person });
    lastAt = { gone, at };
  }
  return out;
}

type Made = Omit<CallPrompt, "id" | "at" | "until" | "text">;
type Used = { kind: PromptKind; person: string | null }[];

/** The game as it's asked about: where it is, its plays up to then and everyone's numbers from them. */
interface Stand {
  now: GameAt;
  plays: Play[];
  lines: Record<string, Stats>;
  /** How much of regulation is gone, 0 to 1. */
  gone: number;
}

function pick(o: PromptIn, kind: Break, now: GameAt, plays: Play[], lines: Record<string, Stats>, used: Used, gone: number): Made | null {
  const last = used[used.length - 1] ?? null;
  const part = partFor(kind, now, o.league);
  for (const k of inOrder(kind, used)) {
    if (k === last?.kind) continue;
    const made = ofKind(o, k, part, { now, plays, lines, gone }, used, lastAsked(used))[0];
    if (made) return made;
  }
  return null;
}

/** The kinds at a break: whichever hasn't been asked for longest; the break's own order settles a tie. The half always opens with who
 *  wins the 2nd. */
function inOrder(kind: Break, used: Used): PromptKind[] {
  const since = (k: PromptKind) => used.map((x) => x.kind).lastIndexOf(k);
  return [...FIRST[kind]].sort((a, b) => (kind === "half" ? 0 : since(a) - since(b)));
}
const lastAsked = (used: Used) => used.filter((x) => x.person).at(-1)?.person ?? null;

/** What can be asked of a kind, best first (one each of the players'). `not`: whoever was asked about last. */
function ofKind(o: PromptIn, k: PromptKind, part: PartChoice | null, at: Stand, used: Used, not: string | null = null): Made[] {
  const one = (m: Made | null) => (m ? [m] : []);
  if (k === "drive") return one(drive(o, at));
  if (!part?.part) return [];
  return k === "winner" ? one(winner(o, part, at)) : k === "points" ? one(points(o, part, at)) : players(o, part, at, used, not);
}

const lineOf = (o: PromptIn) => ({ homeBy: o.homeBy ?? null, total: o.total });
/** The odds are the NFL's own (a check's stand-in league replays its games). */
const oddsIn = (o: PromptIn) => /^football\/(nfl|zt-)/.test(o.league);

function drive(o: PromptIn, at: Stand): Made | null {
  const team = o.sides.find((s) => s.id === at.now.next?.id) ?? null;
  const c: CallChoice | undefined = callChoices(o.league, at.now, o.sides).find((x) => x.id === "drive");
  if (!team || !c) return null;
  const odds = oddsIn(o) ? driveOdds(at.plays, team.id, o.sides[1].id, lineOf(o)) : null;
  return { kind: "drive", note: odds ? "How often drives like this one end each way" : null, odds, make: { kind: "call", stat: "", call: "drive", part: c.part, words: c.words, ofName: team.short }, team: team.id, person: null };
}

function winner(o: PromptIn, part: PartChoice, at: Stand): Made | null {
  // A quarter is often level, and level counts for nobody (a 2nd half is 11% of the time): only the half.
  if (part.id !== "h2") return null;
  const [a, b] = o.sides.map((s) => ({ short: s.short, n: scoreOf(at.plays[at.plays.length - 1], s.id) })).sort((x, y) => y.n - x.n);
  const standing = `${a.n === b.n ? `Level at ${a.n}` : `${a.short} up ${a.n}-${b.n}`} ${at.now.between ? "at the half" : "now"}`;
  const odds = oddsIn(o) ? halfOdds(o.sides[0].id, o.sides[1].id, lineOf(o)) : null;
  return { kind: "winner", note: `${standing} · a tie counts for nobody`, odds, make: { kind: "winner", stat: "score", part: part.part, words: wordsOf(part) }, team: null, person: null };
}

/** What helps answer a number, quietly: what's projected of the whole game, what's so far and where that's heading; or, of a part that
 *  ends sooner, what's projected by then, on the question's own scale. Heading only of a part that starts now, so what's so far and
 *  what's expected of the part add up to it. */
function numbers(part: PartChoice, now: GameAt, projected: number, soFar: number, x: number): string {
  const f = part.part?.from;
  const t = part.part?.to;
  if (!t || !(f?.kind === "next-unit" || (f?.kind === "period" && now.between && f.period === now.period + 1))) return `projected ${Math.round(projected)} · ${soFar} so far`;
  const by = t.kind === "period" && t.period < 4 ? (t.period === 2 ? "by the half" : "by the 4th") : null;
  return by ? `projected ${Math.round(soFar + x)} ${by} · ${soFar} so far` : `projected ${Math.round(projected)} · ${soFar} so far · heading for ${Math.round(soFar + x)}`;
}

function points(o: PromptIn, part: PartChoice, at: Stand): Made | null {
  if (!o.total) return null;
  const so = o.sides.reduce((n, s) => n + scoreOf(at.plays[at.plays.length - 1], s.id), 0);
  const x = expected(o.total, so, at.gone) * MIDDLE[spanOf(part, at.now.period)].score * share(part, at.now);
  const line = lineFor(x, 1);
  if (line < 6) return null;
  return { kind: "points", note: `Both teams: ${numbers(part, at.now, o.total, so, x)}`, odds: oddsIn(o) ? lineOdds("score", line) : null, make: { kind: "ou", stat: "score", line, prompt: true, of: null, part: part.part, words: wordsOf(part) }, team: null, person: null };
}

/** The players worth asking about, one number each, the biggest game of anyone not asked about yet first. */
function players(o: PromptIn, part: PartChoice, at: Stand, used: Used, not: string | null): Made[] {
  const { now, plays, lines, gone } = at;
  const over = share(part, now);
  const hurt = new Set(
    statusesAt({ injuries: o.injuries, plays, people: o.people, teams: o.sides.map((s) => ({ id: s.id, abbreviation: s.abbr })), lines })
      .list.filter((x) => x.kind !== "other" && !(x.kind === "questionable" && !x.play))
      .map((x) => x.id)
  );
  // And whoever the game's report has out now, whatever they did before it said so.
  for (const i of o.injuries) if (ruledOut(i.status)) hurt.add(i.id);
  const asked = used.filter((x) => x.person);
  const lastTeam = o.people.find((x) => x.id === lastAsked(used))?.team ?? null;
  const all: { made: Made; person: string; worth: number }[] = [];
  const score = plays[plays.length - 1];
  for (const who of o.people) {
    const l = lines[who.id];
    if (!l || !who.team || who.id === not || hurt.has(who.id)) continue;
    const pr = o.projections.find((x) => x.side === who.team && plainName(x.name) === plainName(who.name));
    if (!pr) continue;
    for (const n of NUMBERS) {
      const projected = pr[n.stat];
      if (!projected || (l[n.touch] ?? 0) < n.touches) continue;
      // The side's passer now, never one who's come out.
      if (n.stat === "PYDS" && passer(plays, who.team) !== who.id) continue;
      const so = l[n.stat] ?? 0;
      const whole = expected(projected, so, gone);
      const up = o.sides.reduce((d, s) => d + (s.id === who.team ? 1 : -1) * scoreOf(score, s.id), 0);
      const middle = MIDDLE[spanOf(part, now.period)][n.stat][up <= -7 ? 0 : up >= 7 ? 2 : 1];
      const x = whole * over * middle;
      if (x < n.least) continue;
      const line = lineFor(x, 1);
      const same = o.people.some((q) => q.id !== who.id && lines[q.id] && surname(q.name) === surname(who.name));
      const short = same ? `${who.name[0]}. ${surname(who.name)}` : surname(who.name);
      // The biggest game of anyone not asked about yet; the other side's turn after one side's.
      const worth = whole / n.usual - asked.filter((q) => q.person === who.id).length * 2 - (who.team === lastTeam ? 0.5 : 0);
      all.push({ worth, person: who.id, made: { kind: "player", note: numbers(part, now, projected, so, x).replace(/^p/, "P"), odds: oddsIn(o) ? lineOdds(n.stat, line) : null, make: { kind: "ou", stat: n.stat, line, prompt: true, of: `espn:${who.id}`, ofName: short, part: part.part, words: wordsOf(part) }, team: who.team, person: who.id } });
    }
  }
  all.sort((a, b) => b.worth - a.worth || a.person.localeCompare(b.person));
  return all.filter((x, i) => all.findIndex((y) => y.person === x.person) === i).map((x) => x.made);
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

/** Whether a call on the couch is the one this prompt makes (someone else answered it first): the same question, made at its break. */
function sameCall(p: Pick<CallPrompt, "at" | "text">, c: { at: number; text: string }): boolean {
  return c.at >= p.at - 1000 && c.at - p.at < SAME_MS && c.text === p.text;
}
export const callOfPrompt = <C extends { at: number; text: string }>(p: CallPrompt, calls: C[]): C | null => calls.find((c) => sameCall(p, c)) ?? null;

/** What a call's about, short, beside your answer to it ("49ers' next drive", "Purdy, passing yards", "2nd half"). */
export function callAbout(text: string): string {
  const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
  const drive = /^How does the (.+?['’]s? next drive) end/i.exec(text);
  if (drive) return drive[1];
  const ou = /^(?:(.+) gets )?\d+ or more (.+?) in (?:the )?(.+)\?$/i.exec(text);
  if (ou) return ou[1] ? `${ou[1]}, ${ou[2]}` : cap(`${ou[2]}, ${ou[3]}`);
  const won = /^Who wins (?:the )?(.+)\?$/i.exec(text);
  if (won) return cap(won[1]);
  return cap(text.replace(/\?$/, ""));
}

/**
 * The prompt to show at `moment`, or null: the last one, while it's still worth it, nothing's scored since and the part it asks about
 * hasn't begun (all of it at your moment, so a clock behind live is asked as live was).
 */
export function promptNow(o: PromptIn, moment: number): CallPrompt | null {
  const p = promptsOf(o).at(-1);
  if (!p || moment < p.at || moment >= p.until) return null;
  const i = o.plays.findIndex((x) => x.id === p.id);
  const after = o.plays.slice(i + 1).filter((x) => !x.final);
  if (after.some((x, j) => moved(j ? after[j - 1] : o.plays[i], x, o.sides))) return null;
  if (p.make.part && windowOpenedAt(keptPlays(o.plays), p.make.part) != null) return null;
  return p;
}

// ---- the game button's ----

/** How many it deals at most. */
export const BEST = 6;
/** How long after a play its next drive is still worth asking about (ms): clear of nine in ten of the drives after it, measured on
 *  Sunday 2026-12-20's 12 games (from a score 101 s, a punt's timeout 124, a punt or a turnover alone 51, a 4th down coming up 107). */
const OPEN_MS = { score: 95_000, timeout: 110_000, over: 40_000, fourth: 60_000, quarter: 150_000, half: 13 * 60_000 };
/** A quarter that starts sooner than this (seconds of game clock) is about to. */
const SOON_S = 60;
/** Surer than this, an answer's as good as settled: no question. */
const SURE = 80;

/** A question without its number, so it's the same one at another line: a call's and a made game's over/under alike. */
export function askKey(text: string): string {
  const ou = /^Over or under [\d.]+ (.+?)(?: for (.+?))?( (?:in|from) .+)?\?$/i.exec(text);
  // From a side's next drive on is the rest of the game, whoever's it is.
  const rest = (w: string | undefined) => (/ next drive on$/i.test(w ?? "") ? "in the rest of the game" : (w ?? "").trim());
  const more = /^(?:(.+) gets )?\d+ or more (.+?)( (?:in|from) .+)?\?$/i.exec(text);
  const [who, what, when] = ou ? [ou[2], ou[1], ou[3]] : more ? [more[1], more[2], more[3]] : [null, text, null];
  return [who ?? "", what, rest(when ?? undefined)].join("|").toLowerCase();
}

/** Whether a question's been asked on this game, whatever its line; a drive's, only about the same drive. */
function wasAsked(x: { text: string; make: MakeAsk }, plays: Play[], asked: { at: number; text: string }[]): boolean {
  return asked.some((a) => {
    if (askKey(a.text) !== askKey(x.text)) return false;
    if (x.make.call !== "drive") return true;
    const then = plays.filter((p) => timeOf(p) <= a.at).at(-1);
    return !!then && windowOpenedAt(keptPlays(plays), { from: { kind: "next-unit", after: then.id }, to: { kind: "unit" } }) == null;
  });
}

/**
 * The best calls to make at `moment`, best first, up to six, each a different kind or person: the popup's own first while it's due,
 * then the same questions in the same order. Never one in `asked` (yours, the couch's, and the ones the popup has asked), nor about
 * something about to start; empty when there's nothing good left. `o.plays` are those up to `moment`.
 */
export function bestCalls(o: PromptIn, moment: number, asked: { at: number; text: string }[]): CallPrompt[] {
  if (o.league.split("/")[0] !== "football" || o.sides.length !== 2) return [];
  const plays = o.plays.filter((p) => !p.final);
  const last = plays[plays.length - 1];
  if (!last || last.period > 4 || last.kind === "end-of-regulation") return [];
  const between = last.kind === "end-period" || last.kind === "end-of-half";
  const left = between ? 0 : clockS(last.clock);
  if (left == null) return [];
  const lines: Record<string, Stats> = {};
  for (const p of plays) for (const [who, d] of Object.entries(p.deltas ?? {})) for (const [k, v] of Object.entries(d)) (lines[who] ??= {})[k] = (lines[who][k] ?? 0) + v;
  const now: GameAt = { status: "in", period: last.period, half: null, left: left / QUARTER_S, lastPlay: keptPlays(plays).at(-1)?.id ?? last.id, moment, between, next: nextDrive(plays, o.sides) };
  const stand: Stand = { now, plays, lines, gone: ((last.period - 1) * QUARTER_S + (QUARTER_S - left)) / (4 * QUARTER_S) };

  // The break it's in, past any timeout since, and how long ago that was: whether the next drive is still a while off.
  let i = plays.length - 1;
  while (i > 0 && /timeout|warning/.test(plays[i].kind)) i--;
  const p = plays[i];
  const kind = p.kind === "punt" ? "punt" : breakAt(plays, i, o.sides);
  const since = moment - timeOf(p);
  const over = i < plays.length - 1 ? OPEN_MS.timeout : OPEN_MS.over;
  const open = kind === "punt" || kind === "turnover" ? over : kind === "score" ? OPEN_MS.score : kind === "half" ? OPEN_MS.half : kind == null && p.spot?.sport === "football" && p.spot.down === 4 ? OPEN_MS.fourth : Infinity;
  const nextOpen = since < open;
  // A half's last minute can end before the drive does; ahead in a game's last two, a side only runs the clock out.
  const lead = o.sides.reduce((n, s) => n + (s.id === now.next?.id ? 1 : -1) * scoreOf(last, s.id), 0);
  const drives = nextOpen && (between || last.period % 2 === 1 || (left >= 60 && !(last.period === 4 && left <= 120 && lead > 0)));

  // The part a number's about. At a break, what starts with the next snap. During a drive that would leave the drive out (it starts with
  // the next one), so the next quarter, or the 2nd half; in the 4th, from the next drive on, said so.
  const by = new Map(partChoices(o.league, now).choices.map((c) => [c.id, c]));
  const half = last.period === 2;
  const next = by.get(half ? "h2" : `p${last.period + 1}`) ?? null;
  const later = between ? (since < (half ? OPEN_MS.half : OPEN_MS.quarter) ? next : null) : half || left >= SOON_S ? next : last.period === 1 ? (by.get("h2") ?? null) : null;
  const long = last.period % 2 === 1 || left >= PROMPT_GAP_S;
  const rest = between || !nextOpen || !long ? null : kind ? partFor("score", now, o.league) : last.period === 4 && now.next ? (by.get("rest") ?? null) : null;

  const used: Used = promptsOf(o).map((x) => ({ kind: x.kind, person: x.person }));
  const order = inOrder(kind ?? "score", used);
  const ways = [...order, ...(["drive", "player", "points", "winner"] as const).filter((k) => !order.includes(k))].map((k) => (k === "drive" ? (drives ? ofKind(o, k, null, stand, used) : []) : ofKind(o, k, k === "winner" ? (half ? later : null) : (rest ?? later), stand, used)));
  // One of each kind, then the next players.
  const made = [...ways.flatMap((x) => x.slice(0, 1)), ...ways.flatMap((x) => x.slice(1))].map((x) => ({ ...x, id: last.id, at: moment, until: Infinity, text: makeWords(o.league, x.make).sentence }));
  const due = promptNow(o, moment);
  const best = due ? [due, ...made.filter((x) => askKey(x.text) !== askKey(due.text) && !(due.person && x.person === due.person))] : made;
  return best.filter((x) => !wasAsked(x, plays, asked) && !Object.values(x.odds ?? {}).some((n) => n > SURE)).slice(0, BEST);
}
