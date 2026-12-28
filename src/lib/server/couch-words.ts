import StateLogic from "@/lib/game/state-logic.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import { wordOf, type Word } from "@/lib/game/couch-word.js";
import type { AnswerFacts, Question } from "@/lib/game/game-spec/index.js";
import type { LeagueState } from "@/lib/game/types";
import { HttpError, pool } from "./db";

// The couch's word on a season game's own question (docs/PLAN-create-a-game.md B0; db/migrations/0472_couch_words.sql). The rule is
// couch-word.js's, the same the couch's own moments settle by (couch-answers.ts; the user, 2026-12-07: one rule everywhere): whoever
// runs the game settles it alone; otherwise the answer two or more of you give stands; one answer waits for a second. It's the
// game's own: research never asks it and no other couch sees it.
//
//   couchQuestions(state)                 the game's questions the couch's word settles
//   sayWord(leagueId, state, o)           one account's word on one of them for an episode it has seen (validated, upserted)
//   couchWordsFor(leagueId, state, view)  the grade's facts.couch: each window the rule settles, as far as `view` has seen
//
// The route (POST /api/seasons/[id]/couch-words?league=) reads the game as answers.ts does (one of yours, your seat, your mark), and
// its Say move on the game page is Start a game's own question's, B2 (BACKLOG 430).

type Facts = NonNullable<AnswerFacts["couch"]>;

/** The game's questions the couch's word settles. */
export function couchQuestions(state: LeagueState): Question[] {
  return StateLogic.AnswerLogic.questions(state).filter((q: Question) => q.settle && (q.settle as { by?: string }).by === "couch");
}

/** An answer the couch can give a question, in its stored form, or why not: 'yes'/'no', one of its options, someone on the cast, a
 *  number (an over/under's count, a number's). */
export function wordProblem(q: Question, answer: unknown, castIds: Set<string>): string | null {
  if (q.answer === "yesNo") return answer === "yes" || answer === "no" ? null : "Yes or no";
  if (q.answer === "choice") return typeof answer === "string" && (q.options ?? []).includes(answer) ? null : "One of its answers";
  if (q.answer === "person" || q.answer === "group") return typeof answer === "string" && castIds.has(answer) ? null : "Someone on the cast";
  if (q.answer === "number" || q.answer === "overUnder") return typeof answer === "number" && Number.isFinite(answer) && answer >= 0 && answer <= 100_000 ? null : "A number, 0 or more";
  return "The couch doesn't settle this kind of question";
}

/** The accounts that run a game (its Commissioners): each settles its couch's word alone, as with the couch's own moments. And whoever ran it as their account was deleted, whose word goes on
 *  settling what it did (gone.ts). */
async function runnersOf(leagueId: string): Promise<string[]> {
  const { rows } = await pool.query<{ user_id: string }>("SELECT user_id FROM league_memberships WHERE league_id = $1 AND role IN ('commissioner', 'admin') UNION SELECT said_by FROM couch_words WHERE league_id = $1 AND ran", [leagueId]);
  return rows.map((r) => r.user_id);
}

/**
 * One account's word on a couch-settled question for an episode (0: a question asked once), its newest replacing any before it. Only an
 * episode they've seen (`mark`: their mark, null for everything) with results, in the game's span; 404 for a question the couch doesn't
 * settle. -> the word as the rule makes it now.
 */
export async function sayWord(leagueId: string, state: LeagueState, o: { userId: string; mark: number | null; question: unknown; episode: unknown; answer: unknown }, now = new Date()): Promise<{ word: Word }> {
  const q = couchQuestions(state).find((x) => x.id === o.question);
  if (!q) throw new HttpError(404, "That question isn't one the couch settles");
  const episode = q.asked === "once" ? 0 : Number(o.episode);
  if (!Number.isInteger(episode) || episode < 0) throw new HttpError(400, "Which episode?");
  if (episode > 0) {
    const span = StateLogic.gameOf(state)?.span as { from?: unknown; to?: unknown } | undefined;
    const from = Spec.spanStart(span as never) ?? 1;
    const to = typeof span?.to === "number" ? span.to : Infinity;
    if (episode < from || episode > to || !StateLogic.AnswerLogic.askedBy(q, episode)) throw new HttpError(400, "That episode isn't one of this game's");
    if (o.mark !== null && episode > o.mark) throw new HttpError(403, "Say what happened once you've seen it");
    if (!state.episodes.some((e) => e.number === episode && StateLogic.episodeHasResults(e))) throw new HttpError(409, "Its results aren't in yet");
  }
  const cast = new Set((state.castaways ?? []).map((c) => c.id));
  const why = wordProblem(q, o.answer, cast);
  if (why) throw new HttpError(400, why);
  await pool.query(
    `INSERT INTO couch_words (league_id, question, episode, said_by, answer, said_at) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (league_id, question, episode, said_by) DO UPDATE SET answer = EXCLUDED.answer, said_at = EXCLUDED.said_at`,
    [leagueId, q.id, episode, o.userId, JSON.stringify(o.answer), now.toISOString()]
  );
  const [{ rows }, runners] = await Promise.all([
    pool.query<{ said_by: string; answer: unknown; said_at: string }>("SELECT said_by, answer, said_at FROM couch_words WHERE league_id = $1 AND question = $2 AND episode = $3", [leagueId, q.id, episode]),
    runnersOf(leagueId),
  ]);
  return { word: wordOf(rows.map((r) => ({ by: r.said_by, answer: r.answer, at: Date.parse(r.said_at) })), { runners }) };
}

/**
 * The grade's facts.couch for a game (answers.js couchVerdict): each window the rule has settled, { answer }; one still waiting is
 * left out (it waits). Only episodes `view` (a viewer's copy) has seen; undefined for a game the couch's word settles nothing in.
 */
export async function couchWordsFor(leagueId: string, state: LeagueState, view: LeagueState): Promise<Facts | undefined> {
  const qs = new Set(couchQuestions(state).map((q) => q.id));
  if (!qs.size) return undefined;
  const [{ rows }, runners] = await Promise.all([
    pool.query<{ question: string; episode: number; said_by: string; answer: unknown; said_at: string }>("SELECT question, episode, said_by, answer, said_at FROM couch_words WHERE league_id = $1", [leagueId]),
    runnersOf(leagueId),
  ]);
  const seen = StateLogic.SpoilerLogic.latestWithResults(view) ?? 0;
  const said = new Map<string, { by: string; answer: unknown; at: number }[]>();
  for (const r of rows) {
    if (!qs.has(r.question) || (r.episode > 0 && r.episode > seen)) continue;
    const key = `${r.question}|${r.episode}`;
    if (!said.has(key)) said.set(key, []);
    said.get(key)!.push({ by: r.said_by, answer: r.answer, at: Date.parse(r.said_at) });
  }
  const out: Facts = new Map();
  for (const [key, says] of said) {
    const w = wordOf(says, { runners });
    if (w.state === "final") out.set(key, { answer: w.answer });
  }
  return out;
}
