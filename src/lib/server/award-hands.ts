import type { Pool, PoolClient } from "pg";
import Spec from "@/lib/game/game-spec/index.js";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import type { AnswerRow } from "./answer-points";

// A game played with an award show's films, dealt out of a hat (awards/hat.js): who has which. Somebody's films are their one answer to the game's question, { films, from? }, so they go with their seat
// and come back with the game's answers, and the points are a ballot's (awards/ballot.js withLeft). They're dealt when somebody presses Deal (ballot.ts dealHands), or as the show starts where nobody has;
// and whoever comes into the game after that is given theirs by the write that seats them. Inside the league's lock, so nobody's dealt to twice.

type Db = Pool | PoolClient;
const EPISODE = 1;

/** The question, in a game whose films are dealt. */
const dealtBy = (state: LeagueState) => StateLogic.AnswerLogic.questions(state).find((q) => Spec.isSee(q) && q.films === "hat");
/** Everybody with a seat in it. */
const seatsIn = (state: LeagueState): string[] => state.players.filter((p) => !p.disabled && p.active !== false).map((p) => p.id);
/** Who has films already, by seat. */
export const filmsHeld = (rows: AnswerRow[]): Record<string, string[]> =>
  Object.fromEntries(rows.flatMap((r) => ((f) => (r.episode === EPISODE && Array.isArray(f) && f.length ? [[r.playerId, f as string[]]] : []))((r.answer as { films?: unknown } | null)?.films)));

interface Waiting {
  question: string;
  seasonId: string;
  people: string[];
  held: Record<string, string[]>;
  /** What's been read out before this isn't theirs: they came once it had started. */
  from: number | null;
}
async function waiting(db: Db, leagueId: string, state: LeagueState, now: number, pressed: boolean): Promise<Waiting | null> {
  const q = dealtBy(state);
  const s = state.settings ?? {};
  if (!q || !s.showId || s.wikiSeason == null) return null;
  const rows = await (await import("./answer-points")).storedAnswers(leagueId, db as never);
  const held = filmsHeld(rows.filter((r) => r.question === q.id));
  const people = seatsIn(state);
  const dealt = Object.keys(held).length > 0;
  if (dealt ? people.every((p) => held[p]) : people.length < 2) return null;
  const { rows: at } = await db.query<{ id: string; starts: Date | null; made: Date }>(
    `SELECT ss.id, (SELECT min(e.air_at) FROM season_episodes e WHERE e.season_id = ss.id) AS starts, l.created_at AS made
       FROM leagues l, show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE l.id = $3 AND sh.slug = $1 AND ss.season_number::text = $2::text`,
    [s.showId, String(s.wikiSeason), leagueId]
  );
  if (!at[0]) return null;
  // (At your own pace nothing starts for everybody at once: it's dealt when it's pressed, and an award counts whenever it was given.)
  const live = !StateLogic.GhostLogic.ownPace(state) && !!at[0].starts;
  const begun = live && at[0].starts!.getTime() <= now;
  if (!dealt && !pressed && !begun) return null;
  const since = dealt ? now : at[0].made.getTime();
  return { question: q.id, seasonId: at[0].id, people, held, from: begun && since > at[0].starts!.getTime() ? since : null };
}

/** Whether anybody's to be given films now. */
export const handsDue = async (db: Db, leagueId: string, state: LeagueState, now = Date.now()): Promise<boolean> => !!(await waiting(db, leagueId, state, now, false));

/** Inside withLeagueLock: films for whoever's to have them and hasn't. `by`: who pressed Deal. How many were given theirs. */
export async function keepHands(client: PoolClient, leagueId: string, state: LeagueState, o: { now?: number; by?: string } = {}): Promise<number> {
  const w = await waiting(client, leagueId, state, o.now ?? Date.now(), o.by !== undefined);
  if (!w) return 0;
  const [{ askableAwards }, { awardWords }, { worksOf }, { handsFor }] = await Promise.all([import("./awards"), import("./award-asks"), import("@/lib/game/awards/works.js"), import("@/lib/game/awards/hat.js")]);
  const [awards, words] = [await askableAwards(w.seasonId, client), await awardWords(w.seasonId, client)];
  const works = worksOf(awards, new Map([...words.awards].map(([k, x]) => [k, x.known])));
  if (!works.length) return 0;
  const hands = handsFor(works, w.people, w.held, leagueId);
  for (const [p, films] of Object.entries(hands))
    await client.query(
      `INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes) VALUES ($1, $2, $3, $4, $5::jsonb, $6, 0, 0)
       ON CONFLICT (league_id, player_id, question, episode) DO UPDATE SET answer = EXCLUDED.answer, answered_by = EXCLUDED.answered_by, updated_at = now() WHERE NOT (game_answers.answer ? 'films')`,
      [leagueId, p, w.question, EPISODE, JSON.stringify({ films, ...(w.from === null ? {} : { from: w.from }) }), o.by ?? null]
    );
  return Object.keys(hands).length;
}
