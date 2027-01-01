import { cardArtSql, framedCard, framedHeader } from "./art-sql";
import { SHOWN } from "./came-in";
import { frozen, once } from "./request-once";
import { pool } from "./db";
import { BALLOT_SQL, gameName } from "./league-season";
import { sharingOf, visibleFollows, type FollowShare } from "./guard";
import type { LeagueRole } from "./roles";
import { cutFor, type ShowCut } from "./show-cuts";
import { viewAsFor } from "./view-as";
import { sportsGameNames } from "./sports/game-names";
import type { SportsProvider } from "./sports/types";
import { artOf } from "@/lib/sports/league-art";
import { cadenceWord } from "@/lib/sports/slate";
import type { GameLabel } from "@/lib/game/show-words";
import { kindOf } from "@/lib/game/spans";
import { sportsOn, type SportsOn } from "@/lib/sports/game-title";

// The pieces the new design's read endpoints are built from (/api/me/home, /api/couches/[id],
// /api/seasons/[id]/space): a season's header, the games (leagues) on a couch or a season, and who follows
// what. None of them reads a league's whole state: Neon meters every byte a query sends back (docs/HOSTING.md),
// so these take only the few fields they show.

export interface SeasonHeader {
  seasonId: string;
  seasonNumber: number;
  /** What its network calls it, where that isn't its number: \"5\", \"New Blood\" (season-name.js). */
  seasonCalled: string | null;
  seasonName: string | null;
  status: "upcoming" | "airing" | "completed";
  episodeCount: number | null;
  premiereDate: string | null;
  /** How it's released: weekly (or nightly), or a streaming drop (step 14). */
  release: "weekly" | "nightly" | "binge";
  /** When a streaming season drops every episode (step 14), else null. */
  dropAt: string | null;
  /** Set up as a game (shows.set_up_at, step 10): false is "Not a game yet", a show someone added to follow. */
  ready: boolean;
  /** An award show's: how many awards it has nominees for (0 till they're announced). */
  awards?: number;
  /** Getting it ready (season-fill.ts): its rules, cast or episodes being got now (results someone asked for count), stopped
   *  partway, or a show that's a game with nobody in this season's cast and no job yet (not a sport or a talk show: a new season
   *  added before this was here, The Challenge 42's case); else null. A brand-new show gets ready as it's added, and one added
   *  before is Make it a game's, as it was. */
  filling: "going" | "stuck" | "missing" | null;
  show: {
    id: string;
    slug: string;
    name: string;
    kind: string;
    /** The season's poster, else the show's (cards and tiles; the show's link over both: shows.art_link); null while the show's
     *  art is off. Its framing rides on it (src/lib/art-frame.ts: ShowArt draws it). */
    artUrl: string | null;
    /** A landscape image for headers and wide cards (TMDB's backdrop or the desk's: show-art.ts), framed as the cards are;
     *  null without one. */
    backdropUrl: string | null;
    /** Whose edition it is, as its listing says ("AU"): two of one name are told apart by it. */
    country?: string;
    /** The person cut out of it, where our machine has made one and the desk hasn't switched it off (show-cuts.ts). */
    cut?: ShowCut;
    /** What it calls its people, their groups and its episodes (0142: "Game" for a baseball series): lib/game/show-words.ts. */
    terms: { castaway: string; people: string | null; tribe: string; episode: string };
    tvmazeId: number | null;
    /** Where it airs, from its TV listing: the network, else the streaming service ("Netflix"; step 14); null without one. */
    network: string | null;
  };
  /** Who in its cast goes by something else than their first name (season_cast.goes_by), by full name ({ "Danny Kilby": "Kilby" });
   *  absent when nobody does. A header is anybody's, so somebody who only comes in partway isn't in it (came-in.ts); the show's own page adds those you've got to. The phone notes it (cast-name.js), so a name that arrives alone reads as everywhere else. */
  called?: Record<string, string>;
  /** A team's season: each game's name by episode ("Chiefs at Bills, Week 12": sports/game-names.ts); absent otherwise. */
  gameNames?: Record<number, GameLabel>;
  /** A sport's season: its league as the provider names it ("football/nfl"), for its art and its teams' pictures; absent for a show. */
  sportsLeague?: string;
  /** A sport's league's season of whole days or weeks (a slate: "NFL 2026", each episode many games); absent otherwise. An episode
   *  of it is never one game, so nothing shows it as one matchup. */
  sportsSlate?: true;
}

/** Each season's header (show, number, status, art), by season id. `providers`: a request's own (a check's stand-in), for a team's
 *  games' names (lane 6 part 32: the stand-in league's calendar read from ESPN found nothing, so Bills at Chiefs was "Week 3" on its
 *  pages and "Week 12" on its Call it). */
export async function seasonHeaders(seasonIds: string[], providers?: SportsProvider[]): Promise<Map<string, SeasonHeader>> {
  const ids = [...new Set(seasonIds)];
  if (!ids.length) return new Map();
  if (providers) return readHeaders(ids, providers);
  // Each season once a request (request-once.ts), whoever asks with which others: Home asked for its games' sports seasons, its couches'
  // and then every one of its shows', the first two over again (2026-12-23). Shared, so read only; each caller gets its own Map.
  const asked = await once("season-headers", async () => ({ by: new Map<string, Promise<Map<string, SeasonHeader>>>() }), true);
  const missing = ids.filter((id) => !asked.by.has(id));
  if (missing.length) {
    const read = readHeaders(missing).then((m) => (process.env.ONCE_FREEZE === "1" ? frozen(m) : m));
    for (const id of missing) asked.by.set(id, read);
    // One that failed is read again by the next to ask.
    read.catch(() => missing.forEach((id) => asked.by.delete(id)));
  }
  const out = new Map<string, SeasonHeader>();
  for (const id of ids) {
    const h = (await asked.by.get(id)!).get(id);
    if (h) out.set(id, h);
  }
  return out;
}

async function readHeaders(ids: string[], providers?: SportsProvider[]): Promise<Map<string, SeasonHeader>> {
  const out = new Map<string, SeasonHeader>();
  // A team's season's games by name, asked beside the headers (a show's season has none: sportsGameNames).
  const naming = sportsGameNames(ids, providers);
  naming.catch(() => {}); // awaited below
  const { rows } = await pool.query(
    `SELECT ss.id, ss.season_number, ss.called, ss.name, ss.status, ss.episode_count, to_char(ss.premiere_date, 'YYYY-MM-DD') AS premiere_date,
            ss.release, ss.drop_at, s.set_up_at IS NOT NULL AS ready, s.sports_league IS NOT NULL AND s.kind = 'sport' AS league_season,
            CASE WHEN f.stuck_at IS NOT NULL THEN 'stuck'
                 WHEN (f.season_id IS NOT NULL AND f.done_at IS NULL) OR EXISTS (SELECT 1 FROM research_asks a WHERE a.season_id = ss.id AND a.done_at IS NULL) THEN 'going'
                 WHEN f.season_id IS NULL AND s.set_up_at IS NOT NULL AND s.kind NOT IN ('sport', 'talk', 'awards')
                      AND NOT EXISTS (SELECT 1 FROM season_cast c WHERE c.season_id = ss.id) THEN 'missing'
                 -- An award show here from before they had nominees.
                 WHEN f.season_id IS NULL AND s.set_up_at IS NOT NULL AND s.kind = 'awards' AND ss.status = 'upcoming' AND NOT s.archived
                      AND NOT EXISTS (SELECT 1 FROM season_awards a WHERE a.season_id = ss.id) THEN 'missing'
                 -- One nobody's made a game, and nobody's making it one by hand just now (begun and left, its answers so far are gone on with): picked on somebody's first evening, or followed from a list, where Add a show would have begun it.
                 WHEN f.season_id IS NULL AND s.set_up_at IS NULL AND s.kind <> 'sport' AND NOT s.archived
                      AND NOT EXISTS (SELECT 1 FROM show_setups m WHERE m.season_id = ss.id AND m.done_at IS NULL AND m.updated_at > now() - interval '1 hour') THEN 'missing'
            END AS filling,
            CASE WHEN s.kind = 'awards' THEN (SELECT count(*)::int FROM season_awards a WHERE a.season_id = ss.id AND a.state = 'in') END AS awards,
            s.id AS show_id, s.slug, s.name AS show_name, s.kind, ${cardArtSql()} AS art_url, s.art_url AS own_art, s.art_style,
            CASE WHEN s.art_off THEN NULL ELSE s.backdrop_url END AS backdrop_url, s.backdrop_style, s.cut, s.castaway_term, s.castaway_plural, s.tribe_term, s.episode_term, s.tvmaze_id, s.listing->>'network' AS network, s.listing->>'country' AS country, s.sports_league,
            (SELECT x.cadence FROM sports_slates x WHERE x.season_id = ss.id LIMIT 1) AS slate,
            CASE WHEN s.kind <> 'sport' THEN (SELECT json_object_agg(c.name, c.goes_by) FROM season_cast c WHERE c.season_id = ss.id AND c.goes_by IS NOT NULL AND ${SHOWN("c", "1")}) END AS go_by
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id LEFT JOIN season_fills f ON f.season_id = ss.id
      WHERE ss.id = ANY($1::uuid[])`,
    [ids]
  );
  for (const r of rows) {
    // A sport's league season (a matchup's or a slate's: "Cowboys at Eagles, Nov 11", "NFL 2026") reads as its own name everywhere
    // a season is named by its show and number ("NFL 3" says nothing), and is a game already: its rules are its sport's.
    const own = r.league_season && r.name;
    // A sport's league ("football/nfl"), and its art for a season with none of its own (a team's season, a matchup): the league's
    // photo (sports/league-art.ts), never a team's or a league's logo. A viewer's own choice and their couch's team pictures are
    // the screens' to draw over it (the user, 2026-11-23: "the teams logos we have or the league artwork").
    const league = r.kind === "sport" && typeof r.sports_league === "string" ? (/([a-z0-9-]+\/[a-z0-9.-]+)$/.exec(r.sports_league)?.[1] ?? null) : null;
    const leagueArt = league ? artOf(league) : null;
    out.set(r.id, {
      seasonId: r.id,
      seasonNumber: own ? null : r.season_number,
      seasonCalled: own ? null : (r.called ?? null),
      seasonName: r.name,
      status: r.status,
      episodeCount: r.episode_count,
      premiereDate: r.premiere_date,
      release: r.release,
      dropAt: r.drop_at ? new Date(r.drop_at).toISOString() : null,
      ready: r.ready || !!r.league_season,
      ...(r.awards !== null ? { awards: r.awards as number } : {}),
      filling: r.filling ?? null,
      show: {
        id: r.show_id,
        slug: r.slug,
        name: own ? r.name : r.show_name,
        kind: r.kind,
        artUrl: framedCard(r.art_url, r.art_style, r.own_art) ?? leagueArt?.src ?? null,
        backdropUrl: framedHeader(r.backdrop_url, r.backdrop_style) ?? leagueArt?.src ?? null,
        ...(r.country ? { country: r.country as string } : {}),
        // The person cut out of it, for Channels (0499).
        ...((cut) => (cut ? { cut } : {}))(cutFor(r.cut, r.backdrop_url)),
        // A slate's episode is its cadence's (a week of games, a round's, a day's: BACKLOG 382), never one game: the league's show
        // says "Game" for its matchups' seasons (game-words.ts sportPart reads it the same way).
        terms: { castaway: r.castaway_term, people: r.castaway_plural ?? null, tribe: r.tribe_term, episode: cadenceWord(r.slate) ?? r.episode_term },
        tvmazeId: r.tvmaze_id ?? null,
        network: r.network ?? null,
      },
      ...(r.go_by ? { called: r.go_by as Record<string, string> } : {}),
      ...(league ? { sportsLeague: league } : {}),
      ...(league && r.slate ? { sportsSlate: true as const } : {}),
    });
  }
  // A team's season's games by what they are ("Week 11 at Bengals"), never its index.
  // (sportsGameNames takes only a team's season, by its key, and a league's cut by the day: one by the week and a matchup keep their own names.)
  // An award show's one night the same way, by the show's own name.
  const teams = new Set(rows.filter((r) => r.kind === "sport" || r.kind === "awards").map((r) => r.id as string));
  if (teams.size) for (const [id, names] of await naming) if (teams.has(id)) out.get(id)!.gameNames = names;
  return out;
}

export interface Game {
  leagueId: string;
  name: string;
  /** settings.leagueTypeId, unchanged ("active-roster"). */
  gameType: string;
  /** Its name in the new design ("Weekly Lineup"). */
  gameName: string;
  couchId: string | null;
  /** The season it plays, or null when it hasn't picked one in the catalog. */
  seasonId: string | null;
  /** Its linked group (league-groups.ts): one reveal and one chat. */
  groupId: string | null;
  /** The viewer's role in it, or null when they don't play it. */
  yourRole: LeagueRole | null;
  /** The viewer plays it and isn't on its couch (docs/PLAN-ways-in.md): they have the game, and nothing says whose it is. `couchId` is still its
   *  couch's, for what works out a game by it; what goes to a phone says none (couchShown). */
  guest: boolean;
  /** A game on no couch (step 9 part 3, db/migrations/0120): a season's public pool, or someone's practice couch. */
  solo: "public" | "practice" | null;
  /** Archived (step 10 part 2b, settings.archivedAt): on the couch and in Who's won as it stood; nothing scores it. */
  archived: boolean;
  /** Who started it (leagues.created_by): a second of its kind on one episode carries its maker's name (start-game.ts gameName). */
  madeBy?: string | null;
  /** When it was made (ms). A game on a season that had already aired ended some time after that (couch-hub.ts wonInOf). */
  madeAt?: number;
  /** A game over a span (settings.startEpisode through settings.endEpisode; docs/PLAN-sports-data.md step 6), or null: to the
   *  season's end (or a game still waiting for its phase: its span isn't known yet). */
  span: { from: number; to: number } | null;
  /** The episode it starts with (settings.startEpisode): a game started after a span ended is its run back. Null while a game
   *  that starts at a phase of the season (settings.startPhase: step A3 of docs/PLAN-start-a-game-gpt.md) waits for it. */
  start: number | null;
  /** Step A12 part 1: the game in stages this league is a stage of (leagues.stage_of), or null. */
  stageOf: string | null;
  /** A game at your own pace (docs/PLAN-own-pace-games.md, settings.ownPace): everyone in it plays one episode at a time, whenever
   *  they watch. A season with only such games on it is still watched at your own pace. */
  ownPace: boolean;
  /** Who runs it: its Commissioners' seats (their player ids), for "Waiting for Riley to start the draft" (draft-soon.ts). */
  runnerIds: string[];
  /** A call (Make a game step 5; BACKLOG 308): one question on a part of a sports game, made and answered in its chat. A moment of
   *  the watch along, not a game to play: lists of games leave it out (docs/design-round/call-elsewhere-journey.md). */
  liveCall: boolean;
  /** A sport's game: what it's on ("Cowboys at Eagles", "Week 12"; BACKLOG 305), for a list to name it by its kind (`gameName`) and
   *  this, never by the team season it's filed under. Null for a show's. */
  on: SportsOn | null;
}

/**
 * Games, filtered by any of: the viewer plays them (`mine`), on these couches, on this season, this one (`leagueId`). In each group's
 * order (league-groups.ts), then by name. `withSolo`: with `couchIds`, the viewer's own games that are on none of their couches too, after
 * the couch's: a solo one (a public pool, a practice couch), and one they're a guest in. Theirs wherever they look at the season from.
 */
export function games(viewerId: string, filter: { mine?: boolean; couchIds?: string[]; seasonId?: string; withSolo?: boolean; leagueId?: string }): Promise<Game[]> {
  // Once a request (request-once.ts); each caller gets its own array (the games in it are shared: read only).
  return once(`games:${viewerId}:${JSON.stringify(filter)}`, () => readGames(viewerId, filter)).then((xs) => [...xs]);
}

async function readGames(viewerId: string, filter: { mine?: boolean; couchIds?: string[]; seasonId?: string; withSolo?: boolean; leagueId?: string }): Promise<Game[]> {
  // A deleted game (step 10 part 2b, db/migrations/0123) is nobody's until it's restored from Recent changes.
  const where: string[] = ["l.deleted_at IS NULL"];
  const params: unknown[] = [viewerId];
  if (filter.mine) where.push("me.user_id IS NOT NULL");
  if (filter.couchIds) {
    const onCouch = `l.couch_id = ANY($${params.push(filter.couchIds)}::uuid[])`;
    where.push(filter.withSolo ? `(${onCouch} OR (me.user_id IS NOT NULL AND (l.solo IS NOT NULL OR (l.couch_id IS NOT NULL AND on_it.user_id IS NULL))))` : onCouch);
  }
  if (filter.seasonId) where.push(`ss.id = $${params.push(filter.seasonId)}`);
  if (filter.leagueId) where.push(`l.id = $${params.push(filter.leagueId)}`);
  const { rows } = await pool.query(
    `SELECT l.id, l.name, l.created_by, l.created_at, l.couch_id, l.group_id, l.solo, l.settings->>'leagueTypeId' AS type_id, ss.id AS season_id, me.role AS your_role,
            (me.user_id IS NOT NULL AND l.couch_id IS NOT NULL AND on_it.user_id IS NULL) AS guest,
            COALESCE(l.settings->>'archivedAt', '') <> '' AS archived,
            l.settings->'startEpisode' AS start_episode, l.settings->'endEpisode' AS end_episode,
            l.settings->>'startPhase' AS start_phase, l.stage_of,
            COALESCE((l.settings->>'ownPace')::boolean, false) AS own_pace, s.kind AS show_kind, ${BALLOT_SQL} AS ballot,
            -- A call: its one question settled from the plays (a game of questions keeps them in settings.questions; a stored spec in
            -- settings.game.ask: game-spec/settings.js gameOf).
            -- One made from a prompt that came up in the live view (make-game.ts MakeAsk.prompt) is a call whatever it asks.
            ((COALESCE(COALESCE(l.settings->'game'->'ask', l.settings->'questions')->0->'settle'->>'take', '') = 'call'
              AND COALESCE(l.settings->'game'->'ask', l.settings->'questions')->0->'settle'->>'by' = 'final')
              OR COALESCE(l.settings->'make'->>'prompt', '') = 'true') AS live_call,
            ARRAY(SELECT rm.player_id FROM league_memberships rm WHERE rm.league_id = l.id AND rm.role = 'commissioner' AND rm.player_id IS NOT NULL ORDER BY rm.player_id) AS runner_ids
       FROM leagues l
       LEFT JOIN shows s ON s.slug = l.settings->>'showId'
       LEFT JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
       LEFT JOIN league_memberships me ON me.league_id = l.id AND me.user_id = $1
       LEFT JOIN couch_members on_it ON on_it.couch_id = l.couch_id AND on_it.user_id = $1
      WHERE ${where.join(" AND ")}
      ORDER BY guest, l.solo NULLS FIRST, l.group_id NULLS LAST, l.group_position NULLS LAST, l.name, l.id`,
    params
  );
  // A phase start with no episode yet waits for its phase (state-logic.js startEpisode); else no start is Episode 1.
  const startOf = (r: { start_episode: unknown; start_phase: string | null }) => (Number.isInteger(r.start_episode) ? (r.start_episode as number) : r.start_phase ? null : 1);
  // A site admin viewing as a player (view-as.ts) runs none of them.
  const asPlayer = (await viewAsFor(viewerId)) === "player";
  const sportHeads = await seasonHeaders(rows.filter((r) => r.show_kind === "sport" && r.season_id).map((r) => r.season_id as string));
  return rows.map((r) => ({
    leagueId: r.id,
    name: r.name,
    gameType: r.type_id || "classic-draft",
    // A sport's game goes by its own name ("Squares", "Pick'em"): the classic type it plays on ("Outlast") isn't what it is.
    // A sport's game goes by its kind or the name someone gave it ("Pick'em", "Squares": BACKLOG 305), with what it's on (`on`); the
    // classic type it plays on ("Outlast") isn't what it is, and its built name's game ("· Cowboys at Eagles, Week 12") is `on`'s.
    gameName: r.show_kind === "sport" ? kindOf(r.name as string) : gameName(r.type_id, r.show_kind === "awards", r.ballot),
    couchId: r.couch_id,
    seasonId: r.season_id,
    groupId: r.group_id,
    yourRole: asPlayer && r.your_role ? "member" : r.your_role,
    guest: !!r.guest,
    solo: r.solo ?? null,
    archived: !!r.archived,
    madeBy: (r.created_by as string | null) ?? null,
    madeAt: new Date(r.created_at as string).getTime(),
    span: Number.isInteger(r.end_episode) && startOf(r) !== null ? { from: startOf(r) as number, to: r.end_episode } : null,
    start: startOf(r),
    stageOf: r.stage_of ?? null,
    ownPace: !!r.own_pace,
    runnerIds: (r.runner_ids as string[] | null) ?? [],
    liveCall: !!r.live_call,
    on: r.show_kind === "sport" && r.season_id ? sportOn(sportHeads.get(r.season_id as string), r) : null,
  }));
}

/** Whose couch a game's on, as a phone is told it: none, for a guest in it. */
export const couchShown = (g: Pick<Game, "couchId" | "guest">): { couchId: string | null; guest?: true } => (g.guest ? { couchId: null, guest: true } : { couchId: g.couchId });

/** A sport's game's `on`: its span over its season's game names. */
function sportOn(h: SeasonHeader | undefined, r: { start_episode: unknown; end_episode: unknown; start_phase: string | null }): SportsOn | null {
  if (!h) return null;
  const from = Number.isInteger(r.start_episode) ? (r.start_episode as number) : r.start_phase ? null : 1;
  const to = Number.isInteger(r.end_episode) ? (r.end_episode as number) : null;
  // One week (or day, or round) of a league's slate: named by it ("Week 12", as its move names it; a day by its date, or its name:
  // game-names.ts), never the league's season ("NFL 2026": BACKLOG 424 d).
  const term = h.show.terms.episode;
  if (h.sportsSlate && from !== null && from === to && term) return { what: h.gameNames?.[from]?.short ?? `${term} ${from}`, when: null };
  return sportsOn({ from, to, names: h.gameNames ?? null, season: h.seasonName || h.show.name, count: h.episodeCount });
}

/** A follow as it's read: how far they are, when that last moved on (0497), when they took it up and when they finished it. */
type FollowRead = FollowShare & { seen: number; movedAt: Date | null; startedAt: Date; finishedAt: Date | null };

/**
 * What these people follow that the viewer may see (guard.ts visibleFollows): their own, and others' open ones that they share
 * Where I am on (step 15 part 3's What your couch sees). Each with how far they are (`seen`, their mark): shown only for a follow
 * they share, so it's there only where the follow is. Someone's own progress for spoilers is guard.ts seenThrough, not this.
 */
export async function followsOf(viewerId: string, userIds: string[]): Promise<FollowRead[]> {
  const ids = [...new Set(userIds)];
  if (!ids.length) return [];
  const [{ rows }, sharing] = await Promise.all([
    pool.query(
      `SELECT user_id AS "userId", season_id AS "seasonId", following, private, seen_through AS seen, seen_at AS "movedAt", created_at AS "startedAt", finished_at AS "finishedAt" FROM show_follows WHERE user_id = ANY($1::text[])`,
      [ids]
    ),
    sharingOf(ids.filter((id) => id !== viewerId)),
  ]);
  return visibleFollows(viewerId, rows as FollowRead[], sharing);
}

/** Who plays which of these games: league id to its players' user ids. */
export async function playersOf(leagueIds: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>(leagueIds.map((id) => [id, []]));
  if (!leagueIds.length) return out;
  const { rows } = await pool.query("SELECT league_id, user_id FROM league_memberships WHERE league_id = ANY($1::uuid[])", [leagueIds]);
  for (const r of rows) out.get(r.league_id)?.push(r.user_id);
  return out;
}
