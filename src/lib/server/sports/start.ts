import { railSpec, sportRail, type RailGame } from "@/lib/sports/start-games";
import { RIVALRY_SPEC } from "@/lib/sports/rivalry";
import { makeSpec, makeWords, type MakeAsk } from "@/lib/sports/make-game";
import { CALL_SPEC } from "@/lib/sports/fan-call";
import { OWN_CALLS_SPEC, seasonCallSpec } from "@/lib/sports/own-calls";
import { type SessionUser } from "../auth-helpers";
import { after } from "next/server";
import { HttpError, pool } from "../db";
import { startFromSpec, TELL_HOLD_MS, type SpecStarted } from "../start-spec";
import { authorName } from "../chat";
import { postCall } from "../league-chat";
import { pushLiveCall } from "../push-events";
import { locksByGame, startOptions } from "../start-game";
import { addGames, addSlate, regularOf, seasonGames, type AddAsk, type SlateAsk } from "./find";
import { sportsProviders } from "./index";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { ask } from "../ask";
import { readSeason } from "../new-game";
import { inRequest, wrote } from "../request-once";
import { teamOfKey } from "./team-season";
import { fantasySeasonEnd, regularEnd } from "../air-times";
import type { SportsEvent } from "./types";
import type { SportsProvider } from "./types";

// Start a game on a team (docs/PLAN-start-a-game-gpt.md U1's sports slice; U0's board "Start a game on a team", the user's calls
// of 2026-11-09): from a team's sheet, a game (the next one, a series, the rest of the season, a rival's meetings, or a run picked
// like dates) and one of the sport's standard games (start-games.ts sportRail). Starting adds the games (find.ts addGames: made or
// found, shared, followed, under the day's cap) and starts the game on that season through the wizard's own path (start-spec.ts
// startFromSpec: our check again on the season's page, the couch told after the 10-second hold, Undo as the wizard's). A sport's
// season already here (a matchup's or a slate's) starts the same way by its id. Play the next game is this with Pick'em on one game.
// One of a team's games, started from the team, goes on the team's season, that game only (Round 3, the user's call of 2026-11-18): a
// team's daily games then share a Games tab, an archive and a record, as a show's short games do. A run of games, a rival's meetings
// and the whole season are as before; a game outside the regular season, or a season the schedule can't make, keeps its own
// matchup's season.
//
//   GET  /api/sports/start?league=&count=&slate=1      the rail for that many games
//   POST /api/sports/start?couch=  { league, team, games | whole, against?, game, tell?, name? }, { league, slate: {}, game, only? }
//                                  (a league's slate, this week's only), or { seasonId, game, from?, to?, only? }

export interface SportStarted extends SpecStarted {
  seasonId: string;
  /** The season's name ("Eagles at Cowboys, Nov 9", or a team's: "Eagles, 2026 season"). */
  season: string;
  /** The one game started, by its own name, when it's one game on a longer season ("Eagles at Cowboys"): the toast says it. */
  game?: string | null;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** The rail for `count` of a league's games (GET /api/sports/start). */
export function railFor(league: string, count: number, slate: boolean): RailGame[] {
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league) || !Number.isInteger(count) || count < 1 || count > 400) throw new HttpError(400, "Say which league and how many games");
  return sportRail(league, { count, slate });
}

/**
 * Where one of a team's games goes (Round 3, the user's call of 2026-11-18): a season the couch already plays this game on (a team's
 * or a matchup's, whichever side it was started from: the review, B4), else the team's season (made or found, and followed) when it's a
 * regular-season game, that game only. Null: its own matchup's season, as before, with the schedule read here passed on (`games`) so
 * it isn't asked again. Nothing's made or followed for a game the team's season can't hold. `here`: the couch's own, so nothing was written at all.
 */
async function teamSeasonFor(
  user: SessionUser,
  couchId: string | null,
  ask: AddAsk,
  providers?: SportsProvider[]
): Promise<{ season: { seasonId: string; name: string; episode: number; game: string | null } | null; games?: SportsEvent[]; here?: true }> {
  if (!ask || typeof ask !== "object" || ask.whole || typeof ask.team !== "string" || typeof ask.league !== "string" || !Array.isArray(ask.games) || ask.games.length !== 1) return { season: null };
  const id = ask.games[0];
  if (couchId) {
    // Only a season where the game is an episode of its own (a team's, a matchup's): never a league's slate, whose week is many games,
    // so a one-game game there would be the whole week's (a Pick'em of every game) or a part of no one game (partOpens reads an
    // episode). Of those, the asked team's season first, then the other side's, then a matchup's; each the one the couch played on
    // last. It was the first by id (2026-12-03: a one-game "Chiefs at Rams" season the couch had added, over by the second quarter,
    // was taken over the Rams' season and refused Make a game there).
    const { rows } = await pool.query(
      `SELECT se.season_id, se.episode, se.name, COALESCE(ss.name, sh.name) AS season,
              (SELECT m.key FROM sports_matchups m WHERE m.season_id = se.season_id LIMIT 1) AS key,
              (SELECT max(l.created_at) FROM leagues l ${LEAGUE_SEASON_JOIN} WHERE l.couch_id = $2 AND l.deleted_at IS NULL AND ss.id = se.season_id) AS played
         FROM season_events se
         JOIN show_seasons ss ON ss.id = se.season_id JOIN shows sh ON sh.id = ss.show_id
        WHERE se.event_id = $1 AND se.league = $3
          AND NOT EXISTS (SELECT 1 FROM season_events o WHERE o.season_id = se.season_id AND o.episode = se.episode AND o.event_id <> se.event_id)
          AND EXISTS (SELECT 1 FROM leagues l ${LEAGUE_SEASON_JOIN} WHERE l.couch_id = $2 AND l.deleted_at IS NULL AND ss.id = se.season_id)`,
      [id, couchId, ask.league.toLowerCase()]
    );
    const rank = (r: { key: string | null }) => {
      const team = r.key ? teamOfKey(r.key)?.team : undefined;
      return team === ask.team ? 0 : team ? 1 : 2;
    };
    const best = rows.sort((a, b) => rank(a) - rank(b) || new Date(b.played).getTime() - new Date(a.played).getTime())[0];
    if (best) return { season: { seasonId: best.season_id, name: best.season, episode: best.episode, game: best.name ?? null }, here: true };
  }
  const p = (providers ?? sportsProviders())[0];
  if (!p) return { season: null };
  const games = await seasonGames(p, ask.league.toLowerCase(), ask.team);
  if (!games || !regularOf(ask.team, games).some((g) => g.id === id)) return { season: null, games: games ?? undefined };
  let whole: Awaited<ReturnType<typeof addGames>>;
  try {
    whole = await addGames(user.id, { league: ask.league, team: ask.team, whole: "season" }, { providers, games, uncapped: true });
  } catch (e) {
    // The team's season can't be made (no season listed, too long): the game's own matchup, as before.
    if (e instanceof HttpError && e.status < 500) return { season: null, games };
    throw e;
  }
  const { rows } = await pool.query("SELECT episode, name FROM season_events WHERE season_id = $1 AND event_id = $2 LIMIT 1", [whole.seasonId, id]);
  const episode = rows[0]?.episode as number | undefined;
  return Number.isInteger(episode) ? { season: { seasonId: whole.seasonId, name: whole.name, episode: episode as number, game: (rows[0]?.name as string | null) ?? null } } : { season: null, games };
}

/** Start one of a sport's standard games on some of a team's games, or on a sport's season that's here. */
export function startSport(user: SessionUser, couchId: string | null, body: Record<string, unknown>, opts: SportOpts = {}): Promise<SportStarted> {
  // Its reads of the season shared (request-once.ts `wrote`): the season's found, asked what can start on it, and asked again as the game's made.
  return inRequest(() => startOne(user, couchId, body, opts));
}

type SportOpts = { providers?: SportsProvider[]; now?: Date; ask?: { spec: Record<string, unknown>; name: string }; /** Made by a winner tapped, not for the game itself (types.ts Player `came`). */ tapped?: boolean };

async function startOne(user: SessionUser, couchId: string | null, body: Record<string, unknown>, opts: SportOpts): Promise<SportStarted> {
  const now = opts.now ?? new Date();
  const game = typeof body.game === "string" ? body.game : "";
  if (!game) throw new HttpError(400, "game: which of the sport's games");
  // The season: one here (by id), else the team's games added (made or found, and followed).
  let seasonId: string;
  let seasonName: string;
  // One of a team's games on the team's season: its episode there (it must be the one started, never the next one instead).
  let teamEpisode: number | null = null;
  let gameName: string | null = null;
  if (typeof body.seasonId === "string") {
    seasonId = body.seasonId;
    const { rows } = await pool.query("SELECT COALESCE(ss.name, s.name) AS name FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]);
    if (!rows[0]) throw new HttpError(404, "Season not found");
    seasonName = rows[0].name as string;
  } else if (isObj(body.slate)) {
    // A league's slate (its season week by week, or day by day): made or found, and followed.
    const added = await addSlate(user.id, { league: body.league, slate: body.slate } as SlateAsk, { providers: opts.providers });
    wrote("season");
    seasonId = added.seasonId;
    seasonName = added.name;
  } else {
    const asked = body as unknown as AddAsk;
    const team = await teamSeasonFor(user, couchId, asked, opts.providers);
    const added = team.season ?? (await addGames(user.id, asked, { providers: opts.providers, games: team.games }));
    if (!team.here) wrote("season");
    seasonId = added.seasonId;
    seasonName = added.name;
    if (team.season) {
      teamEpisode = team.season.episode;
      gameName = team.season.game;
    }
  }
  // What the game will take from its season, read while what can start on it is worked out (new-game.ts).
  void readSeason(seasonId);
  const slate = ask(pool, "SELECT 1 FROM sports_slates WHERE season_id = $1", [seasonId]);
  slate.catch(() => {}); // awaited below
  const o = await startOptions(user, seasonId, couchId, null, now);
  if (!o.sport) throw new HttpError(409, "That isn't a sport's season");
  // Make a game (docs/PLAN-make-a-game.md step 4): the spec from the maker's choice (make-game.ts makeSpec), never one the sheet
  // sends; one game, named and said as the sheet said it.
  const make = game === "make" && isObj(body.make) ? ({ ...body.make } as unknown as MakeAsk) : null;
  // The calls the app asks by itself aren't games: midgame.ts keeps them.
  if (make) delete make.prompt;
  // How likely each answer was, for computer players to answer by: whole percents or not at all.
  if (make?.odds !== undefined && !(isObj(make.odds) && Object.keys(make.odds).length <= 4 && Object.entries(make.odds).every(([k, n]) => k.length <= 40 && Number.isInteger(n) && (n as number) > 0 && (n as number) < 100))) delete make.odds;
  const call = make?.kind === "call";
  if (game === "make" && !make) throw new HttpError(400, "make: what the game is");
  const made = make ? makeSpec(o.sport.league, make) : null;
  if (made && "why" in made) throw new HttpError(400, made.why);
  const said = make ? makeWords(o.sport.league, make) : null;
  // From the next game to play (or a later one asked for) to the last, or the one asked for.
  const listed = o.starts.map((e) => e.number);
  // A part of the game on now (step 1): the game on now, included (startFromSpec's `late`), while its part hasn't begun.
  const onNow = !!make?.part && (teamEpisode !== null ? !listed.includes(teamEpisode) : !listed.length);
  const { rows: slates } = await slate;
  // BACKLOG 345 (the user, 2026-12-03): a slate's week under way (Thursday's game begun) starts a game whose picks lock game by game
  // (This week's Pick'em) on its games still to come, the ones begun locked and scoring nothing; never the next week instead. Only
  // where no start was asked for.
  const railGame = (count: number) => sportRail(o.sport!.league, { count, slate: slates.length > 0 }).find((g) => g.id === game);
  const restWeek = !onNow && !make && teamEpisode === null && typeof body.from !== "number" && o.underway !== null && locksByGame(railGame(Math.max(o.underway.number, ...listed))?.spec);
  const nowOpts = onNow || restWeek ? await startOptions(user, seasonId, couchId, null, now, true, teamEpisode ?? undefined) : null;
  // Checked as the start it is: a one-game season is over once its game has begun, but not to a part of that game still to come (the
  // user, 2026-12-03: "The season's over: a game here starts with the next game", in the second quarter of the game he was watching).
  const blocked = nowOpts ? nowOpts.blocked : o.blocked;
  if (blocked) throw new HttpError(409, blocked);
  if (onNow && !nowOpts?.late) throw new HttpError(409, "That game isn't on now: it's over, or hasn't a part left to start");
  if (!onNow && !restWeek && !listed.length) throw new HttpError(409, "Every game has started: picks closed at the start");
  if (!onNow && teamEpisode !== null && !listed.includes(teamEpisode)) throw new HttpError(409, "That game has started: picks closed at the start");
  const from = nowOpts ? nowOpts.from : (teamEpisode ?? (typeof body.from === "number" && listed.includes(body.from) ? body.from : o.from));
  const last = Math.max(from, ...listed);
  const rail = sportRail(o.sport.league, { count: last, slate: slates.length > 0 });
  // C1: a rivalry's game (Winner and margin with public sides) is never on the rail; its card went on 2026-12-23 (lib/sports/rivalry.ts).
  // C2: a fan's call (Pick'em on one game with public picks) likewise, only from calls.ts.
  // C4: your own calls on a team (Pick'em on its games) and the season call (its wins over the rest), only from own.ts.
  const ownTeam = typeof body.team === "string" && /^[\w.-]{1,40}$/.test(body.team) ? body.team : null;
  // A question on one game (asks.ts, the matchup screen's more ways to play): its spec built by the server from the game's own offer.
  const pick = opts.ask
    ? opts.ask
    : made && said
      ? { spec: made.spec, name: said.name }
      : game === "rivalry"
      ? { spec: RIVALRY_SPEC, name: "Rivalry" }
      : game === "call"
        ? { spec: CALL_SPEC, name: "Call" }
        : game === "own-calls"
          ? { spec: OWN_CALLS_SPEC, name: "Calls" }
          : game === "season-call" && ownTeam
            ? { spec: seasonCallSpec(ownTeam), name: "Season call" }
            : rail.find((g) => g.id === game);
  if (!pick) throw new HttpError(400, "That game isn't one this sport plays here");
  if ((game === "rivalry" || game === "call") && !(body.only === true || teamEpisode !== null)) throw new HttpError(400, "A rivalry or a call is one game");
  // `only`: that one game (or that one week of a slate). Else to the week asked for, or the season's end: for a game scored by
  // players' stats on the NFL's regular season, the fantasy season's (Week 17: BACKLOG 226).
  // Step 2.7: on a season that goes on into its playoffs (a full slate, a team's season), the season's end is its regular season's
  // (a stats game's, the fantasy season's), unless the maker asked for the final (`timing: "final"`): then no end, so it runs on
  // through the playoffs as they're listed and ends with them (startFromSpec keeps a span with no end that way).
  const one = body.only === true || teamEpisode !== null || !!make || !!opts.ask;
  const final = body.timing === "final";
  const asked = typeof body.to === "number" && Number.isInteger(body.to) && body.to >= from && body.to <= last ? body.to : null;
  const stats = (pick.spec.score as { by?: string } | undefined)?.by === "stats";
  const reg = await regularEnd(pool, seasonId);
  const end = one || asked !== null || final ? null : reg ? (stats ? reg.fantasy : reg.through) : stats ? await fantasySeasonEnd(pool, seasonId) : null;
  // A season that goes on into its playoffs, started in them (past its regular season's end), runs on through them either way.
  const to = one ? from : asked !== null ? asked : end !== null && end >= from && end <= last ? end : reg ? null : last;
  const started = await startFromSpec(user, seasonId, couchId, {
    spec: railSpec(pick.spec, from, to),
    timing: final ? "final" : undefined,
    // Named as the board names the game picked ("Pick'em", "Squares"), unless the maker named it (BACKLOG 254 a: a Pick'em was the
    // engine's family name, "Predictions · Game 1", on every surface).
    name: isObj(body) && typeof body.name === "string" ? body.name : pick.name,
    // A call (BACKLOG 308) tells nobody by push: it lasts a drive, and its line in the game's chat is how the couch hears.
    tell: call || opts.ask ? false : body.tell,
    // Step 2.6 (docs/PLAN-sports-ready.md): how it runs (at your own pace, live or strict: checked as the sheet's is) and computer
    // players (a game alone with them), as the wizard's start takes them.
    pace: body.pace,
    bots: body.bots,
    level: body.level,
    // A made game: its sentence for the game page's title card, and what was chosen (its Again).
    made: said && make ? { sport: game, about: said.sentence, unchanged: true, make } : { sport: game },
    // A part of the game on now, and the maker's moment (behind live: their clock's; step 1b).
    late: onNow || restWeek || undefined,
    // BACKLOG 344: the couch's same game opens instead of a second, unless this asks for another.
    another: body.another,
    // The maker's own pick, made with it (first-move.ts), as a show's start takes it.
    first: body.first,
    at: body.at,
  }, now, { providers: opts.providers, came: !opts.tapped });
  // A call (step 5): its line in the game's chat, a card everyone answers, once Start's Undo has passed and the call's still there.
  const event = Array.isArray(body.games) && typeof body.games[0] === "string" ? body.games[0] : null;
  if (make && call && said && couchId && event && !started.already) {
    const league = o.sport.league;
    const at = typeof body.at === "number" && Number.isFinite(body.at) ? Math.round(body.at) : null;
    after(async () => {
      await new Promise((r) => setTimeout(r, TELL_HOLD_MS));
      const { rows } = await pool.query("SELECT 1 FROM leagues WHERE id = $1 AND deleted_at IS NULL", [started.leagueId]);
      if (!rows.length) return;
      const { rows: ev } = await pool.query("SELECT name, starts_at FROM sports_events WHERE league = $1 AND event_id = $2 LIMIT 1", [league, event]);
      await postCall({
        couchId,
        league,
        event,
        eventAt: ev[0]?.starts_at ? new Date(ev[0].starts_at).toISOString() : null,
        eventName: (ev[0]?.name as string | null) ?? null,
        userId: user.id,
        name: authorName(user as { name: string; username?: string | null }),
        text: said.sentence,
        leagueId: started.leagueId,
        moment: at,
      }).catch((e) => console.error("[start] call's line:", (e as Error).message));
      // The couch's people watching this game, who aren't in its watch along, hear it (the user's answer, BACKLOG 308).
      await pushLiveCall({ couchId, league, event, leagueId: started.leagueId, seasonId, byUserId: user.id, byName: authorName(user as { name: string; username?: string | null }), text: said.sentence }).catch((e) =>
        console.error("[start] call's push:", (e as Error).message)
      );
    });
  }
  return { ...started, seasonId, season: seasonName, game: gameName };
}
