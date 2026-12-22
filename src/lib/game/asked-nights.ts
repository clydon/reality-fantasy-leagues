import StateLogic from "./state-logic.js";
import * as Spec from "./game-spec/index.js";
import type { AnswerFacts, Question, Verdict } from "./game-spec/index.js";
import type { LeagueState } from "./types";

// A game of questions, night by night, for its picture (card-picture.ts "asked"): what each person got right, whom they said where it was
// a person, what it brought them and what they'd staked. Read from the grade the game's table is made from (answer-points.ts leagueAnswers;
// the explorer's projection the same), on the viewer's own copy at their mark: only a night that's settled there, so nobody's answer to a
// question still open is ever in it. Pure, for the tests: tests/asked-nights.test.js.

/** One settled night of one person's answers. */
export interface AskedNight {
  episode: number;
  /** How many they got right, of the ones that counted (a question called off isn't one). */
  right: number;
  of: number;
  /** What it brought them (a bank's: what its bets did, a bonus bet's cover in). */
  got: number;
  /** Whom they said, where the night's one question was about a person. */
  who?: string;
  /** What they had on it, in a game with stakes. */
  staked?: number;
}
export interface AskedNights {
  seats: Record<string, AskedNight[]>;
  /** The bot's own calls, in a game played against it. */
  bot?: AskedNight[];
  /** A pot: what it stood at each night, a night nobody took it carried over included, and who took it. */
  pot?: { episode: number; worth: number; carries: boolean; took: string[] }[];
  /** A season call about a person once it has locked (who wins, before any other): what it asked, and whom each of them named. */
  once?: { ask: string; named: Record<string, string[]> };
}

interface Row {
  playerId: string;
  question: string;
  episode: number;
  answer: unknown;
}
interface Grade {
  verdicts: Map<string, Verdict>;
  earned: Map<string, Map<string, number>>;
  worth: Map<string, number>;
}
const round = (n: number) => Math.round(n * 100) / 100;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** `rows`: the answers that count; `grade`: them graded on `view`. Null for a game nothing's settled in, with no season call to show. */
export function askedNights(view: LeagueState, rows: Row[], grade: Grade, facts: AnswerFacts): AskedNights | null {
  const qs = StateLogic.AnswerLogic.questions(view).filter((q) => !Spec.isCalls(q));
  const each = qs.filter((q) => q.asked === "each" || q.asked === "every");
  const people = new Set(view.castaways.map((c) => c.id));
  const seats = view.players.map((p) => p.id);
  const named = (v: unknown): string | null => {
    const a = isObj(v) && "answer" in v ? v.answer : v;
    const one = Array.isArray(a) ? (a.length === 1 ? a[0] : null) : a;
    return typeof one === "string" && people.has(one) ? one : null;
  };
  // A window is an episode's own question, settled as this copy stands; one called off counts for nobody.
  const nights = [...new Set(rows.map((r) => r.episode))].filter((n) => n >= 1 && each.some((q) => grade.verdicts.get(`${q.id}|${n}`)?.state === "known")).sort((a, b) => a - b);
  const known = (n: number) => each.flatMap((q) => { const v = grade.verdicts.get(`${q.id}|${n}`); return v?.state === "known" ? [{ q, v, list: rows.filter((r) => r.question === q.id && r.episode === n) }] : []; });
  const got = (n: number, id: string) => round([...each.map((q) => q.id), Spec.BONUS_LINE].reduce((t, q) => t + (grade.earned.get(`${q}|${n}`)?.get(id) ?? 0), 0));
  const person = each.length === 1 && each[0].answer === "person" && (each[0].pick ?? 1) === 1;

  const out: AskedNights = { seats: Object.fromEntries(seats.map((id) => [id, [] as AskedNight[]])) };
  for (const n of nights) {
    const asked = known(n);
    for (const id of seats) {
      const mine = asked.flatMap(({ q, v, list }) => list.filter((r) => r.playerId === id).map((r) => ({ q, r, right: Spec.isRight(q, v, r, list, facts) })));
      const counted = mine.filter((x) => x.right !== null);
      if (!counted.length) continue;
      const staked = counted.reduce((t, x) => t + (isObj(x.r.answer) && typeof x.r.answer.stake === "number" ? x.r.answer.stake : 0), 0);
      const who = person ? named(counted[0].r.answer) : null;
      out.seats[id].push({ episode: n, right: counted.filter((x) => x.right).length, of: counted.length, got: got(n, id), ...(who ? { who } : {}), ...(staked ? { staked } : {}) });
    }
  }

  if (each.some((q) => Spec.isBeat(q)) && facts.bot)
    out.bot = nights.flatMap((n) => {
      const calls = known(n).filter(({ q }) => Spec.isBeat(q)).flatMap(({ q, v, list }) => { const call = Spec.botCall(q, n, facts); const right = Spec.botRight(q, v, call, list, facts); return call === undefined || right === null ? [] : [{ call, right }]; });
      const who = person && calls.length ? named(calls[0].call) : null;
      return calls.length ? [{ episode: n, right: calls.filter((c) => c.right).length, of: calls.length, got: 0, ...(who ? { who } : {}) }] : [];
    });

  // A pot shared by everyone right, or one that waits for somebody to be, where it's the whole game (beside other questions it's one of them).
  const potted = each.length === 1 ? each.find((q: Question) => q.rollover || q.share) : null;
  if (potted && !Spec.bankOf(StateLogic.gameOf(view)))
    out.pot = nights.flatMap((n) => {
      const key = `${potted.id}|${n}`;
      if (grade.verdicts.get(key)?.state !== "known") return [];
      const took = [...(grade.earned.get(key) ?? [])].filter(([, v]) => v > 0).map(([id]) => id);
      return [{ episode: n, worth: round(grade.worth.get(key) ?? potted.points ?? 0), carries: !!potted.rollover && !took.length, took }];
    });

  // Season calls lock before the game's first episode, so one that has been played shows everyone's; one still open shows nobody's.
  const seasonal = qs.filter((q) => q.asked === "once" && (q.closes ?? "start") === "start" && q.answer === "person");
  const start = StateLogic.startEpisode(view);
  if (!each.length && seasonal.length && start !== null && StateLogic.SpoilerLogic.latestWithResults(view) >= start) {
    const first = seasonal.find((q) => /\bwin/i.test(q.ask)) ?? seasonal[0];
    const once: Record<string, string[]> = {};
    for (const r of rows) if (r.question === first.id && r.episode === 0 && seats.includes(r.playerId)) once[r.playerId] = (Array.isArray(r.answer) ? r.answer : [r.answer]).filter((x): x is string => typeof x === "string" && people.has(x));
    if (Object.keys(once).length) out.once = { ask: first.ask, named: once };
  }
  return nights.length || out.once ? out : null;
}
