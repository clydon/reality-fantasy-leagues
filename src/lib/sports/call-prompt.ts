import { statusesAt, type GameInjury } from "./live-status";
import { lineFor, partShare } from "./lines";
import { keptPlays } from "./final";
import { callChoices, makeWords, nextDrive, partChoices, type CallChoice, type GameAt, type MakeAsk, type PartChoice, type PartWords } from "./make-game";
import type { ProjectedPlayer } from "./projections";
import type { Play, Stats } from "./sport";
import { windowOpenedAt } from "./window";

// Calls that come up by themselves during a game (the user, 2026-12-21: "Automatically add the occasional midgame call while you're
// watching ... read the data of the game so far and ask relevant questions"): what to ask, and when. Everything a prompt makes is
// Make a game's (make-game.ts makeSpec): this only picks one. Pure, from the plays up to your moment: the same plays give the same
// prompts, so someone live and someone an hour behind are asked the same things at the same points of the game. Football only so far.
//
// When: at a break (a score, a punt gone to a timeout, a turnover, a quarter's end, the half), never sooner than 5 minutes of game
// clock after the last prompt or 10 real minutes after a call a person made. The last 5 minutes before the half ask nothing, so the
// half itself always can; the two-minute warnings and the last 5 minutes of the game don't ask (what's left is over too soon).
// What: something that starts now (the user: "something in the short term to watch for"): how the next drive ends, a player's yards or
// both teams' points from here to the half or the end, in the next quarter at a quarter's break, in the 2nd half (and who wins it) at
// the half. Whichever kind hasn't been asked for longest; never the same kind or the same person twice running.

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
  /** What helps answer it, quietly under it ("61 so far"), or null. */
  note: string | null;
  /** What Make a game is asked for. */
  make: MakeAsk;
  /** A side its picture is (a drive's), or the person a number is about (their provider id, bare). */
  team: string | null;
  person: string | null;
}

/** Game clock between two of the app's prompts (seconds), and real time after a call a person made. */
export const PROMPT_GAP_S = 5 * 60;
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
 *  asked (behind by 7 or more, close, ahead by 7 or more: a side ahead stops throwing, one behind stops running): the 2025 season's 272
 *  games and Sunday 2026-12-20's (the sports lane's run, good to about 0.1). Null: nothing as often as not, so never asked. */
type Middle = readonly [behind: number, close: number, ahead: number | null];
const MIDDLE: Record<"q2" | "h2" | "late", Record<(typeof NUMBERS)[number]["stat"], Middle>> = {
  q2: { PYDS: [1.03, 1.03, 1.03], RYDS: [0.7, 0.7, 0.7], RECYDS: [0.78, 0.78, 0.78] },
  h2: { PYDS: [1.18, 0.94, 0.77], RYDS: [0.72, 0.82, 0.92], RECYDS: [0.96, 0.64, 0.44] },
  late: { PYDS: [1.45, 1.05, 0.52], RYDS: [0.34, 0.61, 0.61], RECYDS: [0.68, 1, null] },
};
/** Both teams' points, the same way. */
const POINTS = { q2: 1.26, h2: 1.03, late: 1.09 } as const;
/** From the 1st half to its end reads as the 2nd quarter does, from the 3rd quarter to the game's as the 2nd half. */
const spanOf = (part: PartChoice, period: number) => (part.id === "p2" || part.id === "rest1" ? "q2" : part.id === "h2" || (part.id === "rest" && period === 3) ? "h2" : "late");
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
  let lastAt: number | null = null;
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
    if (lastAt != null && gone - lastAt < PROMPT_GAP_S) continue;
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
    lastAt = gone;
  }
  return out;
}

type Made = Omit<CallPrompt, "id" | "at" | "until" | "text">;

function pick(o: PromptIn, kind: Break, now: GameAt, plays: Play[], lines: Record<string, Stats>, used: { kind: PromptKind; person: string | null }[], gone: number): Made | null {
  const last = used[used.length - 1] ?? null;
  const since = (k: PromptKind) => used.map((x) => x.kind).lastIndexOf(k);
  // Whichever hasn't been asked for longest; this break's own order settles a tie. The half always opens with who wins the 2nd.
  const order = FIRST[kind].filter((k) => k !== last?.kind).sort((a, b) => (kind === "half" ? 0 : since(a) - since(b)));
  const part = partFor(kind, now, o.league);
  for (const k of order) {
    const made = k === "drive" ? drive(o, now) : !part?.part ? null : k === "winner" ? winner(part) : k === "points" ? points(o, part, now, plays, gone) : player(o, part, now, plays, lines, used, gone);
    if (made) return made;
  }
  return null;
}

function drive(o: PromptIn, now: GameAt): Made | null {
  const team = o.sides.find((s) => s.id === now.next?.id) ?? null;
  const c: CallChoice | undefined = callChoices(o.league, now, o.sides).find((x) => x.id === "drive");
  if (!team || !c) return null;
  return { kind: "drive", note: null, make: { kind: "call", stat: "", call: "drive", part: c.part, words: c.words, ofName: team.short }, team: team.id, person: null };
}

function winner(part: PartChoice): Made | null {
  // A quarter is often level, and level counts for nobody (a 2nd half is 11% of the time): only the half.
  if (part.id !== "h2") return null;
  return { kind: "winner", note: "Just the 2nd half's points. A tie counts for nobody", make: { kind: "winner", stat: "score", part: part.part, words: wordsOf(part) }, team: null, person: null };
}

function points(o: PromptIn, part: PartChoice, now: GameAt, plays: Play[], gone: number): Made | null {
  if (!o.total) return null;
  const so = o.sides.reduce((n, s) => n + scoreOf(plays[plays.length - 1], s.id), 0);
  const line = lineFor(expected(o.total, so, gone) * POINTS[spanOf(part, now.period)], share(part, now));
  if (line < 6) return null;
  return { kind: "points", note: `Both teams together. ${so} so far`, make: { kind: "ou", stat: "score", line, prompt: true, of: null, part: part.part, words: wordsOf(part) }, team: null, person: null };
}

function player(o: PromptIn, part: PartChoice, now: GameAt, plays: Play[], lines: Record<string, Stats>, used: { kind: PromptKind; person: string | null }[], gone: number): Made | null {
  const over = share(part, now);
  const hurt = new Set(
    statusesAt({ injuries: o.injuries, plays, people: o.people, teams: o.sides.map((s) => ({ id: s.id, abbreviation: s.abbr })), lines })
      .list.filter((x) => x.kind !== "other" && !(x.kind === "questionable" && !x.play))
      .map((x) => x.id)
  );
  // And whoever the game's report has out now, whatever they did before it said so.
  for (const i of o.injuries) if (/^(out|doubtful|injured reserve|physically unable|suspen)/i.test(i.status)) hurt.add(i.id);
  const asked = used.filter((x) => x.person);
  const lastPerson = asked[asked.length - 1]?.person ?? null;
  const lastTeam = o.people.find((x) => x.id === lastPerson)?.team ?? null;
  const all: { made: Made; worth: number }[] = [];
  const score = plays[plays.length - 1];
  for (const who of o.people) {
    const l = lines[who.id];
    if (!l || !who.team || who.id === lastPerson || hurt.has(who.id)) continue;
    const pr = o.projections.find((x) => x.side === who.team && plainName(x.name) === plainName(who.name));
    if (!pr) continue;
    for (const n of NUMBERS) {
      const projected = pr[n.stat];
      if (!projected || (l[n.touch] ?? 0) < n.touches) continue;
      // The side's passer now, never one who's come out.
      if (n.stat === "PYDS" && passer(plays, who.team) !== who.id) continue;
      const whole = expected(projected, l[n.stat] ?? 0, gone);
      const up = o.sides.reduce((d, s) => d + (s.id === who.team ? 1 : -1) * scoreOf(score, s.id), 0);
      const middle = MIDDLE[spanOf(part, now.period)][n.stat][up <= -7 ? 0 : up >= 7 ? 2 : 1];
      const x = middle == null ? 0 : whole * over * middle;
      if (x < n.least) continue;
      const line = lineFor(x, 1);
      const same = o.people.some((q) => q.id !== who.id && lines[q.id] && surname(q.name) === surname(who.name));
      const short = same ? `${who.name[0]}. ${surname(who.name)}` : surname(who.name);
      // The biggest game of anyone not asked about yet; the other side's turn after one side's.
      const worth = whole / n.usual - asked.filter((q) => q.person === who.id).length * 2 - (who.team === lastTeam ? 0.5 : 0);
      all.push({ worth, made: { kind: "player", note: `${l[n.stat] ?? 0} so far`, make: { kind: "ou", stat: n.stat, line, prompt: true, of: `espn:${who.id}`, ofName: short, part: part.part, words: wordsOf(part) }, team: who.team, person: who.id } });
    }
  }
  return all.sort((a, b) => b.worth - a.worth || (a.made.person ?? "").localeCompare(b.made.person ?? ""))[0]?.made ?? null;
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
