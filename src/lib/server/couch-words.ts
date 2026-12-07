import StateLogic from "@/lib/game/state-logic.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import { wordOf, type Word } from "@/lib/game/couch-word.js";
import type { AnswerFacts, Question } from "@/lib/game/game-spec/index.js";
import type { LeagueState } from "@/lib/game/types";
import { HttpError, pool } from "./db";

// The couch's word on a season game's own question (docs/PLAN-create-a-game.md B0; db/migrations/0472_couch_words.sql; the rule is
// couch-word.js's, the user's of 2026-12-07): one of the couch says what happened, taken as said; anyone can dispute it within 24
// hours; then the latest answer two of them say stands; a dispute nobody confirms within 24 hours of it doesn't count; alone, your
// own word stands. It's this game's own: research never asks it and no other couch sees it.
//
//   couchQuestions(state)                 the game's questions the couch's word settles
//   sayWord(leagueId, state, o)           one seat's word on one of them for an episode it has seen (validated, upserted)
//   couchWordsFor(leagueId, state, view)  the grade's facts.couch: each window's word as the rule makes it, as far as `view` has seen
//
// The route (POST /api/seasons/[id]/couch-words?league=) reads the game as answers.ts does (one of yours, your seat, your mark), and
// its Say move on the game page is Start a game's own question's, B2 (BACKLOG 428).

type Facts = NonNullable<AnswerFacts["couch"]>;

/** The game's questions the couch's word settles. */
export function couchQuestions(state: LeagueState): Question[] {
  return StateLogic.AnswerLogic.questions(state).filter((q: Question) => q.settle && (q.settle as { by?: string }).by === "couch");
}

/** The last episode with results the state shows (its viewer's mark). */
const seenThrough = (state: LeagueState): number => StateLogic.SpoilerLogic.latestWithResults(state) ?? 0;

/** An answer the couch can give a question, in its stored form, or why not: 'yes'/'no', one of its options, someone on the cast, a
 *  number (an over/under's count, a number's). */
export function wordProblem(q: Question, answer: unknown, castIds: Set<string>): string | null {
  if (q.answer === "yesNo") return answer === "yes" || answer === "no" ? null : "Yes or no";
  if (q.answer === "choice") return typeof answer === "string" && (q.options ?? []).includes(answer) ? null : "One of its answers";
  if (q.answer === "person" || q.answer === "group") return typeof answer === "string" && castIds.has(answer) ? null : "Someone on the cast";
  if (q.answer === "number" || q.answer === "overUnder") return typeof answer === "number" && Number.isFinite(answer) && answer >= 0 && answer <= 100_000 ? null : "A number, 0 or more";
  return "The couch doesn't settle this kind of question";
}

/**
 * One seat's word on a couch-settled question for an episode (0: a question asked once), its latest replacing any before it. Only an
 * episode the seat has seen (`mark`: their mark, null for everything), in the game's span; 404 for a question the couch doesn't settle.
 */
export async function sayWord(leagueId: string, state: LeagueState, o: { playerId: string; mark: number | null; question: unknown; episode: unknown; answer: unknown }, now = new Date()): Promise<{ word: Word }> {
  const q = couchQuestions(state).find((x) => x.id === o.question);
  if (!q) throw new HttpError(404, "That question isn't one the couch settles");
  const episode = q.asked === "once" ? 0 : Number(o.episode);
  if (!Number.isInteger(episode) || episode < 0) throw new HttpError(400, "Which episode?");
  if (episode > 0) {
    const span = StateLogic.gameOf(state)?.span as { from?: unknown; to?: unknown } | undefined;
    const from = Spec.spanStart(span as never) ?? 1;
    const to = typeof span?.to === "number" ? span.to : Infinity;
    if (episode < from || episode > to) throw new HttpError(400, "That episode isn't one of this game's");
    if (o.mark !== null && episode > o.mark) throw new HttpError(403, "Say what happened once you've seen it");
    if (!state.episodes.some((e) => e.number === episode && StateLogic.episodeHasResults(e))) throw new HttpError(409, "Its results aren't in yet");
  }
  const cast = new Set((state.castaways ?? []).map((c) => c.id));
  const why = wordProblem(q, o.answer, cast);
  if (why) throw new HttpError(400, why);
  await pool.query(
    `INSERT INTO couch_words (league_id, question, episode, said_by, answer, said_at) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (league_id, question, episode, said_by) DO UPDATE SET answer = EXCLUDED.answer, said_at = EXCLUDED.said_at`,
    [leagueId, q.id, episode, o.playerId, JSON.stringify(o.answer), now.toISOString()]
  );
  const { rows } = await pool.query<{ said_by: string; answer: unknown; said_at: string }>("SELECT said_by, answer, said_at FROM couch_words WHERE league_id = $1 AND question = $2 AND episode = $3", [leagueId, q.id, episode]);
  return { word: wordOf(rows.map((r) => ({ by: r.said_by, answer: r.answer, at: Date.parse(r.said_at) })), { alone: (state.players ?? []).length <= 1, now: now.getTime() }) };
}

/**
 * The grade's facts.couch for a game (answers.js couchVerdict): each window someone has said, its word as couch-word.js makes it:
 * { answer } taken as said or final, { void } a dispute nobody confirmed in time; a dispute still open is left out (it waits). Only
 * episodes `view` (a viewer's copy) has seen; undefined for a game the couch's word settles nothing in.
 */
export async function couchWordsFor(leagueId: string, state: LeagueState, view: LeagueState, now = new Date()): Promise<Facts | undefined> {
  const qs = new Map(couchQuestions(state).map((q) => [q.id, q]));
  if (!qs.size) return undefined;
  const { rows } = await pool.query<{ question: string; episode: number; said_by: string; answer: unknown; said_at: string }>("SELECT question, episode, said_by, answer, said_at FROM couch_words WHERE league_id = $1", [leagueId]);
  const seen = seenThrough(view);
  const alone = (state.players ?? []).length <= 1;
  const said = new Map<string, { by: string; answer: unknown; at: number }[]>();
  for (const r of rows) {
    if (!qs.has(r.question) || (r.episode > 0 && r.episode > seen)) continue;
    const key = `${r.question}|${r.episode}`;
    if (!said.has(key)) said.set(key, []);
    said.get(key)!.push({ by: r.said_by, answer: r.answer, at: Date.parse(r.said_at) });
  }
  const out: Facts = new Map();
  for (const [key, says] of said) {
    const w = wordOf(says, { alone, now: now.getTime() });
    if (w.state === "said" || w.state === "final") out.set(key, { answer: w.answer });
    else if (w.state === "void") out.set(key, { void: "The couch didn't settle it" });
  }
  return out;
}
