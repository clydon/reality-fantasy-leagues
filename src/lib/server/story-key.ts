import StateLogic from "@/lib/game/state-logic.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import type { SeeKeyItem } from "@/lib/game/game-spec/index.js";
import type { LeagueState } from "@/lib/game/types";
import { calledOf } from "@/lib/game/cast-name.js";
import { colourInName } from "@/lib/game/group-colour.js";
import { publicMediaSrc } from "@/lib/game/selectors";
import { unpacked, type Asked, type Option } from "@/lib/game/story-shapes";
import { pool } from "./db";
import { awardKeyFor } from "./award-night";

// "What happens next?" (docs/PLAN-story-games.md): each episode's questions as one game has them, for its grade (facts.see) and its sheet. Kept apart from story.ts, which writes and settles
// them, so what only reads a game doesn't bring that in.

/** One of a question's choices as it's shown: one person's by what they go by now, with their photo. */
export interface ChoiceView {
  key: string;
  label: string;
  photo: string | null;
  /** It's one person; and their whole name in the cast, for their card. */
  person: boolean;
  name?: string;
  /** A team's own colour, where the show's has one. */
  colour?: string | null;
}
const YES_NO: ChoiceView[] = [{ key: "yes", label: "Yes", photo: null, person: false }, { key: "no", label: "No", photo: null, person: false }];
/** A question's choices, by key. (None of its own: yes and no.) */
export const keysOf = (q: { options?: { key: string }[] | null }): string[] => (q.options ?? YES_NO).map((o) => o.key);
/** And as they're shown. `cast`: the season's people as they are now, by their row where that's known: one renamed since is still them, and one who's gone from it keeps the name they had. People come by name, however they were written down (lib/game/cast-order.js says why); anything else in the order it was. */
export function choicesOf(q: { options?: Option[] | null }, cast: { id?: string | null; name: string; goesBy?: string | null; photo?: string | null }[], teams: { name: string; color?: string | null }[] = []): ChoiceView[] {
  if (!q.options) return YES_NO;
  const all = q.options.map((o) => {
    const c = o.cast ? (cast.find((x) => x.id === o.cast) ?? cast.find((x) => x.name === o.who?.[0])) : undefined;
    return { key: o.key, label: c ? calledOf(c) : o.label, photo: publicMediaSrc(c?.photo ?? null) || null, person: !!o.cast, ...(o.cast ? { name: c?.name ?? o.who?.[0] ?? o.label } : {}), ...(o.team ? { colour: teams.find((t) => t.name === o.team)?.color ?? colourInName(o.team) } : {}) };
  });
  return all.every((o) => o.person) ? all.sort((x, y) => x.label.toLowerCase().localeCompare(y.label.toLowerCase(), "en")) : all;
}

/** Whether a game asks an episode's questions. */
export const asksStory = (state: LeagueState): boolean => StateLogic.AnswerLogic.questions(state).some(Spec.isSee);
/** Whether it takes the ones out of the book the show's from (it says so wherever it's shown). */
export const takesBook = (state: LeagueState): boolean => StateLogic.AnswerLogic.questions(state).some((q) => Spec.isSee(q) && q.book === true);

/** Whether its questions are a ceremony's awards (docs/PLAN-award-shows.md, section 6). */
export const asksAwards = (state: LeagueState): boolean => StateLogic.AnswerLogic.questions(state).some((q) => Spec.isSee(q) && q.awards === true);

/**
 * The game's questions, by episode, in the order they're asked: undefined for a game that asks none, or on no season. An answer only for an episode the reader's seen (`mark`; null:
 * everything as it comes): this game's own word on it first ("Ask the couch"), else the one everybody shares; none, it's still open (or nobody's: `none`).
 */
export async function storyKeyFor(state: LeagueState, leagueId: string, mark: number | null, /** Whose eyes: an award can be told before the night's been seen. */ playerId: string | null = null): Promise<Map<number, SeeKeyItem[]> | undefined> {
  if (!asksStory(state)) return undefined;
  if (asksAwards(state)) return awardKeyFor(state, leagueId, mark, playerId);
  const s = state.settings ?? {};
  if (!s.showId || s.wikiSeason == null) return undefined;
  const { rows } = await pool.query<Pick<Asked, "options"> & { id: string; n: number; own: boolean; question: string; who: string | null; book: boolean; shape: Asked["shape"] | null; points: number | null; answer: string | null; why: string | null; settled_by: "results" | "gpt" | "people" | "hand" | null; word: string | null; how: "couch" | "everyone" | "gpt" | null; said_why: string | null }>(
    `SELECT q.id, q.episode_number AS n, q.league_id IS NOT NULL AS own, q.question, q.who, q.book, q.shape, q.options, q.points, q.answer, q.why, q.settled_by, a.answer AS word, a.how, a.why AS said_why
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
      id: r.id, right: unpacked(answer), question: r.question, who: r.who, book: r.book, shape: r.shape, options: r.options, points: r.points ?? 1,
      // (A game that said otherwise has only its own why.)
      why: !answer ? null : word ? (r.said_why ?? (answer === r.answer ? r.why : null)) : r.why,
      by: !answer ? null : word ? (r.how === "everyone" ? "people" : r.how) : r.settled_by,
      ...(word === "none" ? { none: true as const } : {}),
    };
    out.set(r.n, [...(out.get(r.n) ?? []), item]);
  }
  return out;
}
