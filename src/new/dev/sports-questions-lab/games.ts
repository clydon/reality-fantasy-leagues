// Three real games (world-<family>.json, from sports-questions-world.js) and what the app's own rule asks of them (src/lib/sports/ask-breaks.ts, and each sport's own beside it). Everything a screen says
// about a game is read from its plays here. Who's watching is football's lab's made-up people (questions-lab/night.ts).
import { BASEBALL } from "@/lib/sports/ask-baseball";
import { BASKETBALL } from "@/lib/sports/ask-basketball";
import { breakAsks, breakQuestions, type Answer, type AskGame, type AskSide, type BreakAsk, type BreakSport, type Came, type Made } from "@/lib/sports/ask-breaks";
import { HOCKEY } from "@/lib/sports/ask-hockey";
import { winOf } from "@/lib/sports/call-points";
import type { CallView, Standing } from "@/lib/sports/call-view";
import type { Play, Stats } from "@/lib/sports/sport";
import type { Side } from "../../sports/live-strip";
import worldBaseball from "./world-baseball.json";
import worldBasketball from "./world-basketball.json";
import worldHockey from "./world-hockey.json";

export type SportId = "basketball" | "hockey" | "baseball";
/** One as a screen reads it: what's asked (`of`), and its words as they are at its break. */
export interface Question {
  id: string;
  i: number;
  at: number;
  brk: string;
  kind: string;
  quick: boolean;
  of: BreakAsk;
  lead: string;
  ask: string;
  short: string;
  title: string;
  answers: [Answer, Answer];
  odds: Record<string, number>;
  team: string | null;
  people: string[];
  when: string;
}
export interface Night extends AskGame {
  id: SportId;
  league: string;
  sport: BreakSport;
  sides: [Side, Side] & [AskSide, AskSide];
  /** The night's questions, in order. */
  asked: Question[];
  /** How many a game, as it's said. */
  about: number;
}
const read = (g: Night, q: Made, at: Pick<Question, "id" | "i" | "at" | "brk">): Question => {
  const seen = g.plays.slice(0, at.i + 1);
  const { lead, ask, short, title, answers } = g.sport.says(q.ask, (id) => g.people[id]?.called ?? "", seen, g.sides);
  const when = g.sport.when(q.ask, seen);
  return { ...at, kind: q.kind, quick: g.sport.soon.has(q.kind), of: q.ask, lead, ask, short, title, answers, odds: q.odds, team: q.team, people: q.people, when: `${when[0].toUpperCase()}${when.slice(1)}` };
};
const load = (id: SportId, sport: BreakSport, world: unknown): Night => {
  const g = { ...(world as Omit<Night, "id" | "sport" | "asked" | "about">), id, sport, about: sport.words.all, asked: [] as Question[] } as Night;
  g.asked = breakQuestions(sport, g).map((q) => read(g, q, { id: q.id, i: q.i, at: q.at, brk: q.brk }));
  return g;
};
export const GAMES: Record<SportId, Night> = { basketball: load("basketball", BASKETBALL, worldBasketball), hockey: load("hockey", HOCKEY, worldHockey), baseball: load("baseball", BASEBALL, worldBaseball) };

export const askedAt = (g: Night, i: number) => g.asked.find((q) => q.i === i)!;
/** What somebody could ask at a stop, near enough even. */
export const asksAt = (g: Night, i: number): Question[] => {
  const s = g.sport.stops(g.plays, null).find((x) => x.i === i)!;
  return breakAsks(g.sport, g, s).map((q, n) => read(g, q, { id: `${g.plays[i].id}:ask${n}`, i, at: s.at, brk: s.brk }));
};
export const askOf = (g: Night, i: number, kind: string, who?: string) => asksAt(g, i).find((q) => q.kind === kind && (!who || q.people.includes(who)))!;
export const cameAt = (g: Night, q: Question, upto: number): Came => g.sport.came(q.of, g.plays.slice(0, upto + 1), q.i, upto >= g.plays.length - 1);
export const winFor = (q: Question, answer: string, bet: number) => winOf(bet, q.odds[answer] ?? 50);
export const labelOf = (q: Question, answer: string | null) => q.answers.find((a) => a.value === answer)?.label ?? "";

/** One of them as the app's own parts read a call. */
export const viewFor = (g: Night, q: Question): CallView => {
  const s = g.sport.standing(q.of, g.plays.slice(0, q.i + 1));
  return { lead: q.lead, ask: q.ask, short: q.short, title: q.title, answers: q.answers, team: q.team, person: q.answers.some((a) => a.person) ? null : (q.people[0] ?? null), track: s ? { from: s.now, to: s.to, unit: s.unit } : null };
};
export const standingAt = (g: Night, q: Question, upto: number): Standing | null => {
  const s = g.sport.standing(q.of, g.plays.slice(0, Math.max(0, upto) + 1));
  return s ? { answer: cameAt(g, q, upto).answer, at: null, now: s.now, both: null } : null;
};

/** Everybody's numbers so far: what the rink and the diamond say. */
export const linesAt = (g: Night, upto: number): Record<string, Stats> => {
  const out: Record<string, Stats> = {};
  for (const p of g.plays.slice(0, upto + 1)) for (const [who, d] of Object.entries(p.deltas ?? {})) for (const [k, v] of Object.entries(d)) (out[who] ??= {})[k] = (out[who][k] ?? 0) + v;
  return out;
};

// ---- a play, in a line of the talk ----

const SHOWN: Record<SportId, RegExp> = {
  basketball: /^(three|field-goal|miss|blocked|turnover|free-throw|timeout|period-end)$/,
  hockey: /^(goal|shot-on-goal|penalty|stoppage|period-end)$/,
  baseball: /^(out|strikeout|walk|single|double|triple|home-run|hit-by-pitch|fielders-choice|error|sacrifice|double-play|pitching-change|stolen-base)/,
};
const POINTS = (p: Play, was: Play | undefined) => Object.entries(p.score ?? {}).reduce((n, [t, v]) => n + v - (was?.score?.[t] ?? 0), 0);
export interface PlayLine {
  id: string;
  n: number;
  team: string | null;
  words: string;
}
const named = (g: Night, text: string) => Object.values(g.people).reduce((t, x) => t.replaceAll(x.name, x.called), text.replace(/\n/g, " ").replace(/\s*\(.*?\)/g, ""));
/** A basket, as somebody'd say it: what was worth saying is who, and whether it was a three, a layup or from how far. */
function hoop(g: Night, p: Play, text: string): string {
  if (p.kind === "timeout") return "Timeout";
  if (p.kind === "turnover") {
    const who = Object.values(g.people).find((x) => text.startsWith(x.called));
    return who ? `${who.called}, turnover` : /shot clock/i.test(text) ? "Out of time to shoot" : "Turnover";
  }
  const block = /^(.+?) blocks (.+?) ?['’]s /.exec(text);
  if (block) return `${block[2]} blocked by ${block[1]}`;
  const shot = /^(.+?) (makes|misses) (.*)$/.exec(text);
  if (!shot) return text;
  const [, who, did, what] = shot;
  const made = did === "makes";
  const feet = Number(/(\d+)-foot/.exec(what)?.[1] ?? 0);
  if (/free throw/.test(what)) return made ? `${who}, free throw` : `${who} misses a free throw`;
  if (p.kind === "three" || /three point/.test(what) || (!made && feet > 23)) return made ? `${who} hits a three` : `${who} misses a three`;
  const near = /(layup|dunk)/.exec(what)?.[1];
  return near ? (made ? `${who}, a ${near}` : `${who} misses a ${near}`) : feet > 4 ? (made ? `${who} from ${feet} feet` : `${who} misses from ${feet} feet`) : made ? `${who} scores` : `${who} misses`;
}
/** What a play's called, short: a surname, and what he did. */
export function lineOf(g: Night, i: number): PlayLine | null {
  const p = g.plays[i];
  if (!SHOWN[g.id].test(p.kind)) return null;
  const pause = g.id === "hockey" && p.kind === "stoppage";
  const stop = (k: number) => /tv timeout/i.test(g.plays[k].text) || g.sport.stops(g.plays, null).some((s) => s.i === k);
  if (pause && (!stop(i) || g.plays.slice(Math.max(0, i - 4), i).some((x, k) => x.kind === "stoppage" && stop(Math.max(0, i - 4) + k)))) return null;
  let words = named(g, p.text);
  if (g.id === "basketball") words = hoop(g, p, words);
  if (g.id === "hockey")
    words = pause
      ? "TV timeout"
      : p.kind === "penalty"
        ? words.replace(/^(\S+) (.+?) against .*$/, (_, who, what) => `Penalty on ${who}, ${what.toLowerCase()}`)
        : words
            .replace(/, assists?:.*$/, "")
            .replace(/ Goal\b.*$/, " scores")
            .replace(/ (Wrist|Snap|Slap|Backhand|Tip-In|Deflected|Wrap-around|Poke|Bat)( Shot)? saved by .*$/i, ", saved");
  return { id: p.id, n: p.kind === "timeout" ? 0 : POINTS(p, g.plays[i - 1]), team: p.kind === "stoppage" || p.kind === "period-end" ? null : p.team, words: words.replace(/\.$/, "") };
}
/** What settled one, in the two or three words on the white tag. */
export function factOf(g: Night, q: Question, upto: number): string {
  const c = cameAt(g, q, upto);
  const p = g.plays[c.i ?? upto];
  const m = /^(\d+):(\d+)/.exec(p.clock ?? "");
  const left = m && g.id === "hockey" ? 1200 - Number(m[1]) * 60 - Number(m[2]) : null;
  const clock = left == null ? p.clock : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  if (g.id === "basketball") return { three: "A three", "field-goal": "A two", "free-throw": "Free throw" }[p.kind] ?? "No";
  if (g.id === "hockey") return p.kind === "goal" ? (g.people[p.people[0]]?.called ?? "Goal") : `${clock} left`;
  return { single: "A single", double: "A double", triple: "A triple", "home-run": "A home run", walk: "A walk", strikeout: "A strikeout" }[p.kind] ?? (c.answer === "no" ? "Three outs" : "Yes");
}
