import { pool } from "../db";
import { roundOf, seasonOf, tableOf, type CouchRound, type CouchTable, type RawPicks, type SeasonPicks } from "@/lib/sports/couch-picks";
import { eastDay } from "@/lib/sports/hold";
import type { LeagueNow } from "@/lib/sports/league-now";
import { holdWindows } from "./held";
import { leagueNow } from "./league-now";
import { ownOf, ownSwitches, scoresWait } from "./score-switch";
import type { SportsProvider } from "./types";

// What the couch picked on who wins, in one league (docs/design-round/league-games-spec.md, 10): the Games tab's first screen (a line a
// person: this week, last week, the season, how many they've still to pick) and one round of it opened (everybody's picks and each game's
// result, and the couch's other games that belong to it). Nothing in the app asks for it yet.
//
//   GET /api/sports/couch/picks?couch=&league=            the table
//   GET /api/sports/couch/picks?couch=&league=&round=     one round, by its first day ("2026-12-16"; a daily league's own night)
//   GET /api/sports/couch/picks?couch=&league=&season=1   how often each of us is right, by what we picked
//
// ONE TRIP to the database, whatever's asked: the couch's picks this season, the games they're on, the week's games as the league's slate has
// them, and the reader's own switches, all in one answer. The league's calendar and hold window (leagueNow, holdWindows: the sports cache's,
// the window kept two minutes) are asked beside it, never before it.
//
// What may be said is decided in two places. HERE, so it never leaves the database: whose picks these are (people on this couch now, in this
// couch's games, the reader one of them), never a game somebody made just for themselves, never somebody who watches the league privately; and
// which of two picks on one game counts. In src/lib/sports/couch-picks.ts, on this server's clock: nothing of how a game went while the reader is
// holding its score. A pick itself is no secret: it shows as it's made. tests/sports-couch-picks.test.js takes each away.

type Queryable = { query: typeof pool.query };
export interface PicksOpts {
  db?: Queryable;
  /** The server's clock (a check's). */
  now?: number;
  /** The request's stand-in sports data under next dev; none given: ESPN's, through the cache. */
  providers?: SportsProvider[];
  tag?: string;
}

// What a game of the couch's asks, said once for this read and for the picks themselves (week-picks.ts): `l`, a game's row with its settings opened
// (SETTINGS_ROW) and its questions as `asks` (ASKS, of `x`, the row before it had them); `q`, one of those.

/** A game's settings opened, once: they carry the show's whole rulebook, 27 KB a game, and each look inside opens them again. */
export const SETTINGS_ROW = `jsonb_to_record(l.settings) AS t("showId" text, "wikiSeason" text, "startEpisode" int, "endEpisode" int, "allowLateJoiners" text, "joinMode" text, "archivedAt" text,
         "leagueTypeId" text, "gamePart" jsonb, game jsonb, questions jsonb, make jsonb)`;
export const ASKS = `COALESCE(x.game->'ask', x.questions, '[]'::jsonb)`;
/** A question (`q`, jsonb) that asks who wins a whole game and nothing else: not a total, a player's yards, or a bet on it. */
export const WHO_WINS = `(q->>'answer' = 'side' AND q->'settle'->>'by' = 'final' AND q->'settle'->>'take' = 'winner' AND NOT COALESCE(q->'settle' ? 'of', false) AND NOT q ? 'wager')`;
/** A game's row below (`l`) that's about a part of a game, a half or a drive (finals.ts PART_SQL). */
export const A_PART = `(l."gamePart" IS NOT NULL OR COALESCE(l.game ? 'part', false))`;
/** One that's a moment of a watch along, never one of the couch's games (mine.ts NOT_A_CALL). */
export const A_CALL = `(COALESCE(l.asks->0->'settle'->>'take', '') = 'call' OR COALESCE(l.make->>'prompt', '') = 'true')`;

/** One that's who wins, counted, and nothing more: no weights, nobody drawn against. What it asks is the week's picks themselves. */
export const JUST_PICKS = `(l."leagueTypeId" = 'questions' AND NOT ${A_PART} AND NOT ${A_CALL} AND jsonb_array_length(l.asks) > 0 AND COALESCE(l.game->'rank'->>'by', 'total') = 'total'
      AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(l.asks) q WHERE NOT ${WHO_WINS} OR COALESCE(q->>'confidence', 'false') = 'true'))`;

/** Somebody (`m`) in a game (`l`) who lets the couch see they watch it (guard.ts: a show watched privately is never shared), or the reader. */
const OPENLY = `(m.user_id = $3 OR NOT EXISTS (SELECT 1 FROM show_follows f WHERE f.user_id = m.user_id AND f.season_id = l.season_id AND f.private))`;

// $1 the couch, $2 the league ("football/nfl"), $3 the reader, $4 now, $5 the round's first day, or null for the table; $6 the season opened.
const SQL = `
WITH me AS MATERIALIZED (
  SELECT 1 FROM couch_members cm JOIN couches c ON c.id = cm.couch_id AND c.deleted_at IS NULL WHERE cm.couch_id = $1 AND cm.user_id = $3
), here AS MATERIALIZED (
  SELECT l.id, l.name, t.* FROM leagues l CROSS JOIN LATERAL ${SETTINGS_ROW}
   WHERE EXISTS (SELECT 1 FROM me) AND l.couch_id = $1 AND l.deleted_at IS NULL
), l AS MATERIALIZED (
  -- This couch's games in this league (league-season.ts's join). Not one somebody made just for themselves (nobody new may join, and they're
  -- alone in it), theirs or the reader's: the couch's numbers are the same on every phone.
  SELECT x.*, ${ASKS} AS asks, ss.id AS season_id, COALESCE(x."startEpisode", 1) AS first, x."endEpisode" AS last
    FROM here x JOIN shows s ON s.slug = x."showId" AND s.kind = 'sport' AND split_part(s.sports_league, ':', 2) = $2
    JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = x."wikiSeason"
   WHERE NOT (x."allowLateJoiners" = 'false' AND (SELECT count(*) FROM league_memberships o WHERE o.league_id = x.id) < 2)
), said AS (
  SELECT m.user_id, e.event_id, x.sheet, x.side, COALESCE(q->>'draw' = 'true', false) AS draws
    FROM l CROSS JOIN LATERAL jsonb_array_elements(l.asks) q
    JOIN game_answers a ON a.league_id = l.id AND a.question = q->>'id'
    -- (Asked once is the game's first episode's: answers.js spanGame.)
    JOIN season_events e ON e.season_id = l.season_id AND e.league = $2 AND e.episode = CASE a.episode WHEN 0 THEN l.first ELSE a.episode END
     AND e.starts_at > $4::timestamptz - interval '300 days'
    JOIN league_memberships m ON m.league_id = a.league_id AND m.player_id = a.player_id
    JOIN couch_members cm ON cm.couch_id = $1 AND cm.user_id = m.user_id
    -- A week's sheet answers by game; a game's own pick is the side itself.
    CROSS JOIN LATERAL (SELECT jsonb_typeof(a.answer) = 'object' AS sheet,
           CASE jsonb_typeof(a.answer) WHEN 'string' THEN a.answer #>> '{}'
                WHEN 'object' THEN CASE jsonb_typeof(a.answer -> e.event_id) WHEN 'string' THEN a.answer ->> e.event_id WHEN 'object' THEN a.answer -> e.event_id ->> 'answer' END END AS side) x
   WHERE ${WHO_WINS} AND NOT ${A_PART} AND (x.side = 'draw' OR e.teams @> jsonb_build_array(jsonb_build_object('id', x.side)))
     AND ${OPENLY}
), picks AS (
  -- One a person a game: the week's sheet over a single, and neither where what counts says two things.
  SELECT user_id, event_id, bool_or(draws) AS draws,
         CASE count(DISTINCT side) FILTER (WHERE sheet) WHEN 1 THEN max(side) FILTER (WHERE sheet)
              WHEN 0 THEN CASE count(DISTINCT side) WHEN 1 THEN max(side) END END AS side
    FROM said GROUP BY 1, 2
), slate AS (
  SELECT DISTINCT e.event_id FROM me, sports_slates x JOIN season_events e ON e.season_id = x.season_id
   WHERE x.league = $2 AND (e.starts_at BETWEEN $4::timestamptz - interval '9 days' AND $4::timestamptz + interval '9 days'
      OR e.starts_at BETWEEN $5::date - interval '1 day' AND $5::date + interval '9 days')
), other AS (
  -- A round opened: the couch's other games, each by the games it's on (every one's last, for the arrows; the rest of it only for those about
  -- this round). Not one of picks alone: its picks are on the round's sheet.
  SELECT l.id, l.season_id, l.name, l."leagueTypeId" AS type, json_agg(DISTINCT e.event_id) AS games, min(e.starts_at) AS first, max(e.starts_at) AS last,
         (SELECT json_agg(m.user_id ORDER BY m.created_at) FROM league_memberships m JOIN couch_members cm ON cm.couch_id = $1 AND cm.user_id = m.user_id WHERE m.league_id = l.id AND ${OPENLY}) AS who
    FROM l JOIN season_events e ON e.season_id = l.season_id AND e.league = $2 AND e.episode >= l.first AND (l.last IS NULL OR e.episode <= l.last)
   WHERE $5::date IS NOT NULL AND l."archivedAt" IS NULL AND NOT ${A_CALL}
     AND (l."leagueTypeId" <> 'questions' OR ${A_PART} OR EXISTS (SELECT 1 FROM jsonb_array_elements(l.asks) q WHERE NOT ${WHO_WINS}))
   GROUP BY l.id, l.season_id, l.name, l."leagueTypeId"
), near AS (
  SELECT * FROM other WHERE last BETWEEN $5::date - interval '1 day' AND $5::date + interval '9 days'
), plain AS (
  -- The table's: the couch's games that are the picks themselves, the reader's and those they could walk into, each with what's still to start of it in
  -- the next nine days: the page says its picks once, and knows which is the week's sheet. once: over one turn, a week or a game. came: who's in it for
  -- itself, not by a winner tapped (types.ts Player).
  SELECT l.id, l.season_id, mine, COALESCE(l.first = l.last, false) AS once,
         (SELECT json_agg(m.user_id) FROM leagues g CROSS JOIN LATERAL jsonb_array_elements(g.state->'players') p JOIN league_memberships m ON m.league_id = g.id AND m.player_id = p->>'id'
           WHERE g.id = l.id AND p ? 'came') AS came,
         (SELECT COALESCE(json_agg(DISTINCT e.event_id), '[]') FROM season_events e WHERE e.season_id = l.season_id AND e.league = $2 AND e.episode >= l.first AND (l.last IS NULL OR e.episode <= l.last)
             AND e.starts_at BETWEEN $4::timestamptz AND $4::timestamptz + interval '9 days') AS games
    FROM l CROSS JOIN LATERAL (SELECT EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id AND m.user_id = $3) AS mine) x
   WHERE $5::date IS NULL AND l."archivedAt" IS NULL AND ${JUST_PICKS} AND (mine OR (l."allowLateJoiners" IS DISTINCT FROM 'false' AND l."joinMode" IS DISTINCT FROM 'ask'))
), games AS (
  SELECT DISTINCT ON (e.event_id) e.event_id, COALESCE(f.starts_at, e.starts_at) AS at, f.state, COALESCE(f.final, false) AS final, f.called, COALESCE(f.teams, e.teams) AS sides, f.odds->>'details' AS line
    FROM season_events e LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
   WHERE e.league = $2 AND e.event_id IN (SELECT event_id FROM picks UNION SELECT event_id FROM slate UNION SELECT g FROM near, json_array_elements_text(games) g)
   ORDER BY e.event_id, f.final DESC NULLS LAST, e.starts_at DESC
)
SELECT EXISTS (SELECT 1 FROM me) AS here,
  (SELECT json_agg(json_build_object('id', u.id, 'name', left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15)))
     FROM "user" u WHERE u.id IN (SELECT user_id FROM picks) OR (u.id = $3 AND EXISTS (SELECT 1 FROM me))) AS people,
  -- By person: [game, side, whether the question took a draw], since a season of twelve people is thousands of them.
  (SELECT json_object_agg(user_id, theirs) FROM (SELECT user_id, json_agg(json_build_array(event_id, side, draws)) AS theirs FROM picks GROUP BY 1) x) AS picks,
  -- A side's name, letters and place only for the round that's opened: a season's games are a line each.
  (SELECT json_agg(json_build_object('id', event_id, 'at', at, 'state', state, 'final', final, 'called', called, 'line', CASE WHEN $5::date IS NOT NULL OR $6 THEN line END,
      'sides', (SELECT json_agg(CASE WHEN at BETWEEN $5::date - interval '1 day' AND $5::date + interval '9 days'
                  THEN json_build_object('id', t->>'id', 'score', t->'score', 'winner', t->'winner', 'name', t->>'name', 'abbreviation', t->>'abbreviation', 'home', t->'home')
                  WHEN $6 THEN json_build_object('id', t->>'id', 'score', t->'score', 'winner', t->'winner', 'abbreviation', t->>'abbreviation')
                  ELSE json_build_object('id', t->>'id', 'score', t->'score', 'winner', t->'winner') END) FROM jsonb_array_elements(sides) t))) FROM games) AS games,
  CASE WHEN EXISTS (SELECT 1 FROM sports_slates x WHERE x.league = $2) THEN (SELECT COALESCE(json_agg(event_id), '[]') FROM slate) END AS slate,
  (SELECT json_agg(json_build_object('id', id, 'season', season_id, 'name', name, 'type', type, 'who', COALESCE(who, '[]'), 'games', games, 'first', first, 'last', last) ORDER BY last, name) FROM near) AS ours,
  (SELECT json_agg(DISTINCT last) FROM other) AS lasts,
  -- Whose team is whose: the one they've said is theirs, else the only one they follow here.
  (SELECT json_object_agg(user_id, teams) FROM (SELECT f.user_id, COALESCE(json_agg(f.team_id) FILTER (WHERE f.my_team), CASE count(*) WHEN 1 THEN json_agg(f.team_id) END) AS teams
     FROM team_follows f WHERE $6::boolean AND f.league = $2 AND f.user_id IN (SELECT user_id FROM picks) GROUP BY 1) x) AS own,
  (SELECT json_agg(json_build_object('id', id, 'season', season_id, 'mine', mine, 'once', once, 'games', games, 'came', came)) FROM plain) AS plain,
  json_build_object(
    'hides', ${scoresWait("$3", "$2", "NULL")},
    'own', ${ownSwitches("$3")},
    'shown', (SELECT COALESCE(json_agg(DISTINCT event_id), '[]') FROM sports_shown WHERE user_id = $3 AND shown_at > $4::timestamptz - interval '60 days'),
    'taped', (SELECT COALESCE(json_agg(game_id), '[]') FROM sports_recordings WHERE user_id = $3),
    'behind', (SELECT COALESCE(json_agg(game_id), '[]') FROM sports_places WHERE user_id = $3 AND place->>'mode' = 'synced' AND updated_at > $4::timestamptz - interval '3 days')) AS reader`;

// The league's season today, kept two minutes as its hold window is (held.ts): worked out from a calendar ESPN's asked for once a day.
const KEEP_MS = 2 * 60_000;
const kept = new Map<string, { at: number; day: string; lnow: LeagueNow }>();
async function today(league: string, now: number, o: PicksOpts): Promise<LeagueNow | null> {
  const [key, day] = [`${o.tag ?? ""}|${league}`, eastDay(now)];
  const had = kept.get(key);
  if (had && had.day === day && Math.abs(now - had.at) < KEEP_MS) return had.lnow;
  const lnow = await leagueNow(league, { providers: o.providers, now: new Date(now) });
  if (lnow) kept.set(key, { at: now, day, lnow });
  return lnow;
}

/** Everything one answer needs, or null for somebody who isn't on this couch. */
async function read(readerId: string, couchId: string, league: string, day: string | null, o: PicksOpts, season = false) {
  const now = o.now ?? Date.now();
  const [{ rows }, lnow, windows] = await Promise.all([
    (o.db ?? pool).query(SQL, [couchId, league, readerId, new Date(now).toISOString(), day, season]),
    today(league, now, o).catch((e) => (console.error(`[couch picks] ${league}'s calendar:`, e), null)),
    // Not read: every begun game is held (hide.ts), the safe side.
    holdWindows([league], { providers: o.providers, tag: o.tag, now }).catch(() => ({}) as Record<string, string>),
  ]);
  const r = rows[0];
  if (!r?.here) return null;
  const picks = Object.entries((r.picks ?? {}) as Record<string, [string, string | null, boolean][]>).flatMap(([who, theirs]) => theirs.map(([game, side, draws]) => ({ who, game, side, draws })));
  const raw: RawPicks = { people: r.people ?? [], picks, games: (r.games ?? []).map((g: { sides: unknown }) => ({ ...g, sides: g.sides ?? [] })), slate: r.slate ?? null, reader: { ...r.reader, switches: { hides: r.reader.hides, own: ownOf(r.reader.own) } }, ours: r.ours ?? [], lasts: r.lasts ?? [], plain: r.plain ?? [], own: r.own ?? {} };
  return { raw, ctx: { league, now, me: readerId, lnow, windowFrom: windows[league] ? Date.parse(windows[league]) : null } };
}

/** The table, for somebody on the couch; null for anybody else. */
export async function couchTable(readerId: string, couchId: string, league: string, o: PicksOpts = {}): Promise<CouchTable | null> {
  const x = await read(readerId, couchId, league, null, o);
  return x && tableOf(x.raw, x.ctx);
}

/** How often each of us is right, for somebody on the couch; null for anybody else. */
export async function couchSeason(readerId: string, couchId: string, league: string, o: PicksOpts = {}): Promise<SeasonPicks | null> {
  const x = await read(readerId, couchId, league, null, o, true);
  return x && seasonOf(x.raw, x.ctx);
}

/** One round, for somebody on the couch: undefined for anybody else, null where the league has none by that day. */
export async function couchRound(readerId: string, couchId: string, league: string, day: string, o: PicksOpts = {}): Promise<CouchRound | null | undefined> {
  const x = await read(readerId, couchId, league, day, o);
  return x ? roundOf(x.raw, x.ctx, day) : undefined;
}
