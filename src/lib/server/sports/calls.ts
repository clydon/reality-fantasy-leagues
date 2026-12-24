import { personName } from "../person-name";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { pickedKindOfGame, type CallGame } from "@/lib/sports/fan-call";
import { scheduleOf } from "@/lib/sports/teams";
import { startWord } from "@/lib/sports/make-game";
import type { SessionUser } from "../auth-helpers";
import { HttpError, pool } from "../db";
import { eventsOn } from "../start-game";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { statesAt } from "../league-states";
import { requireCouch } from "../couches";
import { joinGame } from "../couch-joins";
import { answerOnly } from "../answers";
import { inRequest } from "../request-once";
import { takeOut } from "../backstage-members";
import { deleteLeague } from "../end-game";
import { partBegunBy } from "../air-times";
import { setLeagueRole } from "../roles";
import { seasonGames } from "./find";
import { sportsProviders } from "./index";
import { startSport } from "./start";
import { couchTeams } from "./team-follows";
import type { SportsProvider } from "./types";

// A fan's call on the couch (docs/PLAN-sports-couch.md C2; docs/design-round/lone-fan-spec.md): one game a game of a couch team's
// that isn't a rivalry, Pick'em on that one game with its picks public as they're made (src/lib/sports/fan-call.ts CALL_SPEC),
// started quietly by a fan's call (a follower on the couch of either team), on the home team's season as C1's rivalry is. Anyone
// else backs or fades the call: a pick of a side. A call stands once anyone else has picked. No push. A game is a call's by its spec.
//
//   GET  /api/sports/calls?couch=&league=&teams=   this season's call and rivalry games on the couch in the league, each with its
//        picks (sides only: never a rivalry's margin) and, once final, its winner; `teams` (the couch's teams there, as the table
//        asks for them) are the schedules the finals are read from (the provider's cached schedules: no new kind of ESPN call)
//   POST /api/sports/calls?couch=                  { league, event, team, side | null }: your call, back or fade (null takes it
//        back), starting the game on a fan's first call and joining you to it

const LEAGUE = /^[a-z0-9-]+\/[a-z0-9.-]+$/;
const ID = /^[\w.-]{1,40}$/;

type Opts = { providers?: SportsProvider[]; now?: Date };

/** The couch's call and rivalry games in a league this season, with every winner pick (public in both). */
export async function couchPicked(couchId: string, league: string, event: string | null, now: Date): Promise<CallGame[]> {
  const { rows } = await pool.query(
    `SELECT l.id AS league_id, l.updated_at::text AS hash, ss.id AS season_id, e.event_id, e.episode, e.starts_at
       FROM leagues l ${LEAGUE_SEASON_JOIN}
       JOIN season_events e ON e.season_id = ss.id
      WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.settings->>'archivedAt' IS NULL AND e.league = $2
        AND ($3::text IS NULL OR e.event_id = $3)
        AND e.starts_at > $4::timestamptz - interval '240 days' AND e.starts_at < $4::timestamptz + interval '15 days'
      ORDER BY l.created_at`,
    [couchId, league, event, now.toISOString()]
  );
  // Each game's own state once, and only where this server hasn't got it: it came with every one of its season's games in the league (28 games' 564
  // times over on the user's couch, 14 MB, 2.5 s a look).
  const states = await statesAt([...new Map(rows.map((r) => [r.league_id as string, { id: r.league_id as string, hash: r.hash as string }])).values()]);
  const kinds = new Map([...states].map(([id, state]) => [id, pickedKindOfGame(StateLogic.gameOf(state), StateLogic.AnswerLogic.questions(state))] as const));
  const games = new Map<string, CallGame & { episode: number }>();
  for (const r of rows) {
    const state = states.get(r.league_id);
    const kind = kinds.get(r.league_id);
    if (!state || !kind) continue;
    const from = StateLogic.startEpisode(state);
    const to = StateLogic.endEpisode(state);
    if ((from != null && r.episode < from) || (to != null && r.episode > to)) continue;
    // One a meeting and kind: the first made.
    const key = `${kind}:${r.event_id}`;
    if (games.has(key)) continue;
    const at = r.starts_at ? new Date(r.starts_at).toISOString() : null;
    games.set(key, { event: r.event_id, kind, leagueId: r.league_id, seasonId: r.season_id, episode: r.episode, at, begun: !!at && Date.parse(at) <= now.getTime(), picks: [], winner: null, teams: null });
  }
  const list = [...games.values()];
  await putPicks(list);
  return list.map((g) => ({ event: g.event, kind: g.kind, leagueId: g.leagueId, seasonId: g.seasonId, at: g.at, begun: g.begun, picks: g.picks, winner: g.winner, teams: g.teams }));
}

/** Each of these games' winner picks as they stand, put on it in the order they were made. */
async function putPicks(list: (Pick<CallGame, "leagueId" | "picks"> & { episode: number })[]): Promise<void> {
  if (!list.length) return;
  const { rows: answers } = await pool.query(
    `SELECT a.league_id, a.answer, m.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who
       FROM game_answers a
       JOIN unnest($1::uuid[], $2::int[]) AS w(league_id, episode) ON a.league_id = w.league_id AND a.episode = w.episode
       JOIN league_memberships m ON m.league_id = a.league_id AND m.player_id = a.player_id
       JOIN "user" u ON u.id = m.user_id
      WHERE a.question = 'winner'
      ORDER BY a.created_at`,
    [list.map((g) => g.leagueId), list.map((g) => g.episode)]
  );
  const byLeague = new Map(list.map((g) => [g.leagueId, g]));
  for (const g of list) g.picks = [];
  for (const a of answers) {
    const g = byLeague.get(a.league_id);
    if (g && typeof a.answer === "string" && !g.picks.some((p) => p.userId === a.user_id)) g.picks.push({ userId: a.user_id, name: a.who, side: a.answer });
  }
}

/** Each game's two teams (away, home) and its winner once final ("tie" for a tie), from the asked teams' season schedules. */
export async function finalsOf(league: string, teams: string[], providers?: SportsProvider[]): Promise<Map<string, { teams: [string, string]; winner: string | null }>> {
  const p = (providers ?? sportsProviders())[0];
  const out = new Map<string, { teams: [string, string]; winner: string | null }>();
  if (!p) return out;
  await Promise.all(
    [...new Set(teams)].slice(0, 16).map(async (team) => {
      const games = await seasonGames(p, league, team).catch(() => null);
      if (!games) return;
      for (const g of scheduleOf(team, games).games) {
        if (!g.opponent || out.has(g.id)) continue;
        const pair: [string, string] = g.home === false ? [team, g.opponent.id] : [g.opponent.id, team];
        const winner = !g.final || !g.result || g.calledOff ? null : g.result === "W" ? team : g.result === "L" ? g.opponent.id : "tie";
        out.set(g.id, { teams: pair, winner });
      }
    })
  );
  return out;
}

/** The couch's call and rivalry games in a league this season, each with its picks, its teams and its final's winner. */
export async function couchCalls(viewer: SessionUser, couchId: string, league: string, teams: string[], opts: Opts = {}): Promise<CallGame[]> {
  if (!LEAGUE.test(league)) throw new HttpError(400, "Say which league");
  await requireCouch(viewer, couchId);
  const now = opts.now ?? new Date();
  // The games' finals from their own two teams (each call's event names them: docs/PLAN-sports-polish.md step 0), with any teams
  // asked for besides, so a league's screens read the couch's calls once, whatever teams they show.
  const games = await couchPicked(couchId, league, null, now);
  const { rows: sides } = games.length
    ? await pool.query("SELECT DISTINCT jsonb_array_elements(teams)->>'id' AS id FROM season_events WHERE league = $1 AND event_id = ANY($2::text[]) AND jsonb_typeof(teams) = 'array'", [league, games.map((g) => g.event)])
    : { rows: [] as { id: string | null }[] };
  const all = [...new Set([...teams, ...sides.map((r) => r.id).filter((t): t is string => !!t)])].filter((t) => ID.test(t));
  const finals = await finalsOf(league, all, opts.providers);
  for (const g of games) {
    const f = finals.get(g.event);
    if (f) {
      g.teams = f.teams;
      g.winner = f.winner;
    }
  }
  return games;
}

/**
 * Make, change or take back your call, back or fade (starting the call's game on a fan's first call, and joining you to it).
 * `anyone` (docs/PLAN-casual-backend.md 3.1; Round 1's game card, docs/PLAN-sport-show.md slice 1): a call from any game card by
 * anyone on the couch. The first tap starts the couch's one-game Pick'em on that game, a later one joins it, and anyone changes or
 * takes back theirs until kickoff: no fan's call first, and no call that stands once backed.
 */
export function pickCall(user: SessionUser, couchId: string, body: Record<string, unknown>, opts: Opts & { anyone?: boolean } = {}): Promise<CallGame | null> {
  // Its reads shared as a look's are (request-once.ts `wrote`): starting the call's game and answering it ask for the same season.
  return inRequest(() => call(user, couchId, body, opts));
}

async function call(user: SessionUser, couchId: string, body: Record<string, unknown>, opts: Opts & { anyone?: boolean }): Promise<CallGame | null> {
  const league = typeof body.league === "string" ? body.league.toLowerCase() : "";
  const event = typeof body.event === "string" ? body.event : "";
  const team = typeof body.team === "string" ? body.team : "";
  if (!LEAGUE.test(league) || !ID.test(event) || !ID.test(team)) throw new HttpError(400, "Say which game: { league, event, team }");
  const side = body.side === null ? null : typeof body.side === "string" && ID.test(body.side) ? body.side : undefined;
  if (side === undefined) throw new HttpError(400, "side: a team's id, or null to take it back");
  const now = opts.now ?? new Date();

  // The game's two teams, and whether you're a fan of either (a follower of it, on this couch).
  const [, finals] = await Promise.all([requireCouch(user, couchId), finalsOf(league, [team], opts.providers)]);
  const pair = finals.get(event)?.teams;
  if (!pair) throw new HttpError(404, "That game isn't on their schedule");
  if (side !== null && !pair.includes(side)) throw new HttpError(400, "Pick one of the game's two teams");
  const anyone = opts.anyone === true;
  const fan = anyone || (await couchTeams(user.id, couchId)).some((t) => t.league === league && pair.includes(t.id) && t.followers.some((f) => f.id === user.id));

  const client = await pool.connect();
  let game: CallGame | null = null;
  let episode: number | undefined;
  try {
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [`call:${couchId}:${event}`]);
    game = (await couchPicked(couchId, league, event, now)).find((g) => g.kind === "call") ?? null;
    if (!game && side === null) return null;
    if (!game) {
      if (!fan) throw new HttpError(409, "Nothing to back yet: a fan calls it first");
      const name = anyone ? "Call it" : `${personName(user)}'s call`.slice(0, 60);
      const started = await startSport(user, couchId, { league, team, games: [event], game: "call", name, tell: false, only: true }, opts);
      // (Its season's games are in this request already: the start asked for them.)
      const { rows } = await eventsOn(started.seasonId);
      const mine = rows.find((r) => r.event_id === event);
      episode = mine?.episode as number | undefined;
      const at = mine?.starts_at ? new Date(mine.starts_at).toISOString() : null;
      game = { event, kind: "call", leagueId: started.leagueId, seasonId: started.seasonId, at, begun: false, picks: [], winner: null, teams: pair };
    }
    if (game.begun) throw new HttpError(409, `It's started: calls closed at ${startWord(league)}`);
    const caller = game.picks[0] ?? null;
    if (!anyone && caller && caller.userId === user.id && game.picks.length > 1 && side !== caller.side) throw new HttpError(409, "It's been backed: your call stands");
    if (!caller && !fan) throw new HttpError(409, "Nothing to back yet: a fan calls it first");
    // (Whoever started it plays in it: `episode` is known only then.)
    if (episode === undefined) {
      const { rows: here } = await pool.query(
        "SELECT (SELECT episode FROM season_events WHERE season_id = $3 AND event_id = $4 LIMIT 1) AS episode, EXISTS (SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2) AS member",
        [game.leagueId, user.id, game.seasonId, event]
      );
      episode = here[0].episode ?? undefined;
      if (!here[0].member) await joinGame(user, couchId, game.leagueId, {});
    }
  } finally {
    // Let go without anybody waiting on it.
    void client
      .query("SELECT pg_advisory_unlock(hashtext($1))", [`call:${couchId}:${event}`])
      .then(() => client.release())
      .catch((e: Error) => client.release(e));
  }
  await answerOnly(user, game.seasonId, game.leagueId, { episode, answers: { winner: side } }, now);
  // The game with its picks as they are now.
  let after: CallGame | null = game;
  if (episode !== undefined) await putPicks([Object.assign(game, { episode })]);
  // A take-back undoes the tap whole (docs/PLAN-sports-polish.md step 0, BACKLOG 279): you're out of the call's game, so it never
  // asks you to fill in its sheet, and a call's game nobody's calling any more is gone (restorable, as any deleted game is).
  if (side === null && after && !after.picks.some((p) => p.userId === user.id)) {
    const who = personName(user);
    if (!after.picks.length) {
      await deleteLeague(user, { leagueId: game.leagueId, gameName: "the call", couchId, seasonId: game.seasonId, text: `${who} took back the only call, so the game went` });
      return null;
    }
    await stepOut(user, game.leagueId, after.picks[0].userId, `${who} took back their call`);
    after = (await couchPicked(couchId, league, event, now)).find((g) => g.kind === "call") ?? null;
  }
  if (!after) return null;
  return { event: after.event, kind: after.kind, leagueId: after.leagueId, seasonId: after.seasonId, at: after.at, begun: after.begun, picks: after.picks, winner: after.winner, teams: pair };
}

/** Out of a call's game, handing it on first when you run it alone (a game always has a Commissioner): the next caller runs it. */
export async function stepOut(user: SessionUser, leagueId: string, next: string, text: string): Promise<void> {
  const { rows } = await pool.query("SELECT user_id, role FROM league_memberships WHERE league_id = $1", [leagueId]);
  const me = rows.find((r) => r.user_id === user.id);
  if (!me) return;
  if (me.role === "commissioner" && rows.filter((r) => r.role === "commissioner").length === 1) await setLeagueRole(leagueId, next, "commissioner");
  await takeOut(leagueId, user.id, { actor: user.id, batch: crypto.randomUUID(), text });
}

/**
 * A made call taken back by its maker once Start's Undo has gone (BACKLOG 346; a show's call card has had ⋯ › Delete since
 * 2026-12-02): the call's game out of the couch's games (deleteLeague: restorable from Recent changes for 30 days) and its line out of
 * the game's chat, while it's still open; once its drive (the next score, the half inning) has begun it plays out.
 */
export async function deleteCall(user: SessionUser, couchId: string, leagueId: string, now = new Date()): Promise<void> {
  await requireCouch(user, couchId);
  const { rows } = await pool.query(
    `SELECT l.id, l.name, l.state, l.created_by, ss.id AS season_id FROM leagues l ${LEAGUE_SEASON_JOIN}
      WHERE l.id = $1 AND l.couch_id = $2 AND l.deleted_at IS NULL`,
    [leagueId, couchId]
  );
  const g = rows[0];
  const { rows: line } = await pool.query("SELECT 1 FROM chat_messages WHERE sports_call = $1 LIMIT 1", [leagueId]);
  if (!g || !line.length) throw new HttpError(404, "That call isn't here");
  if (g.created_by !== user.id) throw new HttpError(403, "Only whoever made a call can delete it");
  if (await partBegunBy(pool, g.state as LeagueState, now.getTime(), user.id)) throw new HttpError(409, "It's under way: it plays out now");
  const who = personName(user);
  await deleteLeague(user, { leagueId, gameName: g.name as string, couchId, seasonId: g.season_id as string, text: `${who} deleted their call` }, async (client) => {
    await client.query("DELETE FROM chat_messages WHERE sports_call = $1", [leagueId]);
  });
}
