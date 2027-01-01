// Head to head (docs/design-round/h2h-spec.md): one game between two people, as every size of it is drawn: the page, a row, the tile, Tonight's line, the
// watch along's row, the reveal's card. The sums are the server's (read.ts, off the league's engine); this is their shape, and what's said about them, pure and
// with no engine in it, so a phone and a test can both read it.

import { timesSay } from "../captain";

export interface Rec {
  won: number;
  lost: number;
  tied: number;
}
/** One castaway's night for somebody: what they came to and what for. `points` is null before there are any; `why` adds up to it. */
export interface Line {
  id: string;
  points: number | null;
  why?: Why[];
  /** Somebody's captain: `points` is already this many times what the castaway got, and `why` ends with what that added. */
  times?: number;
}
export interface Why {
  label: string;
  p: number;
}
/** One side of a game, as it's sent: castaways by their ids (whoever reads it has the cast). */
export interface SideRead {
  id: string;
  /** Going into the episode before it, and with it in after. */
  rec: Rec;
  /** Null until a game's been played: everybody's first of nobody. */
  place: number | null;
  /** Who they have for it, in the cast's order: never an order that says who starts. */
  team: string[];
  /** Null while who they've started is theirs alone: nobody else's phone is sent it (or there's nothing to start: a best few count). */
  starters: Line[] | null;
  bench: Line[];
  total: number | null;
  /** What else counted that episode, beside the people they started. */
  beside?: number;
  /** What they come to a night on paper before the episode (`paperOf`): yours by who you're starting, anybody else's by their best, as many as they start. */
  paper: number | null;
  /** Each of your own team's points a night so far, for yours to be worked out again as you change your mind. */
  nightly?: Record<string, number | null>;
  /** Whose armband it is, where a starter counts twice: your own only. */
  captain?: string;
  /** Before it locks, with nobody in their lineup yet. */
  notSet?: true;
  /** At their own pace, and not at this episode yet: who they start can still change. */
  waiting?: true;
}
/** `before`: who anybody else starts doesn't show. `locked`: it does, and nothing's scored. `after`: it's scored. */
export type Phase = "before" | "locked" | "after";
export type Winner = "a" | "b" | "tie";
/** Why a level game went to somebody: more points this season, or the better seed (a playoff's). */
export type LevelBy = "season" | "seed";
export interface GameOf<S> {
  n: number;
  phase: Phase;
  round: string | null;
  a: S;
  /** Null: nobody to play. */
  b: S | null;
  /** With nobody to play, the middle of everybody's points is who they play, its score once there is one. Null where they sit it out, or there's somebody. */
  middle: { total: number | null } | null;
  winner: Winner | null;
  /** Level on points, and given to one of them. */
  level: "a" | "b" | null;
  /** Before it: who'd get it, level. */
  tieTo: "a" | "b" | null;
  by: LevelBy | null;
  /** Scored, and not settled: somebody in it hasn't watched it, so it's on nobody's record. */
  soFar: boolean;
  /** Scored, and it counts for nobody (nobody scored). */
  void: boolean;
}
/** Two read across: whoever you both started beside themselves, the rest best beside best. `gap`: how far the left one came out ahead (under 0, the right one). */
export interface PairRead {
  a: string | null;
  b: string | null;
  gap: number;
}
export interface MatchRead extends GameOf<SideRead> {
  /** Everybody who was started, what decided it first: they add up to the two totals' difference, less what counted beside them. */
  pairs: PairRead[];
}

/** A game in the season's list: who, their points, and how it went. The codes are short because there's one for every pair of every episode. */
export interface GameRead {
  a: string;
  b: string | null;
  /** Their points; `q` the middle score where there's nobody. Left out until they're scored. */
  p?: number;
  q?: number;
  /** Nobody to play: the middle score, else they sit it out. */
  mid?: true;
  won?: Winner;
  level?: LevelBy;
  soFar?: true;
}
export interface WeekRead {
  n: number;
  phase: Phase;
  round: string | null;
  games: GameRead[];
}
export interface Row {
  id: string;
  rec: Rec;
  place: number | null;
  /** The regular season's points, which the places go by after the wins. */
  points: number;
  /** In the playoffs still, or the champion. */
  alive?: true;
  champion?: true;
}
/** A league's head to head as one person may see it: everybody's every game, where everybody stands, and your next and last game whole. */
export interface H2HRead {
  me: string | null;
  weeks: WeekRead[];
  rows: Row[];
  /** How many go through to the playoffs, and the episode those start in once it's known. */
  playoffs: { teams: number; from: number | null; rounds: number } | null;
  /** How many each of you starts (a best few: how many count); `best`: nobody chooses, the best count. */
  starts: number;
  best: boolean;
  /** Episodes somebody wasn't in it for (gone by then, or not in yet), for whoever missed any: nobody's night that, so no bar and no nought. */
  missed?: Record<string, number[]>;
  next: MatchRead | null;
  last: MatchRead | null;
}

/** One episode of it for its reveal: your game whole, everybody's, and where it left you, with whoever's in them (a reveal opens before anything else has loaded). */
export interface DuelNight {
  me: string;
  match: MatchRead;
  week: WeekRead;
  rows: Row[];
  place: { was: number | null; is: number | null; of: number };
  seats: { id: string; name: string; face: string; bot: boolean }[];
  cast: { id: string; name: string; photo: string | null }[];
}

// ---------- the same, with its people ----------

export interface Person {
  id: string;
  name: string;
  photo: string | null;
  /** Every night they've been in it so far, never one to come. */
  nights: { n: number; p: number }[];
  /** What their nights come to. */
  sofar: number;
  points: number | null;
  /** What they got it for, the most first: they add up to `points`. */
  why: Why[];
  /** Somebody's captain, and how many times over they count. */
  times: number | null;
}
export interface Side {
  id: string;
  /** Whose face and color: their account's, a bot's its seat's. */
  face: string;
  name: string;
  you: boolean;
  bot: boolean;
  rec: Rec;
  place: number | null;
  team: Person[];
  starters: Person[] | null;
  bench: Person[];
  total: number | null;
  beside: number;
  paper: number | null;
  notSet: boolean;
  waiting: boolean;
}
export interface Pair {
  a: Person | null;
  b: Person | null;
  gap: number;
}
export interface Match extends GameOf<Side> {
  pairs: Pair[];
}

/** Who a game's read is about: the seats, and the cast with their nights (a game's own table, cast and castWeeks). */
export interface People {
  me: string | null;
  seat: (id: string) => { name: string; face: string; bot: boolean };
  cast: (id: string) => { name: string; photo: string | null; /** In the game for Episode n. */ nights: { n: number; p: number }[] };
}

const round = (x: number) => Math.round(x * 10) / 10;
export const sum = (l: { points: number | null }[]) => round(l.reduce((t, x) => t + (x.points ?? 0), 0));
export const num = (x: number) => `${x < 0 ? "−" : ""}${Math.abs(round(x)).toLocaleString("en-US")}`;
const NOBODY_YET: Rec = { won: 0, lost: 0, tied: 0 };

/** A whole game with its people on it. `start`: who you have starting now, in place of who the server was told. */
export function dress(r: MatchRead, who: People): Match {
  const person = (id: string, l?: Line): Person => {
    const c = who.cast(id);
    const nights = c.nights.filter((x) => x.n < r.n);
    return { id, name: c.name, photo: c.photo, nights, sofar: sum(nights.map((x) => ({ points: x.p }))), points: l?.points ?? null, why: l?.why ?? [], times: l?.times ?? null };
  };
  const side = (s: SideRead): Side => ({
    id: s.id, ...who.seat(s.id), you: s.id === who.me, rec: s.rec, place: s.place, team: s.team.map((id) => person(id)),
    starters: s.starters && s.starters.map((l) => person(l.id, l)), bench: s.bench.map((l) => person(l.id, l)), total: s.total, beside: s.beside ?? 0, paper: s.paper, notSet: !!s.notSet, waiting: !!s.waiting,
  });
  const [a, b] = [side(r.a), r.b && side(r.b)];
  const of = (s: Side | null, id: string | null) => (id === null ? null : (s?.starters?.find((p) => p.id === id) ?? null));
  return { ...r, a, b, pairs: r.pairs.map((p) => ({ a: of(a, p.a), b: of(b, p.b), gap: p.gap })) };
}
/** A game off the season's list as a row: who, their points, and how it went. `left`: whoever's season it is. */
export function rowOf(h: Pick<H2HRead, "rows">, w: WeekRead, g: GameRead, who: People, left: string | null = who.me): Match {
  const turn = left !== null && g.b === left;
  const side = (id: string, total: number | undefined): Side => {
    const r = h.rows.find((x) => x.id === id);
    return { id, ...who.seat(id), you: id === who.me, rec: r?.rec ?? NOBODY_YET, place: r?.place ?? null, team: [], starters: null, bench: [], total: total ?? null, beside: 0, paper: null, notSet: false, waiting: false };
  };
  const flip = <T extends Winner | null>(x: T): T => (turn && (x === "a" || x === "b") ? ((x === "a" ? "b" : "a") as T) : x);
  const [a, b] = [side(g.a, g.p), g.b === null ? null : side(g.b, g.q)];
  const won = g.won ?? null;
  return {
    n: w.n, phase: w.phase, round: w.round, a: turn && b ? b : a, b: turn && b ? a : b, middle: b || !g.mid ? null : { total: g.q ?? null },
    winner: flip(won), level: g.level && (won === "a" || won === "b") ? flip(won) : null, tieTo: null, by: g.level ?? null, soFar: !!g.soFar, void: w.phase === "after" && !g.soFar && !won && g.p !== undefined && (!!b || !!g.mid), pairs: [],
  };
}
/** An episode's games as rows, yours first and on your left. */
export const rowsOf = (h: Pick<H2HRead, "rows">, w: WeekRead, who: People): Match[] => {
  const mine = (g: GameRead) => who.me !== null && (g.a === who.me || g.b === who.me);
  return [...w.games].sort((x, y) => Number(mine(y)) - Number(mine(x))).map((g) => rowOf(h, w, g, who));
};
/** Somebody's own games, in order, them on the left. */
export const seasonOf = (h: H2HRead, id: string, who: People): Match[] =>
  h.weeks.flatMap((w) => w.games.filter((g) => g.a === id || g.b === id).map((g) => rowOf(h, w, g, who, id)));

// ---------- the sums a screen asks for ----------

/** How far ahead the left one is (under 0, the right one), once there are two scores. */
export function ahead(m: Pick<Match, "a" | "b" | "middle">): number | null {
  const them = m.b ? m.b.total : (m.middle?.total ?? null);
  return m.a.total === null || them === null ? null : round(m.a.total - them);
}
/** Everybody who was started, beside somebody: whoever you both started beside themselves, and the rest best beside best. What decided it is first, then less and
 *  less of it down to level, then what went the other way. `lead`: how far ahead the left side came out. */
export function across(a: Line[], b: Line[], lead: number): PairRead[] {
  const pts = (l: Line | undefined) => l?.points ?? 0;
  const twin = (l: Line, them: Line[]) => them.find((x) => x.id === l.id);
  const own = (l: Line[], them: Line[]) => l.filter((x) => !twin(x, them)).sort((x, y) => pts(y) - pts(x));
  const [x, y] = [own(a, b), own(b, a)];
  const of = (p: Line | undefined, q: Line | undefined): PairRead => ({ a: p?.id ?? null, b: q?.id ?? null, gap: round(pts(p) - pts(q)) });
  const all = [...a.filter((l) => twin(l, b)).map((l) => of(l, twin(l, b))), ...Array.from({ length: Math.max(x.length, y.length) }, (_, i) => of(x[i], y[i]))];
  const to = Math.sign(lead);
  const weight = (p: PairRead) => (to ? to * p.gap : Math.abs(p.gap));
  return all.sort((p, q) => weight(q) - weight(p));
}

/** What some of a team come to a night, each by their points a night so far, the captain as many times over as they count. Null where anybody has too little to go by. */
export function paperOf(nightly: Record<string, number | null>, starts: readonly string[], captain: string | null = null, times = 1): number | null {
  if (!starts.length || starts.some((id) => (nightly[id] ?? null) === null)) return null;
  return starts.reduce((t, id) => t + nightly[id]! * (id === captain ? times : 1), 0);
}
/** Somebody else's: their best, as many as they start, the best of them who can be (`rests` can't) as the captain. It's the same whoever they're starting. */
export function bestPaper(nightly: Record<string, number | null>, slots: number, times = 1, rests: string | null = null): number | null {
  const l = Object.keys(nightly).sort((x, y) => (nightly[y] ?? 0) - (nightly[x] ?? 0) || (x < y ? -1 : 1)).slice(0, slots);
  return paperOf(nightly, l, l.find((id) => id !== rests) ?? l[0] ?? null, times);
}
/** Who's ahead on paper before an episode, in words, to a whole point, and even only when that's none: "On paper: Rose by 2". Null with nobody to play or nothing to
 *  go by. */
export function onPaper(m: { a: Pick<Side, "name" | "you" | "paper">; b: Pick<Side, "name" | "you" | "paper"> | null }): string | null {
  if (!m.b || m.a.paper === null || m.b.paper === null) return null;
  const gap = m.a.paper - m.b.paper;
  // (A half goes up, whatever a sum of fifths made of it.)
  const by = Math.round(Math.abs(gap) + 1e-9);
  return `On paper: ${by ? `${gap < 0 ? m.b.name : m.a.you ? "you" : m.a.name} by ${by}` : "even"}`;
}

/** What a page's longest bar stands for: every bar on it is drawn to this, so they can be held against each other. The widest gap on the page, and never under
 *  half its biggest score: a page of close games looks close. */
export function reach(page: Match[], whole: Match[] = []): number {
  const gaps = [...page.map((m) => ahead(m) ?? 0), ...whole.flatMap((m) => m.pairs.map((p) => p.gap))];
  return Math.max(1, ...gaps.map(Math.abs), ...totals(page).map((x) => Math.abs(x) / 2));
}
const totals = (page: Match[]) => page.flatMap((m) => [m.a.total, m.b?.total ?? m.middle?.total ?? null]).filter((x): x is number => x !== null);
/** The room some scores take, in digits, the same on every row: whole ones, and whether any has a half. `minus`: one of these is a digit too, where there's
 *  something just left of the column. */
export function room(l: number[], minus = false): { w: number; half: boolean } {
  return { w: Math.max(1, ...l.map((x) => String(Math.trunc(Math.abs(x))).length + (minus && x < 0 ? 1 : 0))), half: l.some((x) => !Number.isInteger(x)) };
}
/** A page's: the right-hand score has the middle line on its left. */
export const roomOf = (page: Match[]) => room(totals(page), true);

/** The one of theirs to watch out for: whoever's had the biggest night of those they have and you don't (yours cancel out). Null with nothing to go on. */
export function threat(m: Match): Person | null {
  if (!m.b) return null;
  const mine = new Set(m.a.team.map((p) => p.id));
  const best = (p: Person) => Math.max(...p.nights.map((x) => x.p), 0);
  const [top] = m.b.team.filter((p) => !mine.has(p.id) && best(p) > 0).sort((p, q) => best(q) - best(p) || q.sofar - p.sofar);
  return top ?? null;
}

// ---------- the words ----------

/** What being the captain added, the last of somebody's reasons. */
export const TWICE = "Counts twice";
/** A reason in the fewest plain words, for one line in half a card where it fits: its part by the name people use ("Won the Immunity challenge": "Won Immunity"),
 *  and nothing its own words already say. By how it's put, never by a list of one show's. */
export const brief = (label: string) =>
  label
    .replace(/^(Tribe won|Team won|Won|(?:2nd|3rd) in) the (.+?) challenge$/, "$1 $2")
    .replace(/^Won the (?=[A-Z])/, "Won ")
    .replace(/^Voted (with|against) the majority$/, (_, way: string) => `${way === "with" ? "With" : "Against"} the majority`)
    .replace(/^Each (\w)(.*?) received$/, (_, c: string, rest: string) => `${c.toUpperCase()}${rest}s`);

/** What somebody got theirs for, the biggest first. Past four, three and the rest as one line with its own sum, so the column still adds up. Being the captain is
 *  always said, and last: it's what the rest counts by. */
export function reasons(p: Pick<Person, "why" | "points">): { first: Why[]; more: Why[]; twice: Why | null } {
  const way = (x: Why) => Number(x.p > 0 === (p.points ?? 0) > 0);
  const l = p.why.filter((x) => !COUNTS.test(x.label)).sort((x, y) => Math.abs(y.p) - Math.abs(x.p) || way(y) - way(x));
  const cut = l.length > 4 ? 3 : l.length;
  return { first: l.slice(0, cut), more: l.slice(cut), twice: p.why.find((x) => COUNTS.test(x.label)) ?? null };
}
export const countsTimes = (x: number) => (x === 2 ? TWICE : `Counts ${timesSay(x)} times`);
const COUNTS = /^Counts (twice|[\d.½]+ times)$/;

/** Whoever sat on a loser's bench and would have won it, had they started in place of the lowest who did. (Never in place of a captain: somebody else would be it.) */
export function missed(m: Match, s: Side): string | null {
  const them = s === m.a ? m.b : m.a;
  if (!them || !s.starters?.length || s.total === null || them.total === null || (m.winner !== "a" && m.winner !== "b") || m.winner === (s === m.a ? "a" : "b")) return null;
  const top = [...s.bench].sort((p, q) => (q.points ?? 0) - (p.points ?? 0))[0];
  return top && s.total - Math.min(...s.starters.filter((p) => !p.times).map((p) => p.points ?? 0)) + (top.points ?? 0) > them.total ? top.id : null;
}

export const who = (s: Pick<Side, "name" | "you">) => (s.you ? "You" : s.name);
/** "Won 3 · Lost 2 · Tied 1": the word before every number, a tie only where there's been one. */
export const recordParts = (r: Rec): string[] => [`Won ${r.won}`, `Lost ${r.lost}`, ...(r.tied ? [`Tied ${r.tied}`] : [])];
export const recordSaid = (r: Rec): string => recordParts(r).join(" · ");
/** Why a level game went to somebody, or would. */
export const levelSaid = (by: LevelBy | null) => (by === "season" ? "more points this season" : "finished higher");

/** How it went, in words that are the same wherever it's said. */
export function said(m: Match): string {
  const gap = ahead(m);
  if (m.a.total === null) return "";
  const obj = (s: Side) => (s.you ? "you" : s.name);
  const leads = (name: string, you: boolean) => `${name} ${you ? "lead" : "leads"} by ${num(Math.abs(gap ?? 0))} so far`;
  if (m.void) return "Nobody scored, so it doesn’t count";
  if (m.middle && gap !== null) {
    if (m.soFar) return gap === 0 ? "Level so far" : gap > 0 ? leads(who(m.a), m.a.you) : leads("The middle score", false);
    return `${who(m.a)} ${m.winner === "a" ? "beat" : m.winner === "b" ? "lost to" : "tied"} the middle score${m.winner === "tie" ? "" : ` by ${num(Math.abs(gap))}`}`;
  }
  if (!m.b) return `${who(m.a)} scored ${num(m.a.total)}`;
  if (gap === null) return "";
  if (m.soFar || m.winner === null) return gap === 0 ? "Level so far" : ((s) => leads(who(s), s.you))(gap > 0 ? m.a : m.b);
  if (m.winner === "tie") return `${who(m.a)} and ${m.b.name} tied`;
  const [w, l] = m.winner === "a" ? [m.a, m.b] : [m.b, m.a];
  return m.level ? `${who(w)} ${w.you ? "win" : "wins"} the tie` : `${who(w)} beat ${obj(l)} by ${num(Math.abs(gap))}`;
}
