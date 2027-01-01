import type { Pool, PoolClient } from "pg";
import Bots from "@/lib/game/bot-logic.js";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import type { AnswerRow } from "./answer-points";

// Somebody forgot: in a game that guesses for whoever does (game-spec extras.forgot, StateLogic.GuessLogic), an episode's pick or questions they've left have a guess put in once it has
// closed, inside the league's lock: on the write that closes it, or the first read after (league-read.ts). Drawn from what could be seen before the episode (bot-logic.js guesses), so
// putting it in late changes nothing. An answer's row says it's one (game_answers.guessed, 0570), a pick does in the state.

type Db = Pool | PoolClient;

const answersIn = async (db: Db, leagueId: string): Promise<AnswerRow[]> => (await import("./answer-points")).storedAnswers(leagueId, db as never);

/** The seats with somebody in them: an account of theirs, or something they've said or picked (somebody else put it in for them). An empty one is left empty. */
async function taken(db: Db, leagueId: string, state: LeagueState, rows: AnswerRow[]): Promise<Set<string>> {
  const { rows: seats } = await db.query("SELECT DISTINCT player_id FROM league_memberships WHERE league_id = $1 AND player_id IS NOT NULL", [leagueId]);
  const said = rows.filter((r) => !r.guessed).map((r) => r.playerId);
  const picked = (state.episodes ?? []).flatMap((e) => (e.picks ?? []).filter((p) => !p.guessed).map((p) => p.playerId));
  return new Set([...seats.map((r) => r.player_id as string), ...said, ...picked]);
}

async function waiting(db: Db, leagueId: string, state: LeagueState, now: number) {
  if (!StateLogic.GuessLogic.on(state)) return null;
  const rows = StateLogic.piecesOf(state).hasQuestions ? await answersIn(db, leagueId) : [];
  if (!StateLogic.GuessLogic.left(state, rows, { now }).length) return null;
  const made = Bots.guesses(state, rows, { now, seats: await taken(db, leagueId, state, rows) });
  return made.picks.length || made.answers.length ? made : null;
}

/** Whether anybody has a guess to be put in now. */
export const guessesDue = async (db: Db, leagueId: string, state: LeagueState, now = Date.now()): Promise<boolean> => !!(await waiting(db, leagueId, state, now));

/** Inside withLeagueLock: whatever's due, put in. Never over an answer somebody gave. */
export async function keepGuesses(client: PoolClient, leagueId: string, state: LeagueState, now = Date.now()): Promise<number> {
  const made = await waiting(client, leagueId, state, now);
  if (!made) return 0;
  for (const g of made.picks) {
    const ep = state.episodes.find((e) => e.id === g.epId);
    if (ep && !(ep.picks ?? []).some((p) => p.playerId === g.playerId)) ep.picks = [...(ep.picks ?? []), g.pick];
  }
  for (const a of made.answers)
    await client.query(
      `INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes, guessed) VALUES ($1, $2, $3, $4, $5::jsonb, NULL, 0, 0, true)
       ON CONFLICT (league_id, player_id, question, episode) DO NOTHING`,
      [leagueId, a.playerId, a.question, a.episode, JSON.stringify(a.answer)]
    );
  return made.picks.length + made.answers.length;
}
