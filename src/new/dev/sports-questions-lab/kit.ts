import type { Play, Stats } from "@/lib/sports/sport";
import FIT from "./odds.json";

// Basketball's, hockey's and baseball's questions during a game (docs/design-round/other-sports-questions-spec.md; BACKLOG 1212, 1126, 796): what the three pickers share, for the lab and for
// the counts (scripts/dev-test/sports-questions.js). Nothing live reads it. Football's is questions-lab/picker.ts, and the rule's the same: a question at each of television's own breaks, a quick
// one unless one's already riding that will be known by the next, a longer one otherwise. Each sport says where its breaks are and what it asks (basketball.ts, hockey.ts, baseball.ts).
// Pure, from the plays up to the break.

export interface Side {
  id: string;
  short: string;
  abbr: string;
}
export interface Person {
  id: string;
  name: string;
  /** As a question says it: a surname. */
  called: string;
  team: string;
}
/** A game as it's asked about. */
export interface Game {
  /** Away first. */
  sides: [Side, Side];
  plays: Play[];
  people: Record<string, Person>;
  /** The book's: both sides' points, and what the home side's favored by (negative: the away side is). */
  total: number | null;
  homeBy: number | null;
  /** How much likelier the home side is to win, by the book's money (0 even, 1 about three in four): hockey's and baseball's, whose spread's always a goal and a half. */
  edge: number;
  /** The nine who start, as they bat: baseball's. */
  order?: Record<string, string[]>;
  /** What each of them makes a game this season, and in how many (GP). */
  avg: Record<string, Stats>;
}

export type Where = "tv" | "short";
/** A stop in a game: which play made it, when, what sort it is (each sport's own), and whether there's a minute in it. */
export interface Stop {
  i: number;
  at: number;
  brk: string;
  where: Where;
}
export interface Answer {
  value: string;
  label: string;
  team?: string;
  person?: string;
}
export interface Question {
  id: string;
  i: number;
  at: number;
  brk: string;
  kind: string;
  /** Known by the next break, as a rule. */
  quick: boolean;
  lead: string;
  ask: string;
  short: string;
  answers: [Answer, Answer];
  odds: Record<string, number>;
  team: string | null;
  people: string[];
  /** What the odds were read from, for the fit. */
  fit: { key: string; x: number[] };
  /** Anything its kind settles by: a number to reach, a period, a clock. */
  by: Record<string, number | string | null>;
  /** When it'll be known, in a word or two, for the row it's watched in. */
  when: string;
}
/** One that could be asked, before it's been given a break. */
export type Made = Omit<Question, "id" | "i" | "at" | "brk">;

export interface Came {
  answer: string | "off" | null;
  at: number | null;
  i: number | null;
}
export const OPEN: Came = { answer: null, at: null, i: null };

/** How a number's getting on, for the row. */
export interface Standing {
  now: number;
  to: number;
  unit: string;
}

export interface Sport {
  league: string;
  /** Every stop there is, in order, its own start and its long rest's end included. */
  stops(g: Game): Stop[];
  /** What could be asked at one, whatever its odds. */
  asks(g: Game, s: Stop): Made[];
  /** Which kinds go first at a sort of break; the long ones apart. */
  quick(g: Game, s: Stop): string[];
  long(g: Game, s: Stop): string[];
  cameOf(g: Game, q: Question, upto: number, done: boolean): Came;
  /** The first play after a break that gives an answer away: until then there's time. */
  starts(g: Game, i: number): number;
  /** Its long rests (halftime, an intermission), which aren't a quiet. */
  rests(g: Game): [from: number, to: number][];
  /** Whether it's asked in the part of the game where chips are double, and how far through the game it is (0 to 1). */
  lateChips(g: Game, q: Question): boolean;
  far(g: Game, q: Question): number;
  /** From a break to its question being up on a phone, in seconds, as it was timed. */
  lags: number[];
  /** What was counted beside each other, where it isn't the usual three. */
  paces?: Record<string, Pace>;
  standing?(g: Game, q: Question, upto: number): Standing | null;
  /** The last break there'll be one at. */
  last(g: Game, s: Stop): boolean;
  /** Nothing new's asked here: it's nearly over. */
  late(g: Game, s: Stop): boolean;
}

export const timeOf = (p: Play | undefined) => (p?.at ? Date.parse(p.at) : NaN);
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const W = FIT as unknown as Record<string, number[]>;
/** How likely the first answer is. */
export const chanceOf = (key: string, x: number[]) => (W[key] ? Math.min(0.95, Math.max(0.05, sig(W[key].reduce((n, w, i) => n + w * (x[i] ?? 0), 0)))) : 0.5);
/** How likely a number's reached, by how far off it is for what's usually to come (`z`, in its own spread). Before it's been learned, a bell's. */
export const reach = (key: string, z: number) => (W[key] ? chanceOf(key, [1, z]) : sig(-1.7 * z));
/** A number nearest to even. */
export const evenest = <T,>(xs: T[], p: (x: T) => number): T | undefined => xs.reduce<T | undefined>((a, b) => (a === undefined || Math.abs(p(b) - 0.5) < Math.abs(p(a) - 0.5) ? b : a), undefined);

export const YES_NO: [Answer, Answer] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];
export const twoSides = (g: Game): [Answer, Answer] => g.sides.map((s) => ({ value: s.id, label: s.short, team: s.id })) as [Answer, Answer];
export function put(q: Partial<Made> & Pick<Made, "kind" | "quick" | "lead" | "ask" | "short" | "when">, key: string, x: number[], answers: [Answer, Answer] = YES_NO): Made {
  const pc = Math.round(100 * chanceOf(key, x));
  return { team: null, people: [], by: {}, ...q, answers, odds: { [answers[0].value]: pc, [answers[1].value]: 100 - pc }, fit: { key, x } };
}

export const sumStat = (plays: Play[], from: number, to: number, who: string, stat: string) => {
  let n = 0;
  for (let i = from; i <= to; i++) n += plays[i].deltas?.[who]?.[stat] ?? 0;
  return n;
};
export const teamStat = (g: Game, from: number, to: number, team: string, stat: string) => {
  let n = 0;
  for (let i = from; i <= to; i++) for (const [who, d] of Object.entries(g.plays[i].deltas ?? {})) if (g.people[who]?.team === team) n += d[stat] ?? 0;
  return n;
};
export const scoreAt = (g: Game, i: number, team: string) => g.plays[i]?.score?.[team] ?? 0;
export const leadAt = (g: Game, i: number, team: string) => g.sides.reduce((n, s) => n + (s.id === team ? 1 : -1) * scoreAt(g, i, s.id), 0);
export const otherOf = (g: Game, team: string) => g.sides.find((s) => s.id !== team)!;
export const sideOf = (g: Game, team: string) => g.sides.find((s) => s.id === team)!;
export const has = (s: string) => (/s$/i.test(s) ? "have" : "has");
export const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

export interface Pace {
  /** Only television's own; or every stop; or that and two at each. */
  at: "tv" | "all";
  /** The least real time from one to the next. */
  gapMs: number;
  /** The most long ones open at once. */
  long: number;
  two?: boolean;
  /** Only at these of them. */
  only?: (s: Stop, g: Game) => boolean;
  /** No likelier than this. */
  even?: number;
}
/** Nearer even than a long one has to be: it's over in minutes, and there's another along. Football's. */
export const EVEN = 0.63;
/** One a person picked may lean more. */
export const THEIRS = 0.75;
/** Never one answer that's right two times in three. */
export const FAIR = 2 / 3;

export const oddsOf = (q: Pick<Made, "odds">) => Math.max(...Object.values(q.odds)) / 100;

/** A game's questions at a pace, in order. */
export function questionsAt(sport: Sport, g: Game, pace: Pace): Question[] {
  const out: Question[] = [];
  let last = -Infinity;
  for (const s of sport.stops(g)) {
    if (s.where === "short" && pace.at === "tv") continue;
    if (pace.only && !pace.only(s, g)) continue;
    const own = s.brk === "opens" || s.brk === "half";
    if (!own && s.at - last < pace.gapMs) continue;
    if (sport.late(g, s)) continue;
    const upto = Math.max(0, s.i);
    const open = out.filter((q) => sport.cameOf(g, q, upto, false).answer == null);
    const all = sport.asks(g, s);
    const since = (k: string) => out.map((x) => x.kind).lastIndexOf(k);
    const byTurn = (ks: string[]) => ks.filter((k) => k !== out.at(-1)?.kind).sort((x, y) => since(x) - since(y));
    const times = (q: Made) => out.filter((u) => u.kind === q.kind && u.people[0] === q.people[0]).length;
    const pick = (ks: string[], even: number): Question | undefined => {
      for (const k of byTurn(ks)) {
        const of = all.filter((q) => q.kind === k && oddsOf(q) <= even && !open.some((u) => u.kind === q.kind && u.people.join() === q.people.join()));
        // Whoever hasn't been asked about, then the nearest to even.
        const q = of.sort((x, y) => times(x) - times(y) || oddsOf(x) - oddsOf(y))[0];
        if (q) return { ...q, id: `${g.plays[upto].id}${s.brk === "opens" || /again$/.test(s.brk) ? `:${s.brk}` : ""}`, i: s.i, at: s.at, brk: s.brk };
      }
    };
    const quick = () => pick(sport.quick(g, s), pace.even ?? EVEN);
    const long = () => (open.filter((q) => !q.quick).length >= pace.long ? undefined : pick(sport.long(g, s), FAIR));
    const soon = open.some((q) => q.quick);
    // The rest of the game's is the last there'll be, so there's something on it till it's over.
    const first = soon || sport.last(g, s) || s.brk === "half" || s.brk === "quarter" ? (long() ?? quick()) : (quick() ?? long());
    if (!first) continue;
    out.push(first);
    const more = pace.two ? (first.quick ? long() : quick()) : undefined;
    if (more) out.push({ ...more, id: `${more.id}:b` });
    last = s.at;
  }
  return out;
}
