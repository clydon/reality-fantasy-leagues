import { easternDay } from "@/lib/game/tv-listings";
import { slugOf } from "@/lib/game/listing";
import { eventWord, factsOf, leagueName, matchupKey, matchupName, matchupStatus, pickMatchup, type MatchupAsk } from "@/lib/sports/matchup";
import { TeamSport, sportOf } from "@/lib/sports";
import { pool } from "../db";
import { castFromEvents, refreshRosters } from "./cast";
import { sportsProviders } from "./index";
import { saveFinals } from "./finals";
import { fillLater } from "./season";
import { syncSlates } from "./slate";
import { growTeamSeasons } from "./team-season";
import { SportsUnavailable, type LeagueName, type SportsEvent, type SportsProvider } from "./types";

// Games straight from a team's schedule, as a season of their own (docs/PLAN-start-a-game-gpt.md track L, L1 part 3;
// db/migrations/0300). A matchup (one game, a series, a team's next few: src/lib/sports/matchup.ts picks them) is a season of
// its league's show ("NBA", made once: shows.sports_league), keyed by its games (sports_matchups.key), so everyone who asks
// for the same games shares it. Its episodes are the games, each linked to its event at once (season_events, with
// sports_links saying so, so the daily job's linking leaves it be); its people are the teams' rosters (cast.ts, after the
// answer); its stats the games' box scores (stats.ts), as for any linked season.
//
// Each game's facts are kept per event (sports_events), shared by every season that links it: its sides and, once it's over,
// its final; its line before it (the over/under's default), from the day's scoreboard while it's still to play and kept once it
// starts, or for a game seen only after, from its summary. Made here for a matchup's games, and by the daily listings job
// (refreshSportsEvents) for every linked game from three days back to a week ahead; a team game's counts once it's final (L3
// part 1: finals.ts). ESPN is asked as little as can be: a
// team's schedule, a scoreboard per day with a game still to play, a summary per finished game with no line yet, all cached
// (cache.ts); never ChatGPT.

type Queryable = { query: typeof pool.query };

/** Days of scoreboards one refresh reads, at most. */
const MAX_DAYS = 40;
/** A game's line is looked for once it's this close (books post them a day to a week ahead); the daily job looks as it nears. */
const WEEK_MS = 8 * 86_400_000;
/** L3 part 3b: the most linked games a run looks up on a team's schedule when their day's scoreboard hasn't got them (moved). */
const MAX_MOVED = 10;

export interface Matchup {
  seasonId: string;
  /** Made just now (else someone had asked for these games before). */
  made: boolean;
  name: string;
  /** Its games, by the provider's ids, in order (episode 1 first). */
  games: string[];
}

/**
 * The games `ask` means from `team`'s schedule in `league`, made (or found) as their matchup's season. Null when the provider
 * has no such team or nothing fits. `season` and `type` pick the schedule (the provider's year and stage; else now's). `prefix`
 * keeps a check's rows apart ("zt-"); `cast: false` leaves the people for later; `providers` and `now` are for checks.
 */
export async function makeMatchup(opts: {
  league: string;
  team: string;
  ask: MatchupAsk;
  season?: number;
  type?: number;
  userId?: string | null;
  providers?: SportsProvider[];
  now?: Date;
  prefix?: string;
  cast?: boolean;
}): Promise<Matchup | null> {
  const providers = opts.providers ?? sportsProviders();
  for (const p of providers) {
    const schedule = await p.schedule(opts.league, opts.team, { season: opts.season, type: opts.type });
    if (!schedule) continue;
    const games = pickMatchup(opts.team, schedule, opts.ask) as SportsEvent[];
    if (!games.length) return null;
    return matchupSeason(p, opts.league, games, { ...opts, providers, name: matchupName(games, opts.team) });
  }
  return null;
}

/**
 * These games' season: the one already made for them (by their key), else a new season of the league's show with an episode
 * per game, each linked to its event; their facts kept either way. `name` names a new one (matchupName's, by default). `key`
 * keys it otherwise than by its games (L7: a team's season, matchup.ts seasonKey). `pastLines: false` leaves a game already
 * played without its line (L7: a team's season added mid-season, whose played games nobody can answer for, never asks a
 * summary each).
 */
export async function matchupSeason(
  provider: SportsProvider,
  league: string,
  games: SportsEvent[],
  opts: { name?: string; key?: string; pastLines?: boolean; userId?: string | null; providers?: SportsProvider[]; now?: Date; prefix?: string; cast?: boolean; regularThrough?: number | null } = {}
): Promise<Matchup> {
  const now = opts.now ?? new Date();
  const sorted = [...games].sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
  const ids = sorted.map((g) => g.id);
  const key = `${opts.prefix ?? ""}${opts.key ?? matchupKey(provider.id, league, ids)}`;
  // Their lines first (outside the transaction: these may ask the provider), and the league's name a day's scoreboard gave.
  const lined = await withOdds(provider, league, sorted, now.getTime(), pool, opts.pastLines !== false);
  await storeEvents(provider.id, league, lined);
  // Found: its games as made (a team's season keyed by the team keeps the games listed when it was made).
  const found = await pool.query("SELECT m.season_id, m.events, ss.name FROM sports_matchups m JOIN show_seasons ss ON ss.id = m.season_id WHERE m.key = $1", [key]);
  if (found.rows[0]) return { seasonId: found.rows[0].season_id, made: false, name: found.rows[0].name ?? "", games: found.rows[0].events };

  const name = (opts.name ?? matchupName(sorted)).slice(0, 120);
  const c = await pool.connect();
  let seasonId: string;
  try {
    await c.query("BEGIN");
    const showId = await leagueShow(c, provider.id, league, opts.prefix ?? "", opts.userId ?? null, lined.map((g) => g.leagueName).find(Boolean) ?? null);
    await c.query("SELECT id FROM shows WHERE id = $1 FOR UPDATE", [showId]);
    const { rows: n } = await c.query("SELECT COALESCE(max(season_number), 0) + 1 AS n FROM show_seasons WHERE show_id = $1", [showId]);
    const dates = sorted.map((g) => g.at).filter((x): x is string => !!x);
    // As many episodes as games (Home's week never invents one after the last: schedule.ts), each the sport's usual length.
    const { rows: s } = await c.query(
      `INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, finale_date, episode_count) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [showId, n[0].n, name, matchupStatus(sorted, now.getTime()), dates[0] ? easternDay(new Date(dates[0])) : null, dates.length ? easternDay(new Date(dates[dates.length - 1])) : null, sorted.length]
    );
    seasonId = s[0].id as string;
    const runtime = sportOf(league)?.runtime ?? null;
    // Every episode and its link at once (a team's season is up to 200 games).
    const rows = sorted.map((g, i) => {
      const sides = g.competitors.map((x) => x.team).filter((t) => !!t);
      return { n: i + 1, at: g.at, title: g.name.slice(0, 200) || null, note: g.note?.slice(0, 200) ?? null, id: g.id, teams: sides.length >= 2 ? sides.map((t) => ({ id: t!.id, name: t!.name })) : null };
    });
    await c.query(
      `INSERT INTO season_episodes (season_id, number, air_at, title, note, source, runtime_min)
       SELECT $1, r.n, r.at, r.title, r.note, 'listing', $3 FROM jsonb_to_recordset($2::jsonb) AS r(n int, at timestamptz, title text, note text)`,
      [seasonId, JSON.stringify(rows), runtime]
    );
    await c.query(
      `INSERT INTO season_events (season_id, episode, provider, league, event_id, part, name, starts_at, teams)
       SELECT $1, r.n, $2, $3, r.id, NULL, r.title, r.at, r.teams FROM jsonb_to_recordset($4::jsonb) AS r(n int, at timestamptz, title text, id text, teams jsonb)`,
      [seasonId, provider.id, league, JSON.stringify(rows)]
    );
    // Every episode linked already: the daily job's linking (season.ts) has nothing to look for (it looks only at seasons with
    // an episode still to link); its next look, a month after the last game, is only for show.
    const last = dates.length ? Date.parse(dates[dates.length - 1]) : now.getTime();
    await c.query(`INSERT INTO sports_links (season_id, provider, league, linked, message, checked_at, next_at) VALUES ($1, $2, $3, $4, NULL, now(), $5)`, [seasonId, provider.id, league, sorted.length, new Date(last + 30 * 86_400_000)]);
    const { rowCount } = await c.query(
      // Step 2.7: a team's season keeps where its regular season ends, and takes its playoff games after it (team-season.ts).
      `INSERT INTO sports_matchups (season_id, provider, league, events, key, made_by, regular_through) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (key) DO NOTHING`,
      [seasonId, provider.id, league, ids, key, opts.userId ?? null, opts.regularThrough ?? null]
    );
    if (!rowCount) {
      // Someone asked for the same games a moment ago: theirs.
      await c.query("ROLLBACK");
      const again = await pool.query("SELECT m.season_id, m.events, ss.name FROM sports_matchups m JOIN show_seasons ss ON ss.id = m.season_id WHERE m.key = $1", [key]);
      return { seasonId: again.rows[0].season_id, made: false, name: again.rows[0].name ?? "", games: again.rows[0].events };
    }
    await c.query("COMMIT");
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
  // Its people: the teams' rosters, after the answer (or now, outside a request).
  if (opts.cast !== false) await fillLater(seasonId, () => castFromEvents(seasonId, { providers: opts.providers, held: true }), opts.userId ?? null);
  return { seasonId, made: true, name, games: ids };
}

/** The league's show (made once, "Not a game yet" until someone makes it one, as a show added from its listing is): a matchup's
 *  and a slate's (L8). */
export async function leagueShow(db: Queryable, provider: string, league: string, prefix: string, userId: string | null, named: LeagueName | null): Promise<string> {
  const tag = `${prefix}${provider}:${league}`;
  const { rows } = await db.query("SELECT id FROM shows WHERE sports_league = $1", [tag]);
  if (rows[0]) return rows[0].id as string;
  const name = leagueName(league, named);
  const base = `${prefix}${slugOf(name)}`;
  const { rows: taken } = await db.query("SELECT slug FROM shows WHERE slug = $1 OR slug LIKE $2", [base, `${base}-%`]);
  const slugs = new Set(taken.map((r) => r.slug as string));
  let slug = base;
  let n = 2;
  for (; slugs.has(slug); n++) slug = `${base}-${n}`;
  // Its episode word: a game, else a tour's tournament or a series' race (eventWord: "Tournament", never "Game 1" for the US Open).
  // Two leagues of one name added at once can both choose the same free slug: the one that loses it takes the next (a few tries).
  for (let tries = 0; tries < 5; tries++) {
    const { rows: made } = await db.query(
      `INSERT INTO shows (slug, name, castaway_term, tribe_term, episode_term, kind, created_by, set_up_at, sports_league)
       VALUES ($1, $2, 'Player', 'Team', $5, 'sport', $3, NULL, $4) ON CONFLICT DO NOTHING RETURNING id`,
      [slug, name, userId, tag, eventWord(league) ?? "Game"]
    );
    if (made[0]) return made[0].id as string;
    const { rows: again } = await db.query("SELECT id FROM shows WHERE sports_league = $1", [tag]);
    if (again[0]) return again[0].id as string;
    slug = `${base}-${n++}`;
  }
  throw new Error(`Couldn't make the show for ${league}`);
}

/**
 * The games with their lines, as far as the provider has them: a game still to play within the week from its day's scoreboard
 * (the schedule has none; a game further off has none posted yet, and the daily job looks once it's within the week), a finished
 * one from its summary (ESPN's pickcenter: the box score stats.ts reads, cached for good), skipped for a game whose line is
 * already kept (`past` false: never a finished one's). A line is only a default: the provider not answering leaves it out, never
 * the game.
 */
async function withOdds(p: SportsProvider, league: string, games: SportsEvent[], now: number, db: Queryable = pool, past = true): Promise<SportsEvent[]> {
  const { rows } = await db.query("SELECT event_id FROM sports_events WHERE provider = $1 AND league = $2 AND event_id = ANY($3::text[]) AND odds IS NOT NULL", [p.id, league, games.map((g) => g.id)]);
  const have = new Set(rows.map((r) => r.event_id as string));
  const out: SportsEvent[] = [];
  for (let g of games) {
    let odds = g.odds;
    try {
      if (odds || have.has(g.id) || !g.at) odds = g.odds;
      else if (g.state === "pre" && Date.parse(g.at) <= now + WEEK_MS) {
        const day = (await p.eventsOn(league, easternDay(new Date(g.at)))).find((e) => e.id === g.id);
        odds = day?.odds ?? null;
        // The day's scoreboard names the league too (a team's schedule, in most sports, doesn't).
        if (!g.leagueName && day?.leagueName) g = { ...g, leagueName: day.leagueName };
      }
      // A team game's (a field's or a card's event has no summary, nor a line).
      else if (past && g.final && g.competitors.some((c) => c.team)) odds = (await p.boxScore(league, g.id))?.odds ?? null;
    } catch (e) {
      if (!(e instanceof SportsUnavailable)) throw e;
    }
    out.push(odds === g.odds ? g : { ...g, odds });
  }
  return out;
}

/**
 * Keep these events' facts (sports_events): their sides and state, their final once they're over (never changed after), and
 * their line: taken while the game is still to play, and after only when none was kept. A line whose numbers haven't moved stays
 * as it was kept: ESPN calls the one book "DraftKings" one hour and "Draft Kings" the next, on every game at once, and each change
 * had every season with a game that week make all its cards again (BACKLOG 742).
 */
export async function storeEvents(provider: string, league: string, events: SportsEvent[], db: Queryable = pool): Promise<number> {
  if (!events.length) return 0;
  const rows = events.map((e) => {
    const f = factsOf(e);
    return { event_id: f.event, name: f.name.slice(0, 200) || null, starts_at: f.startsAt, state: f.state, final: f.final, called: f.called, teams: f.sides, odds: f.odds };
  });
  const { rowCount } = await db.query(
    `INSERT INTO sports_events (provider, league, event_id, name, starts_at, state, teams, final, final_at, odds, odds_at, called)
     SELECT $1, $2, x.event_id, x.name, x.starts_at, x.state, x.teams, x.final, CASE WHEN x.final THEN now() END, x.odds, CASE WHEN x.odds IS NOT NULL THEN now() END, x.called
       FROM jsonb_to_recordset($3::jsonb) AS x(event_id TEXT, name TEXT, starts_at TIMESTAMPTZ, state TEXT, teams JSONB, final BOOLEAN, odds JSONB, called TEXT)
     ON CONFLICT (provider, league, event_id) DO UPDATE SET
       name = EXCLUDED.name,
       starts_at = EXCLUDED.starts_at,
       state = CASE WHEN sports_events.final THEN sports_events.state ELSE EXCLUDED.state END,
       called = CASE WHEN sports_events.final THEN sports_events.called ELSE EXCLUDED.called END,
       teams = CASE WHEN sports_events.final THEN sports_events.teams ELSE EXCLUDED.teams END,
       final = sports_events.final OR EXCLUDED.final,
       final_at = COALESCE(sports_events.final_at, EXCLUDED.final_at),
       odds = CASE WHEN EXCLUDED.odds IS NOT NULL AND (EXCLUDED.state = 'pre' OR sports_events.odds IS NULL) AND EXCLUDED.odds - 'provider' IS DISTINCT FROM sports_events.odds - 'provider' THEN EXCLUDED.odds ELSE sports_events.odds END,
       odds_at = CASE WHEN EXCLUDED.odds IS NOT NULL AND (EXCLUDED.state = 'pre' OR sports_events.odds IS NULL) THEN EXCLUDED.odds_at ELSE sports_events.odds_at END,
       updated_at = now()`,
    [provider, league, JSON.stringify(rows)]
  );
  return rowCount ?? 0;
}

/**
 * The daily listings job's part: every linked game (a matchup's or a TV listing's) from three days back to a week ahead that
 * isn't final yet, read from its day's scoreboard (one per league and day, cached) and kept (storeEvents); then each matchup
 * season's status from its games. A field's or a card's event (golf's tournament, a race weekend, a tennis event, a fight card:
 * L3 part 3) in a league the app reads, from its first day's scoreboard, as stats.ts reads them, for 16 days from its start (a
 * Grand Slam's fortnight), so its final is kept too. `only` (a check's seasons) looks at just those games.
 * L3 part 3b: a game still being played (suspended, to be finished later as the same game) is read for 30 days from its start; a
 * team game its day's scoreboard hasn't got (moved to another day: the same event, ESPN's "Rescheduled from Sep. 26") is looked up
 * on its first side's schedule (movedGames), its new start kept with it and on its links.
 */
/**
 * Each sports season's status from its games (the hourly job, refreshSportsEvents): airing once one has begun, completed once every
 * one is final (a team's season that grows, once its team is out), else upcoming. `only`: just these seasons (a check's world, so it
 * reads a season as production would an hour after kickoff).
 */
export async function seasonStatuses(now: Date, only: string[] | null = null, db: Queryable = pool): Promise<void> {
  await db.query(
    `UPDATE show_seasons ss SET status = x.status, updated_at = now()
       FROM (SELECT m.season_id,
                    -- Step 2.7: a team's season that grows is completed only once its team is out (team-season.ts: ended_at).
                    CASE WHEN bool_and(COALESCE(f.state = 'post', false)) AND (m.regular_through IS NULL OR m.ended_at IS NOT NULL) THEN 'completed'
                         WHEN bool_or(f.state IN ('in', 'post') OR e.starts_at <= $1) THEN 'airing' ELSE 'upcoming' END AS status
               FROM sports_matchups m JOIN season_events e ON e.season_id = m.season_id
               LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
              WHERE $2::uuid[] IS NULL OR m.season_id = ANY($2::uuid[])
              GROUP BY m.season_id, m.regular_through, m.ended_at) x
      WHERE ss.id = x.season_id AND ss.status IS DISTINCT FROM x.status`,
    [now, only]
  );
}

export async function refreshSportsEvents(opts: { providers?: SportsProvider[]; now?: Date; only?: string[] } = {}): Promise<{ days: number; stored: number; finals: number; corrected: number; errors: string[]; moved: string[] }> {
  const now = opts.now ?? new Date();
  const providers = opts.providers ?? sportsProviders();
  const errors: string[] = [];
  // What each step moved (0480's versions), for the job's log: a season moved is every card on it made again at the next look, and which step did
  // it every hour is what no copy of the database showed (BACKLOG 742).
  const moved: string[] = [];
  let was = new Map<string, string>();
  const versions = async () => new Map((await pool.query<{ id: string; v: string }>("SELECT season_id::text AS id, v::text AS v FROM season_versions UNION ALL SELECT league_id::text, v::text FROM league_versions")).rows.map((r) => [r.id, r.v] as const));
  const after = async (step: string) => {
    try {
      const is = await versions();
      const n = [...is].filter(([id, v]) => was.get(id) !== v).length;
      if (n) moved.push(`${step} ${n}`);
      was = is;
    } catch {
      // Only for the log: the job goes on without it.
    }
  };
  was = await versions().catch(() => new Map());
  // L8: each slate's games near now linked first (a makeup, a moved game), so their facts are kept below in the same run.
  try {
    errors.push(...(await syncSlates({ providers, now, only: opts.only })).errors);
  } catch (e) {
    errors.push(`slates: ${(e as Error).message.slice(0, 160)}`);
  }
  await after("slates");
  // Step 2.7: each team's season still running, its playoff games linked as they're set, and its end once the team is out.
  try {
    errors.push(...(await growTeamSeasons({ providers, now, only: opts.only })).errors);
  } catch (e) {
    errors.push(`team seasons: ${(e as Error).message.slice(0, 160)}`);
  }
  await after("team seasons");
  // Step 1.4: every sports season's people refilled once a day (signings, trades), anyone new into its games.
  try {
    errors.push(...(await refreshRosters({ providers, now, only: opts.only })).errors);
  } catch (e) {
    errors.push(`rosters: ${(e as Error).message.slice(0, 160)}`);
  }
  await after("rosters");
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (e.provider, e.league, e.event_id) e.provider, e.league, e.event_id, e.starts_at, e.teams IS NOT NULL AS linked, e.teams->0->>'id' AS side
       FROM season_events e
       LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
      WHERE e.starts_at IS NOT NULL AND (f.event_id IS NULL OR NOT f.final)
        AND e.starts_at BETWEEN $1::timestamptz - CASE WHEN f.state = 'in' THEN interval '30 days' WHEN e.teams IS NOT NULL THEN interval '3 days' ELSE interval '16 days' END AND $1::timestamptz + interval '8 days'
        AND ($2::uuid[] IS NULL OR e.season_id = ANY($2::uuid[]))`,
    [now, opts.only ?? null]
  );
  const sideOf = new Map(rows.filter((r) => r.side).map((r) => [`${r.provider}|${r.league}|${r.event_id}`, String(r.side)]));
  const missing: { provider: string; league: string; id: string; side: string }[] = [];
  const days = new Map<string, { provider: string; league: string; day: string; ids: Set<string> }>();
  for (const r of rows) {
    // A link without teams: a field's or a card's event the app reads (a team game's has its teams; anything else isn't read).
    if (!r.linked) {
      const sport = sportOf(r.league as string);
      if (!sport || sport instanceof TeamSport) continue;
    }
    const day = easternDay(r.starts_at as Date);
    const k = `${r.provider}|${r.league}|${day}`;
    if (!days.has(k)) days.set(k, { provider: r.provider, league: r.league, day, ids: new Set() });
    days.get(k)!.ids.add(r.event_id as string);
  }
  let stored = 0;
  // The days past first (their finals), then today's and on.
  for (const d of [...days.values()].sort((a, b) => a.day.localeCompare(b.day)).slice(0, MAX_DAYS)) {
    const p = providers.find((x) => x.id === d.provider);
    if (!p) continue;
    try {
      const events = (await p.eventsOn(d.league, d.day)).filter((e) => d.ids.has(e.id));
      // A game first seen after it started has no line on the scoreboard: its summary's, as a matchup's maker takes it.
      stored += await storeEvents(p.id, d.league, await withOdds(p, d.league, events, now.getTime()));
      // L3 part 3b: a team game not on its day's scoreboard (moved), looked up below.
      const seen = new Set(events.map((e) => e.id));
      for (const id of d.ids) {
        const side = sideOf.get(`${d.provider}|${d.league}|${id}`);
        if (!seen.has(id) && side) missing.push({ provider: d.provider, league: d.league, id, side });
      }
    } catch (e) {
      errors.push(`${d.league} ${d.day}: ${(e as Error).message.slice(0, 160)}`);
    }
  }
  try {
    stored += await movedGames(providers, missing.slice(0, MAX_MOVED), now);
  } catch (e) {
    errors.push(`moved: ${(e as Error).message.slice(0, 160)}`);
  }
  await after("games");
  await seasonStatuses(now);
  await after("statuses");
  // L3 parts 1 and 3: the games and events just final, their counts saved with them (finals.ts).
  // Step 1.2: and kept finals read again, a changed one (a correction) kept anew.
  let finals = 0;
  let corrected = 0;
  try {
    const f = await saveFinals({ providers, now, seasons: opts.only });
    finals = f.saved;
    corrected = f.corrected;
    errors.push(...f.errors);
  } catch (e) {
    errors.push(`finals: ${(e as Error).message.slice(0, 160)}`);
  }
  await after("finals");
  // Lane 6 (BACKLOG 590 (a)): a game of picks told at its last final, once graded (game-pushes.ts: loaded here, as it reads whole
  // games, so a check that loads this module for its matchups never loads the game engine's reads).
  try {
    const { pushCallsSettled, pushSportsFinals, pushSquaresPays, pushWaited } = await import("./game-pushes");
    // By the time it is now, not when the run began: the finals it's just kept are later than that, and waited for the next run, an hour on
    // (Texans at Eagles, 2026-12-24: a final kept half a minute after it ended told nobody).
    await pushSportsFinals({ now: opts.now ?? new Date(), providers });
    // Finals kept from someone behind on them, the next morning (lane 6 part 65).
    await pushWaited({ now });
    // And Squares' pays while a game is on, to a winner who sees the score (lane 6 part 15).
    await pushSquaresPays({ now, providers });
    // And a call on one game that came true before its final, to who made it and sees the score (lane 6 part 40).
    await pushCallsSettled({ now, providers });
  } catch (e) {
    errors.push(`final pushes: ${(e as Error).message.slice(0, 160)}`);
  }
  // The next week of a game whose last one is over, made now: what the reminders below and Home read (sport-pace-clock.ts).
  try {
    const { openNextWeeks } = await import("../sport-pace-clock");
    await openNextWeeks(opts.only);
  } catch (e) {
    errors.push(`next weeks: ${(e as Error).message.slice(0, 160)}`);
  }
  // And before the locks: a week's picks open, a pick left, a Call it due (pick-pushes.ts: loaded here for the same reason).
  try {
    const { pushSportsPicks } = await import("./pick-pushes");
    await pushSportsPicks({ now, providers });
  } catch (e) {
    errors.push(`pick pushes: ${(e as Error).message.slice(0, 160)}`);
  }
  // And a lineup that needs you before its next lock (lineup-pushes.ts, lane 6 part 56: an empty slot, a bye, a starter ruled out).
  try {
    const { pushSportsLineups } = await import("./lineup-pushes");
    await pushSportsLineups({ now });
  } catch (e) {
    errors.push(`lineup pushes: ${(e as Error).message.slice(0, 160)}`);
  }
  await after("pushes");
  return { days: Math.min(days.size, MAX_DAYS), stored, finals, corrected, errors, moved };
}

/**
 * L3 part 3b: linked team games their day's scoreboard hasn't got, each looked up on its first side's schedule (cached: one call a
 * team, its games now), as a moved game keeps its event id (ESPN's 2026: BAL at NYY moved from Sept 26 to Sept 25, "Rescheduled
 * from Sep. 26"). One found is kept with its new start (storeEvents) and its links' start moved with it: a matchup's or a slate's
 * (season_events.starts_at, read by the locks and the questions), and a matchup's episode's air time (a game an episode); a slate's
 * sync moves it to its new day's episode once that day is read (syncSlate), and a TV listing's links are its listing's. One the
 * schedule hasn't got either is left as it is (gone from ESPN). Returns how many were kept.
 */
async function movedGames(providers: SportsProvider[], missing: { provider: string; league: string; id: string; side: string }[], now: Date): Promise<number> {
  let kept = 0;
  const schedules = new Map<string, Promise<SportsEvent[] | null>>();
  for (const m of missing) {
    const p = providers.find((x) => x.id === m.provider);
    if (!p) continue;
    const k = `${m.provider}|${m.league}|${m.side}`;
    if (!schedules.has(k)) schedules.set(k, p.schedule(m.league, m.side).catch((e) => (e instanceof SportsUnavailable ? null : Promise.reject(e))));
    const found = (await schedules.get(k))?.find((e) => e.id === m.id);
    if (!found?.at) continue;
    kept += await storeEvents(p.id, m.league, await withOdds(p, m.league, [found], now.getTime()));
    await pool.query(
      `UPDATE season_events e SET starts_at = $4
        WHERE e.provider = $1 AND e.league = $2 AND e.event_id = $3 AND e.starts_at IS DISTINCT FROM $4::timestamptz
          AND (EXISTS (SELECT 1 FROM sports_matchups m WHERE m.season_id = e.season_id) OR EXISTS (SELECT 1 FROM sports_slates s WHERE s.season_id = e.season_id))`,
      [m.provider, m.league, m.id, found.at]
    );
    await pool.query(
      `UPDATE season_episodes ep SET air_at = $4, updated_at = now()
         FROM season_events e JOIN sports_matchups m ON m.season_id = e.season_id
        WHERE e.provider = $1 AND e.league = $2 AND e.event_id = $3 AND ep.season_id = e.season_id AND ep.number = e.episode AND ep.air_at IS DISTINCT FROM $4::timestamptz`,
      [m.provider, m.league, m.id, found.at]
    );
  }
  return kept;
}
