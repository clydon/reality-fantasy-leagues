import FIT from "./ask-odds.json";
import type { Play, Stats } from "./sport";

// Questions at a game's own breaks, for the sports whose questions are all their own: basketball, hockey and baseball (docs/design-round/other-sports-questions-spec.md; the user's yes, January 1, 2027).
// What they share is here. Where each one's breaks are, when it goes quiet, what it asks, how likely each answer is and what settles it is in a file of its own: ask-basketball.ts, ask-hockey.ts,
// ask-baseball.ts. Football's has the same rule (ask-football.ts, ask-pace.ts) and is a drive at a time.
//
// The rule: one at every ad break. A quick one, known in minutes, unless a quick one's still going; then a long one, while there are fewer than `LONG` of those.
//
// Three things hold for every one of them:
//   - It's kept and sent as what it asks (`BreakAsk`), never as words. Each phone writes those from its own plays, so nobody behind reads anything from later than where they are.
//   - What came of it is read from the plays alone. Where they don't say, or the game stops short of what was asked, it's "off": it counts for nobody and the chips go back. Never a guess.
//   - None is left waiting: overtime, extra innings and a shootout settle it or give it back, and nothing that's asked or said tells anybody there's to be one.
// Pure. tests/ask-breaks.test.js; over whole seasons, scripts/dev-test/sports-questions.js.

export interface AskSide {
  id: string;
  short: string;
}
export interface AskPerson {
  id: string;
  name: string;
  /** As a question says it: a surname, with a first letter where two share one. */
  called: string;
  team: string;
}
/** A game up to your moment, as it's asked about. */
export interface AskGame {
  /** Away first. */
  sides: [AskSide, AskSide];
  plays: Play[];
  people: Record<string, AskPerson>;
  /** The book's, from before it began: both sides' points, and what the home side's favored by (negative: the away side is). */
  total: number | null;
  homeBy: number | null;
  /** How much likelier the home side is to win, by the book's money (matchup.ts edgeOf: 0 even, 1 about three in four): hockey's and baseball's, whose spread's always a goal or a run and a half. */
  edge: number | null;
  /** What each of them makes a game this season, and in how many (GP). */
  avg: Record<string, Stats>;
  /** Anybody who's hurt or ruled out. */
  out?: ReadonlySet<string>;
  /** When it was to begin (ms), for the one before it. */
  starts?: number | null;
  /** The calls people made on it: each has the break to itself. */
  calls?: { at: number }[];
}

/** Somebody by their id, as a question says them: a surname. */
export type Called = (id: string) => string;

/** What's asked. */
export interface BreakAsk {
  /** Which it is, with its sport in front: `basketball-man`. They're all kept in one place, and every sport has a first something. */
  of: string;
  team?: string;
  /** Somebody to watch, and the other one, as a stat's asked (`espn:4426515`). */
  who?: string;
  and?: string;
  /** A number to get to. */
  to?: number;
  /** Where it's over with: the next timeout (or the quarter's end, if that's first), its period's end, halftime, the end. */
  by?: "stop" | "period" | "half" | "end";
  period?: number;
  /** A half inning; without it, the whole of the inning. */
  half?: "top" | "bottom";
  /** How far into the period, in seconds: hockey's. */
  clock?: number;
}
/** How one reads. */
export interface Says {
  /** What's true now, and the question. */
  lead: string;
  ask: string;
  /** The question on one line, by itself. */
  short: string;
  title: string;
  /** In the three or four words a chip has. */
  chip: string;
  answers: [Answer, Answer];
}
export interface Answer {
  value: string;
  label: string;
  team?: string;
  person?: string;
}
export interface Came {
  /** What was right; "off" where it counts for nobody; null while it isn't known. */
  answer: string | "off" | null;
  /** The play that settled it (ms), and which it is. */
  at: number | null;
  i: number | null;
}
/** A stop in a game: which play made it (-1: before any), when, what sort it is (each sport's own), and how long a question's worth bringing up there. */
export interface Stop {
  i: number;
  at: number;
  brk: string;
  life: number;
}
/** One that could be asked, before it's been given a break. */
export interface Made {
  /** Without its sport. */
  kind: string;
  ask: BreakAsk;
  odds: Record<string, number>;
  team: string | null;
  people: string[];
  /** What its odds are fitted on (sports-questions.js --fit). */
  fit: { key: string; x: number[] };
}
export interface BreakQuestion extends Made {
  /** Its break's play; `opens` before the first of them; a `.3` after it for the second a long rest has. The same on every phone. */
  id: string;
  i: number;
  at: number;
  until: number;
  brk: string;
  /** Known in minutes, as a rule. */
  quick: boolean;
  /** Asked in the game's last part, when chips are double. */
  late: boolean;
}

/** A sport's own. It goes by its kinds without the sport's name (`man`), and never sees another's. */
export interface BreakSport {
  /** What goes in front, and its leagues'. */
  name: string;
  league: string;
  /** What it reads of somebody's season (`AskGame.avg`), by the league's own leaders' keys (leaders.ts). */
  reads?: readonly string[];
  of: readonly string[];
  /** How long after the time it's listed for it begins, at the least (ms): an NBA game that says 7:30 tips at 7:40. */
  begins?: number;
  /** Which of them are about the next few minutes, and not one of the big ones. */
  soon: ReadonlySet<string>;
  /** Every ad break there's been, in order, with the one before it begins and a long rest's second. */
  stops: (plays: Play[], starts: number | null) => Stop[];
  /** What could be asked at one, whatever its odds. */
  asks: (g: AskGame, s: Stop) => Made[];
  /** Which kinds go first at a break; the long ones apart. */
  quick: (plays: Play[], s: Stop) => string[];
  long: (plays: Play[], s: Stop) => string[];
  /** Kinds that one play answers, so never one while another of them's open: who scores first is who scores next till somebody has. Where they're about somebody, only for whoever's in both. */
  alike?: readonly (readonly string[])[];
  /** The kinds for somebody who comes in while they're playing: none where there's nothing that's fair in the middle of things. */
  walk: string[];
  /** One score changes what's likely of any of those (a goal does, and a basket doesn't). */
  swings?: boolean;
  /** The last break there'll be one at, by the clock alone. */
  last: (plays: Play[], s: Stop) => boolean;
  /** Nothing new's asked here: it's nearly over, or past the end of the last period. */
  quiet: (plays: Play[], s: Stop) => boolean;
  /** Whether chips are double for one that's asked after this play. */
  late: (plays: Play[], i: number) => boolean;
  /** What's next after these plays, by where the game is: another break, halftime's own, the 2nd half's, or there are no more. `done`: whether the break they end at has had its question. */
  ahead?: (plays: Play[], done: boolean) => "break" | "half" | "second" | "none";
  /** In a game with more than one long rest, which part that's after or in, from its last play: "1st", "2nd". */
  part?: (p: Play) => string;
  /** A play that's played and not only written down: nobody has anything on anybody till the first of these. */
  snap: (p: Play) => boolean;
  /** Whether one's as this sport makes them: nothing missing, and nothing there that shouldn't be. For one that comes from somebody else's phone. */
  fine: (a: BreakAsk, sides: string[]) => boolean;
  /** `called`: how somebody's said (`Called`). `seen`: the plays there were as it was asked. */
  says: (a: BreakAsk, called: Called, seen: Play[], sides: [AskSide, AskSide]) => Says;
  /** The question whole, by itself, for anywhere that has no game beside it: who it's about, what, and by when. `side`: whose it is. */
  text?: (a: BreakAsk, called: Called, side: string) => string;
  /** When it'll be known: what comes after "We'll know". */
  when: (a: BreakAsk, seen: Play[]) => string;
  /** What came of it, in a line. */
  result: (a: BreakAsk, called: Called, answer: string, sides: [AskSide, AskSide]) => string;
  /** The play that settled one, in a word or two: "Halftime", "4:32". */
  fact?: (p: Play) => string;
  /** How a number's getting on. */
  standing: (a: BreakAsk, plays: Play[]) => Standing | null;
  /** What's come of one that was asked after the play at `i` (-1: before any). `over`: that's all the plays there'll be. */
  came: (a: BreakAsk, plays: Play[], i: number, over: boolean) => Came;
  /** What it's about, for the numbers a night ends with. */
  about: (a: BreakAsk) => "score" | "player" | "play";
  /** How far off knowing is: 0 the next play, 1 the next few minutes, 2 whenever it comes, 9 the end. */
  far: (a: BreakAsk) => 0 | 1 | 2 | 9;
  /** What anybody watching can ask, in the order it's offered. `him`: the one about a player, for whoever it is. `near`: what's asked where one doesn't fit as its turn comes, the nearest first. */
  wishes?: { menu: (g: AskGame) => Wish[]; him: (g: AskGame, id: string) => Wish | null; near: Record<string, string[]> };
  /** How it's said: where they come, about how many a game there are and how many of them are big ones, the last part of the game, and an answer that came once they'd started again. */
  words: { every: string; all: number; big: number; late: string; began?: string };
}
/** What somebody can ask for, as it's offered (ask-pace.ts AskItem), by its kind without the sport's name: about whatever's next and not the break you're in, so it's as good in ten minutes as it is now. */
export interface Wish {
  kind: string;
  man?: string;
  words: string;
  /** What's true so far, or how often it happens. */
  says: string;
}
export interface Standing {
  now: number;
  to: number;
  unit: string;
}

// ---- the odds ----

const W = FIT as unknown as Record<string, number[]>;
const sig = (x: number) => 1 / (1 + Math.exp(-x));
export const logit = (p: number) => Math.log(p / (1 - p));
/** How likely the first answer is: each kind's own fit (ask-odds.json). Even where there's none. */
export const chanceOf = (key: string, x: number[]) => (W[key] ? Math.min(0.95, Math.max(0.05, sig(W[key].reduce((n, w, i) => n + w * (x[i] ?? 0), 0)))) : 0.5);
/** How likely a number's reached, by how far off it is of what's usually to come (`z`, in its own spread). Before it's been fitted, a bell's. */
export const reach = (key: string, z: number) => (W[key] ? chanceOf(key, [1, z]) : sig(-1.7 * z));
/** Whichever's nearest to even. */
export const evenest = <T,>(xs: T[], p: (x: T) => number): T | undefined => xs.reduce<T | undefined>((a, b) => (a === undefined || Math.abs(p(b) - 0.5) < Math.abs(p(a) - 0.5) ? b : a), undefined);
export const oddsOf = (q: Pick<Made, "odds">) => Math.max(...Object.values(q.odds)) / 100;

// ---- what the three files use ----

export const YES_NO: [Answer, Answer] = [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }];
export const YES: [string, string] = ["yes", "no"];
export const bare = (id: string | undefined) => (id ?? "").replace(/^[a-z]+:/, "");
export const person = (id: string) => `espn:${id}`;
export const timeOf = (p: Play | undefined) => (p?.at ? Date.parse(p.at) : NaN);
export const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
/** Somebody's number over some of the plays (all of them up to `to`, from `from`). */
export function sumStat(plays: Play[], from: number, to: number, who: string, stat: string): number {
  let n = 0;
  for (let i = from; i <= to; i++) n += plays[i]?.deltas?.[who]?.[stat] ?? 0;
  return n;
}
/** Everybody's of a number on one play. */
export const allOf = (p: Play, stat: string) => Object.values(p.deltas ?? {}).reduce((n, d) => n + (d[stat] ?? 0), 0);
export const scoreAt = (plays: Play[], i: number, team: string) => plays[i]?.score?.[team] ?? 0;
export const leadOf = (plays: Play[], i: number, team: string) => Object.entries(plays[i]?.score ?? {}).reduce((n, [t, v]) => n + (t === team ? v : -v), 0);
/** Whoever's just scored on a play, and how many. */
export function gained(plays: Play[], i: number): { team: string; n: number } | null {
  for (const [team, n] of Object.entries(plays[i]?.score ?? {})) if (n > scoreAt(plays, i - 1, team)) return { team, n: n - scoreAt(plays, i - 1, team) };
  return null;
}
export const hasN = (name: string, n: number, one: string, many = `${one}s`) => `${name} has ${n || "no"} ${n === 1 ? one : many}${n ? "" : " yet"}`;
export const shortOf = (sides: [AskSide, AskSide], team: string | undefined) => sides.find((s) => s.id === team)?.short ?? "";
export const twoOf = (sides: [AskSide, AskSide]): [Answer, Answer] => [0, 1].map((n) => ({ value: sides[n].id, label: sides[n].short, team: sides[n].id })) as [Answer, Answer];
/** One that could be asked, at what it's fitted to. `name`: its sport's. */
export function maker(name: string, out: Made[]) {
  return (kind: string, ask: Omit<BreakAsk, "of">, fit: string, x: number[], values: [string, string] = YES) => {
    const key = `${name}-${fit}`;
    const pc = Math.round(100 * chanceOf(key, x));
    out.push({ kind, ask: { of: `${name}-${kind}`, ...ask }, odds: { [values[0]]: pc, [values[1]]: 100 - pc }, team: ask.team ?? null, people: [ask.who, ask.and].flatMap((w) => (w ? [bare(w)] : [])), fit: { key, x } });
  };
}
export const OPEN: Came = { answer: null, at: null, i: null };
/** What every sport's `came` is made of. `short`: whether the last play there'll be is from before the game should have been over. */
export function settler(plays: Play[], i0: number, over: boolean, short: boolean) {
  const end = (answer: Came["answer"], i: number): Came => ({ answer, i, at: timeOf(plays[i]) || null });
  const last = plays.length - 1;
  return {
    end,
    /** The first play after it that's so, or -1. */
    first(f: (p: Play, i: number) => boolean): number {
      for (let i = i0 + 1; i <= last; i++) if (f(plays[i], i)) return i;
      return -1;
    },
    /** It waited for something that never came: nobody's right. */
    none: (): Came => (over && last >= 0 ? end("off", last) : OPEN),
    /** It didn't happen, and now it can't: unless the game was stopped before it had its chance. */
    never: (): Came => (over && last >= 0 ? end(short ? "off" : "no", last) : OPEN),
  };
}
/** What one that comes from somebody else's phone may have in it, and must: nothing else. */
export function shaped(a: BreakAsk, sides: string[], has: Partial<Record<Exclude<keyof BreakAsk, "of">, boolean | ((v: never) => boolean)>>): boolean {
  const id = /^espn:\d{1,12}$/;
  for (const k of Object.keys(a) as (keyof BreakAsk)[]) if (k !== "of" && a[k] !== undefined && !has[k]) return false;
  for (const [k, f] of Object.entries(has)) {
    const v = a[k as keyof BreakAsk];
    if (v === undefined || (typeof f === "function" && !(f as (v: unknown) => boolean)(v))) return false;
  }
  return (a.team === undefined || sides.includes(a.team)) && (a.who === undefined || id.test(a.who)) && (a.and === undefined || (id.test(a.and) && a.and !== a.who)) && [a.to, a.period, a.clock].every((n) => n === undefined || (Number.isInteger(n) && n >= 0 && n <= 1_200));
}

// ---- the rule ----

/** The least real time from one to the next. */
export const GAP_MS = 4 * 60_000;
/** The most long ones going at once. */
export const LONG = 3;
/** A quick one's never likelier than this: nearer even than a long one has to be, since it's over in minutes and there's another along. */
export const EVEN = 0.63;
/** Nor any one answer right more than two times in three. */
export const FAIR = 2 / 3;
/** How long before it begins the first one's up. */
export const OPENS_MS = 3 * 60_000;
/** And how much later than that it can be, with the first one still worth bringing up to somebody who's just sat down. */
const LATER_MS = 6 * 60_000;
/** A sport's stops, the one before it begins by when it does and not by what it's listed for. */
export const stopsOf = (sport: BreakSport, plays: Play[], starts: number | null | undefined): Stop[] => sport.stops(plays, starts == null ? null : starts + (sport.begins ?? 0));
/** Every question of the game so far, in order: the same plays give the same ones on every phone, and more plays never change one that's been asked. `theirs`: those that somebody who's watching asked, each in the place of ours
 *  at its break, and by its id: what's asked after goes by what was. */
export function breakQuestions(sport: BreakSport, g: AskGame, theirs: (Made & { id: string })[] = []): BreakQuestion[] {
  const plays = g.plays;
  const out: BreakQuestion[] = [];
  let last = -Infinity;
  for (const s of stopsOf(sport, plays, g.starts)) {
    // A long rest always has its own: where the last one's barely up, it waits its four minutes, and there's time. (A break nobody has the time of has none: nobody'd know when it was up.)
    const at = s.brk === "half" ? Math.max(s.at, last + GAP_MS) : s.at;
    if (!(at - last >= GAP_MS) || sport.quiet(plays, s) || g.calls?.some((c) => c.at <= at && at - c.at < GAP_MS)) continue;
    const seen = { ...g, plays: plays.slice(0, s.i + 1) };
    const open = out.filter((q) => sport.came(q.ask, seen.plays, q.i, false).answer == null);
    const all = sport.asks(seen, s);
    const since = (k: string) => out.map((x) => x.kind).lastIndexOf(k);
    const same = (a: Made, b: Made) => (a.kind === b.kind && a.people.join() === b.people.join()) || (!!sport.alike?.some((x) => x.includes(a.kind) && x.includes(b.kind)) && (!b.people.length || b.people.some((id) => a.people.includes(id))));
    const times = (q: Made) => out.filter((u) => u.kind === q.kind && u.people[0] === q.people[0]).length;
    const pick = (kinds: string[], even: number): Made | undefined => {
      // Whichever hasn't been asked for longest, never the last one's again; the list's own order settles a tie.
      for (const k of kinds.filter((x) => x !== out.at(-1)?.kind).sort((a, b) => since(a) - since(b))) {
        const fair = all.filter((q) => q.kind === k && oddsOf(q) <= even && !open.some((u) => same(u, q)));
        // Whoever hasn't been asked about, then the nearest to even.
        const q = fair.sort((a, b) => times(a) - times(b) || oddsOf(a) - oddsOf(b))[0];
        if (q) return q;
      }
    };
    const quick = () => pick(sport.quick(seen.plays, s), EVEN);
    const long = () => (open.filter((q) => !q.quick).length >= LONG ? undefined : pick(sport.long(seen.plays, s), FAIR));
    // The last there'll be is about the rest of it, so there's something on it till it's over.
    const big = open.some((q) => q.quick) || sport.last(seen.plays, s) || s.brk === "half" || s.brk === "quarter";
    const id = s.i < 0 ? "opens" : `${plays[s.i].id}${s.brk === "again" ? ".3" : ""}`;
    const q = theirs.find((x) => x.id === id) ?? (big ? (long() ?? quick()) : (quick() ?? long()));
    if (!q) continue;
    out.push({ ...q, id, i: s.i, at, until: at + s.life + (s.i < 0 && !plays.some((p) => p.at) ? LATER_MS : 0), brk: s.brk, quick: sport.soon.has(q.kind), late: sport.late(plays, s.i) });
    last = at;
  }
  return out;
}

/** Where one was asked from, by its id alone, as the plays are now (a play that's put in late moves every one after it): -1 for the one before it began, null where its play's been taken out. */
export function breakAt(id: string, plays: Play[]): number | null {
  if (id === "opens") return -1;
  const i = plays.findIndex((p) => p.id === id.replace(/\.[3w]$/, ""));
  return i < 0 ? null : i;
}

/** What somebody could ask at a stop, or what a room's question is held to: every one there could be, a little further from even than ours (another phone's numbers are a few either side). */
export const breakAsks = (sport: BreakSport, g: AskGame, s: Stop, even = EVEN + 0.06): Made[] => sport.asks({ ...g, plays: g.plays.slice(0, s.i + 1) }, s).filter((q) => oddsOf(q) <= (sport.soon.has(q.kind) ? even : Math.max(even, FAIR)));

/** What there is for somebody who comes in while they're playing, before any break: the long ones, the nearest even first. None where there's nothing fair to ask in the middle of things. (It has no end:
 *  that's how the next play knows there was no break to be taken back, call-fair.ts FairCall.) */
export function breakFirsts(sport: BreakSport, g: AskGame, moment: number, even = FAIR): BreakQuestion[] {
  const i = g.plays.length - 1;
  const s: Stop = { i, at: moment, brk: "walk", life: 90_000 };
  if (i < 0 || !sport.walk.length || sport.quiet(g.plays, s)) return [];
  const all = sport.asks(g, s).filter((q) => sport.walk.includes(q.kind) && oddsOf(q) <= even);
  return all.sort((a, b) => oddsOf(a) - oddsOf(b)).map((q) => ({ ...q, id: `${g.plays[i].id}.w`, i, at: moment, until: Infinity, brk: s.brk, quick: false, late: sport.late(g.plays, i) }));
}
export const breakFirst = (sport: BreakSport, g: AskGame, moment: number): BreakQuestion | null => breakFirsts(sport, g, moment)[0] ?? null;
