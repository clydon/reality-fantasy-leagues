import * as Gallery from "./start-gallery/index.js";
import * as Spec from "./game-spec/index.js";
import type { SeeKeyItem } from "./game-spec/index.js";
import StateLogic from "./state-logic.js";
import { dice } from "../faces";
import { FEW, type LobbyGame } from "./lobby-kinds";

// How a lobby's played: what a pick may be, what it's worth, and where everybody came. Each kind is the game of the same name in Start a game, and its questions are graded by the engine's own grader
// (game-spec windowPoints), so a lobby and that game say the same of the same picks. Pure: server/lobby-board.ts brings what happened, tests/lobby-score.test.js and scripts/dev-test/lobby-play.js check.

/** What somebody picked: people by their row in the season's cast, or a choice for each question. */
export interface LobbyPicks {
  people?: string[];
  answers?: Record<string, string>;
}
/** What there is to pick from. */
export interface LobbyChoices {
  /** Everybody still in it as it starts, by their row in the season's cast. */
  people: { id: string }[];
  asks: { id: string; choices: { key: string }[] }[];
}
/** What came of it. */
export interface LobbyResults {
  /** Fantasy points in this episode alone, by person: nobody's is left out. */
  points: Record<string, number>;
  out: string[];
  /** The right choices of each question: more than one where two did it, none where nobody did. */
  right: Record<string, string[]>;
}
export interface LobbySeat {
  id: string;
  picks: LobbyPicks | null;
}
export interface LobbyPlace {
  id: string;
  points: number;
  /** 1 for the best; the same for whoever has the same. */
  place: number;
}

/** How many people a kind picks: none, it asks questions. */
export const picksOf = (kind: LobbyGame): number => (kind === "few" ? FEW : kind === "pot" ? 1 : 0);

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Picks as they're kept, from whatever was sent: whole and of things there are, or why not, in words. */
export function readPicks(kind: LobbyGame, sent: unknown, from: LobbyChoices): LobbyPicks | { problem: string } {
  const p = isObj(sent) ? sent : {};
  const many = picksOf(kind);
  if (many) {
    const ids = Array.isArray(p.people) ? p.people : [];
    const inn = new Set(from.people.map((x) => x.id));
    if (ids.length !== many || new Set(ids).size !== many) return { problem: many > 1 ? `Pick ${many}` : "Pick one" };
    if (!ids.every((x): x is string => typeof x === "string" && inn.has(x))) return { problem: "Pick somebody who’s still in it" };
    return { people: ids };
  }
  const said = isObj(p.answers) ? p.answers : {};
  const answers: Record<string, string> = {};
  for (const q of from.asks) {
    const a = said[q.id];
    if (typeof a !== "string" || !q.choices.some((c) => c.key === a)) return { problem: `Answer all ${from.asks.length}` };
    answers[q.id] = a;
  }
  return { answers };
}

const questionOf = (id: LobbyGame) => {
  const base = Gallery.BASES.find((b) => b.id === id)?.spec as { ask?: Spec.Question[] } | undefined;
  const q = base?.ask?.[0];
  if (!q) throw new Error(`${id} isn't a game of one question any more`);
  return Spec.fullQuestion(q as never);
};

/** What every seat with picks has, best first; nobody else is in it. `asks`: each question's worth, in order. */
export function placesOf(kind: LobbyGame, seats: LobbySeat[], r: LobbyResults, asks: { id: string; points: number }[] = [], episode = 1): LobbyPlace[] {
  const played = seats.filter((s): s is { id: string; picks: LobbyPicks } => !!s.picks);
  const points = new Map<string, number>();
  if (kind === "few") for (const s of played) points.set(s.id, StateLogic.roundPoints((s.picks.people ?? []).reduce((n, id) => n + (r.points[id] ?? 0), 0)));
  else {
    const q = questionOf(kind);
    const facts = { see: new Map([[episode, asks.map((a): SeeKeyItem => ({ id: a.id, right: r.right[a.id] ?? null, points: a.points }))]]) } as unknown as Spec.AnswerFacts;
    const rows = played.map((s) => ({ playerId: s.id, answer: kind === "pot" ? s.picks.people?.[0] : s.picks.answers }));
    const v = kind === "pot" ? ({ state: "known", right: r.out } as Spec.Verdict) : Spec.verdictOf(q, episode, facts, rows);
    const got = Spec.windowPoints(q, v, rows, facts, {});
    for (const s of played) points.set(s.id, got.get(s.id) ?? 0);
  }
  const rows = played.map((s) => ({ id: s.id, points: points.get(s.id) ?? 0 })).sort((a, b) => b.points - a.points);
  return rows.map((x) => ({ ...x, place: 1 + rows.filter((y) => y.points > x.points).length }));
}

/** Nobody, where a question's answer is somebody. */
export const NOBODY = "0";
/** This many people who saw it the same, and it's so for everybody. */
export const AGREE = 3;
/**
 * What the people who watched make of a question: its right choices once enough of them say the same and more than say anything else; null till then. `each`: more than one of them can be right (who gets hurt),
 * so it's everybody enough of them named. `says`: how many said each; not sure isn't among them.
 */
export function agreedOn(says: Record<string, number>, each: boolean): string[] | null {
  const by = Object.entries(says).sort((a, b) => b[1] - a[1]);
  if (!by.length || by[0][1] < AGREE || (by[1] && by[1][1] === by[0][1] && !(each && by[0][0] !== NOBODY && by[1][0] !== NOBODY))) return null;
  if (by[0][0] === NOBODY) return [];
  return each ? by.filter(([k, n]) => n >= AGREE && k !== NOBODY).map(([k]) => k) : [by[0][0]];
}

/** Fewer real people than this, and how somebody did against all of them isn't worth the saying. */
export const CROWD_LEAST = 20;
/** Everybody who's played a kind on an episode, over all its lobbies: what they picked, and how many picked just that. */
export interface CrowdPicks {
  picks: LobbyPicks;
  n: number;
}
/**
 * How many in a hundred of the others somebody did better than; null with too few to say. By what each one's picks are worth and never by a pot's share, which is a lobby's own: right's right in all of them.
 * `counted`: they're among the crowd themselves.
 */
export function betterThan(kind: LobbyGame, mine: LobbyPicks, crowd: CrowdPicks[], counted: boolean, r: LobbyResults, asks: { id: string; points: number }[] = [], episode = 1): number | null {
  const others = crowd.reduce((n, c) => n + c.n, 0) - (counted ? 1 : 0);
  if (others + 1 < CROWD_LEAST) return null;
  const points = new Map(placesOf(kind, [{ id: "mine", picks: mine }, ...crowd.map((c, i) => ({ id: `c${i}`, picks: c.picks }))], r, asks, episode).map((p) => [p.id, p.points]));
  const below = crowd.reduce((n, c, i) => n + (points.get(`c${i}`)! < points.get("mine")! ? c.n : 0), 0);
  return Math.round((100 * below) / others);
}

/** What a bot picks, by chance alone, from what anybody could: it's asked before anything's known, and knows no more than they do. `seed`: the same one, the same picks. */
export function botPicks(kind: LobbyGame, seed: string, from: LobbyChoices): LobbyPicks {
  const roll = dice(seed);
  const any = <T,>(xs: readonly T[]) => xs[Math.floor(roll() * xs.length)];
  const many = picksOf(kind);
  if (!many) return { answers: Object.fromEntries(from.asks.map((q) => [q.id, any(q.choices).key])) };
  const left = from.people.map((x) => x.id);
  return { people: Array.from({ length: Math.min(many, left.length) }, () => left.splice(Math.floor(roll() * left.length), 1)[0]) };
}
