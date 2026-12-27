import StateLogic from "@/lib/game/state-logic.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import type { SeeKeyItem } from "@/lib/game/game-spec/index.js";
import type { LeagueState } from "@/lib/game/types";
import { pool } from "./db";

// "Will we see it?" (docs/PLAN-story-games.md): each episode's yes or no's as one game has them, for its grade (facts.see) and its sheet. Kept apart from story.ts, which writes and settles
// them, so what only reads a game doesn't bring that in.

/** Whether a game asks an episode's yes or no's. */
export const asksStory = (state: LeagueState): boolean => StateLogic.AnswerLogic.questions(state).some(Spec.isSee);
/** Whether it takes the ones out of the book the show's from (it says so wherever it's shown). */
export const takesBook = (state: LeagueState): boolean => StateLogic.AnswerLogic.questions(state).some((q) => Spec.isSee(q) && q.book === true);

/**
 * The game's yes or no's, by episode, in the order they're asked: undefined for a game that asks none, or on no season. An answer only for an episode the reader's seen (`mark`; null:
 * everything as it comes): this game's own word on it first ("Ask the couch"), else the one everybody shares; none, it's still open (or nobody's: `none`).
 */
export async function storyKeyFor(state: LeagueState, leagueId: string, mark: number | null): Promise<Map<number, SeeKeyItem[]> | undefined> {
  if (!asksStory(state)) return undefined;
  const s = state.settings ?? {};
  if (!s.showId || s.wikiSeason == null) return undefined;
  const { rows } = await pool.query<{ id: string; n: number; own: boolean; question: string; who: string | null; book: boolean; answer: "yes" | "no" | null; why: string | null; about: { who?: string | string[] } | null; settled_by: "results" | "record" | "gpt" | "people" | "hand" | null; grew_from: string | null; grew_in: number | null; word: "yes" | "no" | "none" | null; how: "couch" | "everyone" | "gpt" | null; said_why: string | null }>(
    `SELECT q.id, q.episode_number AS n, q.league_id IS NOT NULL AS own, q.question, q.who, q.book, q.answer, q.why, q.settled_by, q.grew_from, q.grew_in, q.about, a.answer AS word, a.how, a.why AS said_why
       FROM story_questions q JOIN show_seasons ss ON ss.id = q.season_id JOIN shows sh ON sh.id = ss.show_id
       LEFT JOIN story_asks a ON a.question_id = q.id AND a.league_id = $3
      WHERE sh.slug = $1 AND ss.season_number::text = $2::text AND q.dropped_at IS NULL AND (q.league_id IS NULL OR q.league_id = $3) AND q.book = $4
      ORDER BY q.episode_number, q.position, q.created_at, q.id`,
    [s.showId, String(s.wikiSeason), leagueId, takesBook(state)]
  );
  // An episode this game has questions of its own for: those, in place of everybody's.
  const own = new Set(rows.filter((r) => r.own).map((r) => r.n));
  const out = new Map<number, SeeKeyItem[]>();
  for (const r of rows) {
    if (own.has(r.n) !== r.own) continue;
    const seen = mark === null || r.n <= mark;
    const word = seen ? r.word : null;
    const answer = !seen ? null : word ? (word === "none" ? null : word) : r.answer;
    const item: SeeKeyItem = {
      id: r.id, answer, question: r.question, who: r.who, book: r.book, from: r.grew_from && r.grew_in ? { episode: r.grew_in, words: r.grew_from } : null, or: Array.isArray(r.about?.who) ? (r.about.who[1] ?? null) : null,
      // (A game that said otherwise has only its own why.)
      why: !answer ? null : word ? (r.said_why ?? (answer === r.answer ? r.why : null)) : r.why,
      by: !answer ? null : word ? (r.how === "everyone" ? "people" : r.how) : r.settled_by,
      ...(word === "none" ? { none: true as const } : {}),
    };
    out.set(r.n, [...(out.get(r.n) ?? []), item]);
  }
  return out;
}
