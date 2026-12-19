import { personName } from "../person-name";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { ASK_ID, askIdOf, askSpec, gameAsks, moreThan, type GameAsk } from "@/lib/sports/game-asks";
import { pluralOf } from "@/lib/sports/make-game";
import type { SessionUser } from "../auth-helpers";
import { HttpError, pool } from "../db";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { requireCouch } from "../couches";
import { joinGame } from "../couch-joins";
import { answerQuestions } from "../answers";
import { deleteLeague } from "../end-game";
import { finalsOf, stepOut } from "./calls";
import { startSport } from "./start";
import type { SportsProvider } from "./types";

// Questions on one game for the couch (docs/design-round/matchup-r2-spec.md; the pure offers: src/lib/sports/game-asks.ts): the total,
// a part's winner, the most of a stat, each one quiet couch game on that game, run as the Call it runs (calls.ts pickCall). The first
// answer starts it (no push, no feed row: the couch is shielded from sports), each later one joins it, answers are public as they're
// made (its question's `shown: 'picked'`), and a take-back undoes the tap whole: you're out of it, and a game nobody's answering is gone.
//
//   POST /api/sports/ask?couch=   { league, event, team, id, answer | null, line? }   your answer (null takes it back); `team` is the
//        home team (its season holds the game, as a call's does); `line`, the total's line as the screen showed it (a half point),
//        used only to start the game; once it's started, its own line stands

const LEAGUE = /^[a-z0-9-]+\/[a-z0-9.-]+$/;
const ID = /^[\w.-]{1,40}$/;
const ANSWER = /^[\w.:-]{1,60}$/;

type Opts = { providers?: SportsProvider[]; now?: Date };

/** One of the couch's questions on a game, with every answer (public as made), first answers first. */
export interface CouchAsk {
  id: string;
  event: string;
  leagueId: string;
  seasonId: string;
  episode: number;
  at: string | null;
  begun: boolean;
  /** Its words as the game asks them ("More than 44 points in all?"), and the total's line. */
  ask: string;
  line: number | null;
  answers: { userId: string; name: string; answer: string }[];
}

/** The couch's questions on one game (or every game in a league, `event` null), one a question: the first made. */
export async function couchAsks(couchId: string, league: string, event: string | null, now: Date): Promise<CouchAsk[]> {
  const { rows } = await pool.query(
    `SELECT l.id AS league_id, l.state, ss.id AS season_id, e.event_id, e.episode, e.starts_at
       FROM leagues l ${LEAGUE_SEASON_JOIN}
       JOIN season_events e ON e.season_id = ss.id
      WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.settings->>'archivedAt' IS NULL AND e.league = $2
        AND ($3::text IS NULL OR e.event_id = $3)
        AND e.starts_at > $4::timestamptz - interval '240 days' AND e.starts_at < $4::timestamptz + interval '15 days'
      ORDER BY l.created_at`,
    [couchId, league, event, now.toISOString()]
  );
  const games = new Map<string, CouchAsk>();
  for (const r of rows) {
    const state = r.state as LeagueState;
    const spec = StateLogic.gameOf(state) as { ask?: { id: string; ask: string; line?: number }[] };
    const id = askIdOf(spec);
    if (!id || StateLogic.startEpisode(state) !== r.episode) continue;
    const key = `${id}:${r.event_id}`;
    if (games.has(key)) continue;
    const at = r.starts_at ? new Date(r.starts_at).toISOString() : null;
    const q = spec.ask![0];
    games.set(key, { id, event: r.event_id, leagueId: r.league_id, seasonId: r.season_id, episode: r.episode, at, begun: !!at && Date.parse(at) <= now.getTime(), ask: q.ask, line: typeof q.line === "number" ? q.line : null, answers: [] });
  }
  if (!games.size) return [];
  const list = [...games.values()];
  const { rows: answers } = await pool.query(
    `SELECT a.league_id, a.question, a.answer, m.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who
       FROM game_answers a
       JOIN unnest($1::uuid[], $2::int[], $3::text[]) AS w(league_id, episode, question) ON a.league_id = w.league_id AND a.episode = w.episode AND a.question = w.question
       JOIN league_memberships m ON m.league_id = a.league_id AND m.player_id = a.player_id
       JOIN "user" u ON u.id = m.user_id
      ORDER BY a.created_at`,
    [list.map((g) => g.leagueId), list.map((g) => g.episode), list.map((g) => g.id)]
  );
  const byLeague = new Map(list.map((g) => [g.leagueId, g]));
  for (const a of answers) {
    const g = byLeague.get(a.league_id);
    const v = typeof a.answer === "string" ? a.answer : Array.isArray(a.answer) && typeof a.answer[0] === "string" ? a.answer[0] : null;
    if (g && v && !g.answers.some((p) => p.userId === a.user_id)) g.answers.push({ userId: a.user_id, name: a.who, answer: v });
  }
  return list;
}

/** The offer for a question id on a game, as the server builds it: from the game's line (or the line the screen showed) and teams. */
async function offerFor(league: string, event: string, id: string, pair: [string, string], line: unknown): Promise<GameAsk | null> {
  const { rows } = await pool.query("SELECT odds FROM sports_events WHERE league = $1 AND event_id = $2 AND odds IS NOT NULL ORDER BY updated_at DESC LIMIT 1", [league, event]);
  const shown = typeof line === "number" && Number.isFinite(line) && line > 0 && Math.abs(line * 2 - Math.round(line * 2)) < 1e-9 && !Number.isInteger(line) ? line : null;
  const total = shown !== null ? moreThan(shown) : ((rows[0]?.odds as { overUnder?: number } | undefined)?.overUnder ?? null);
  const stat = id.startsWith("most.") ? id.slice(5) : null;
  const offers = gameAsks(league, {
    sides: [
      { id: pair[0], name: pair[0] },
      { id: pair[1], name: pair[1] },
    ],
    total,
    // Who may be named is the engine's to check (a person from the game's people); the stat's words are the sport's.
    most: stat ? { stat, words: pluralOf(league, stat), people: [{ id: "a", name: "a" }, { id: "b", name: "b" }] } : null,
  });
  return offers.find((o) => o.id === id) ?? null;
}

/** Your answer to one of the couch's questions on a game (null takes it back), starting the game on the first answer. */
export async function answerAsk(user: SessionUser, couchId: string, body: Record<string, unknown>, opts: Opts = {}): Promise<CouchAsk | null> {
  const league = typeof body.league === "string" ? body.league.toLowerCase() : "";
  const event = typeof body.event === "string" ? body.event : "";
  const team = typeof body.team === "string" ? body.team : "";
  const id = typeof body.id === "string" ? body.id : "";
  if (!LEAGUE.test(league) || !ID.test(event) || !ID.test(team) || !ASK_ID.test(id)) throw new HttpError(400, "Say which game and question: { league, event, team, id }");
  const answer = body.answer === null ? null : typeof body.answer === "string" && ANSWER.test(body.answer) ? body.answer : undefined;
  if (answer === undefined) throw new HttpError(400, "answer: one of the question's answers, or null to take it back");
  await requireCouch(user, couchId);
  const now = opts.now ?? new Date();

  const finals = await finalsOf(league, [team], opts.providers);
  const pair = finals.get(event)?.teams;
  if (!pair) throw new HttpError(404, "That game isn't on their schedule");

  const lock = `ask:${couchId}:${event}:${id}`;
  const client = await pool.connect();
  let game: CouchAsk | null = null;
  try {
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [lock]);
    game = (await couchAsks(couchId, league, event, now)).find((g) => g.id === id) ?? null;
    if (!game && answer === null) return null;
    if (!game) {
      const offer = await offerFor(league, event, id, pair, body.line);
      const spec = offer ? askSpec(league, offer) : null;
      if (!offer || !spec) throw new HttpError(400, "That question isn't one on this game");
      if (offer.shape === "side" && !pair.includes(answer!)) throw new HttpError(400, "Pick one of the game's two teams");
      if (offer.shape === "yesNo" && answer !== "over" && answer !== "under") throw new HttpError(400, "Yes (over) or No (under)");
      const started = await startSport(user, couchId, { league, team, games: [event], game: "ask", name: offer.name, tell: false, only: true }, { ...opts, ask: { spec, name: offer.name } });
      const { rows } = await pool.query("SELECT episode, starts_at FROM season_events WHERE season_id = $1 AND event_id = $2 LIMIT 1", [started.seasonId, event]);
      const at = rows[0]?.starts_at ? new Date(rows[0].starts_at).toISOString() : null;
      game = { id, event, leagueId: started.leagueId, seasonId: started.seasonId, episode: rows[0]?.episode ?? 1, at, begun: false, ask: offer.ask, line: offer.line, answers: [] };
    }
    if (game.begun) throw new HttpError(409, "It's started: picks closed at the start");
    const { rows: member } = await pool.query("SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2", [game.leagueId, user.id]);
    // Nothing of yours to take back in a game you're not in.
    if (!member.length && answer === null) return game;
    if (!member.length) await joinGame(user, couchId, game.leagueId, {});
  } finally {
    await client.query("SELECT pg_advisory_unlock(hashtext($1))", [lock]).catch(() => undefined);
    client.release();
  }
  await answerQuestions(user, game.seasonId, game.leagueId, { episode: game.episode, answers: { [id]: answer } }, now);
  let after = (await couchAsks(couchId, league, event, now)).find((g) => g.id === id) ?? null;
  // A take-back undoes the tap whole (as a call's does): you're out of the game, and a game nobody's answering is gone (restorable,
  // as any deleted game is). Nobody's told: it was quiet to start with.
  if (answer === null && after && !after.answers.some((p) => p.userId === user.id)) {
    if (!after.answers.length) {
      await deleteLeague(user, { leagueId: game.leagueId, gameName: after.ask, couchId, seasonId: game.seasonId, text: `${personName(user)} took back the only answer, so the game went` });
      return null;
    }
    await stepOut(user, game.leagueId, after.answers[0].userId, `${personName(user)} took back their answer`);
    after = (await couchAsks(couchId, league, event, now)).find((g) => g.id === id) ?? null;
  }
  return after;
}
