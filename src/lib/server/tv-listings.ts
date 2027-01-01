import { ensureSeasonRulebook, freshenUnstarted } from "@db/rulebooks.js";
import { hitOf, kindOf, pickSeason, sameShow, seasonStatus, type TvSeason } from "@/lib/game/listing";
import { easternDay, listingDays, scheduleRows, talkOf, weekListings, type AboutShow, type ListingRow, type ScheduleShow, type TrendingShow, type WeekListing } from "@/lib/game/tv-listings";
import { TREND, type Fame } from "@/lib/game/tv-picks";
import { listedSeason, termsOf } from "./add-show";
import { keepHours } from "./air-hours";
import { remindLibrary } from "./library/fresh";
import { sweepArt, type ArtSweep } from "./show-art";
import { pruneSportsCache } from "./sports/cache";
import { pruneLetters } from "./letters";
import { finishGone } from "./gone";
import { pruneLobbies } from "./guests";
import { forgetLines } from "./lobby-nights";
import { pruneVisitSteps } from "./steps";
import { pruneSignIns, pruneSteps } from "./visits";
import { refreshSportsEvents } from "./sports/matchup";
import { linkSportSeasons } from "./sports/season";
import { pool } from "./db";
import { clearOldThreads, loudest, redditOn } from "./reddit";
import { FRESH_DAYS, weighWeek } from "./tv-fame";
import { isTvmaze, ListingsUnavailable, scheduleDay, showListing, updatedShows, webScheduleDay } from "./listings";
import { awardsDaily } from "./awards";

// All of TV and the daily listings job (docs/PLAN-new-design.md step 11 part 2; docs/HOSTING.md). Once a day:
//   1. the week on TV: eight days of TVmaze's US schedule and streaming into tv_listings (the evening and drops, in English,
//      never the news: src/lib/game/tv-listings.ts), which Home's week reads through /api/listings/week;
//   2. listing seasons kept current: a season made from its listing reads its episodes again when TVmaze says its show
//      changed (/updates/shows), and its status moves on by date; a listed show's next season is made when the listings
//      announce it (dated), playing by last season's rulebook when the show is a game (ensureSeasonRulebook);
//   3. a show here with no listing is linked to one in the week's schedule with the same name (sameShow, one listing only):
//      a show someone added by name, whose empty first season then takes the listing's, or one an admin set up before the
//      listings came in, which only gains the link (as Add a show links it: add-show.ts showForListing), so Home's week knows it.
//   4. how well known each of the week's shows is, and what's trending, asked of TMDB (tv-fame.ts), for what Home puts first.
// Research's and an admin's rows are never written over (add-show.ts listedSeason). It runs at most once a day (an Eastern
// day), after the response of a bot clock call that ran no bot job (/api/cron/bot-research: the VM calls it at least every
// six hours, and that call has woken the database anyway), or by hand (/api/cron/listings). Its last run is app_settings
// 'listings'.

const KEY = "listings";
/** Shows read again in one run (a call each, and one per season read). */
const MAX_SHOWS = 40;
/** A finished season is still read for a fortnight after its finale (late corrections to its air times). */
const FINISHED_DAYS = 14;
/** Calls to TVmaze itself are spaced so a run stays under its limit (20 calls every 10 seconds). */
const GAP_MS = 700;

/** What a run writes. A run by an older one is due again, even on its day: 2 = rows say whether they're a competition
 *  (migration 0147), so the week's rows written before it are rewritten at the clock's next call, not the next day; 3 = the
 *  week's shows are weighed (tv_fame, 0533); 4 = an episode with a day and no hour is kept as that (0538). */
const RUN_V = 4;

export interface ListingsRun {
  /** The Eastern day it ran for. */
  day: string;
  /** RUN_V when it ran (none: 1). */
  v?: number;
  at: string;
  done: string | null;
  ok: boolean | null;
  how: "clock" | "hand" | "cron";
  /** Days read, and any TVmaze didn't answer for (their old rows are kept). */
  days?: number;
  failedDays?: string[];
  rows?: number;
  /** Shows TMDB knew, and how many are trending with something out lately (tv-fame.ts); none: there's no TMDB to ask, or it wasn't answering. */
  weighed?: { known: number; trending: number };
  /** Listing seasons whose status moved on by date. */
  statuses?: number;
  /** Shows TVmaze said changed that are listing shows here; seasons read again; seasons made. */
  updated?: number;
  seasons?: number;
  made?: number;
  /** Shows here with no listing, now linked to one by name. */
  linked?: number;
  /** When listing seasons were last kept current (carried from run to run until a run does it). */
  keptAt?: string;
  /** Shows and seasons given art, and cast photos found (show-art.ts sweepArt). */
  art?: ArtSweep;
  /** Sport seasons looked at, episodes linked to their games, and people filled in from them (sports/season.ts linkSportSeasons);
   *  linked games' finals and lines kept (sports/matchup.ts refreshSportsEvents: scoreboards read, games kept). */
  sports?: { seasons: number; linked: number; people: number; days?: number; games?: number };
  /** Whoever runs the site was told new shows are wanted, and why (library/fresh.ts). */
  library?: string;
  errors?: string[];
}

/** The last run (or the one running), or null when it has never run. */
export async function lastRun(): Promise<(ListingsRun & { updatedAt: string }) | null> {
  const { rows } = await pool.query("SELECT value, updated_at FROM app_settings WHERE key = $1", [KEY]);
  return rows[0] ? { ...(rows[0].value as ListingsRun), updatedAt: (rows[0].updated_at as Date).toISOString() } : null;
}

/** Whether today's run is still to do: none yet today (Eastern), the last by an older RUN_V, or the last failed (or
 *  stopped) over an hour ago. */
export async function listingsDue(now = new Date()): Promise<boolean> {
  const last = await lastRun();
  if (!last) return true;
  if (last.day !== easternDay(now) || (last.v ?? 1) < RUN_V) return true;
  return last.ok !== true && now.getTime() - Date.parse(last.updatedAt) > 3600_000;
}

/** Take the day's run (one at a time: a run that started under five minutes ago and hasn't finished holds it). */
async function claim(run: ListingsRun, force: boolean): Promise<boolean> {
  const { rows } = await pool.query(
    `INSERT INTO app_settings (key, value, updated_at) VALUES ($1, $2::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
      WHERE NOT (app_settings.value->>'done' IS NULL AND app_settings.updated_at > now() - interval '5 minutes')
        AND ($4 OR app_settings.value->>'day' IS DISTINCT FROM $3 OR COALESCE((app_settings.value->>'v')::int, 1) < $5
             OR (COALESCE(app_settings.value->>'ok', 'false') = 'false' AND app_settings.updated_at < now() - interval '1 hour'))
     RETURNING key`,
    [KEY, JSON.stringify(run), run.day, force, RUN_V]
  );
  return rows.length > 0;
}

function pacer(base: string) {
  if (!isTvmaze(base)) return async () => {};
  let last = 0;
  return async () => {
    const wait = last + GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
  };
}

/** The days read replace their rows; days gone by (before yesterday) go. */
async function writeRows(rows: ListingRow[], read: string[], keepFrom: string): Promise<number> {
  const one = [...new Map(rows.map((r) => [r.episodeId, r])).values()];
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("DELETE FROM tv_listings WHERE day = ANY($1::date[]) OR day < $2::date", [read, keepFrom]);
    if (one.length) {
      await c.query(
        `INSERT INTO tv_listings (episode_id, day, tvmaze_id, air_at, runtime_min, season, number, binge, name, type, network, country, weight, art_url, competition)
         SELECT "episodeId", day, "tvmazeId", "airAt", "runtimeMin", season, number, binge, name, type, network, country, weight, "artUrl", competition
           FROM jsonb_to_recordset($1::jsonb) AS r("episodeId" int, day date, "tvmazeId" int, "airAt" timestamptz, "runtimeMin" smallint, season int,
                number int, binge boolean, name text, type text, network text, country text, weight smallint, "artUrl" text, competition boolean)
         ON CONFLICT (episode_id) DO UPDATE SET day = EXCLUDED.day, tvmaze_id = EXCLUDED.tvmaze_id, air_at = EXCLUDED.air_at,
           runtime_min = EXCLUDED.runtime_min, season = EXCLUDED.season, number = EXCLUDED.number, binge = EXCLUDED.binge, name = EXCLUDED.name,
           type = EXCLUDED.type, network = EXCLUDED.network, country = EXCLUDED.country, weight = EXCLUDED.weight, art_url = EXCLUDED.art_url,
           competition = EXCLUDED.competition, fetched_at = now()`,
        [JSON.stringify(one)]
      );
    }
    await c.query("COMMIT");
    return one.length;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

/** Every season's status by its dates and episodes, as seasonStatus says (listing.ts): no TVmaze call. A status set on the desk holds
 *  over the dates (status_held_at, 0422) until Setup's "Back to its listing's dates". One with no listing only ever moves to finished, once its
 *  last episode has aired: nothing else closes it (Survivor 51 read "on now" a week after its finale). */
export async function statusesByDate(now: Date): Promise<number> {
  const status = `CASE WHEN premiere_date IS NULL OR premiere_date > $1::date THEN 'upcoming'
                       WHEN finale_date IS NOT NULL AND finale_date < $1::date THEN 'completed' ELSE 'airing' END`;
  const { rowCount } = await pool.query(
    `UPDATE show_seasons SET status = ${status}, updated_at = now() WHERE listing_id IS NOT NULL AND status_held_at IS NULL AND status IS DISTINCT FROM ${status}`,
    [now.toISOString().slice(0, 10)]
  );
  const { rows } = await pool.query<{ id: string; premiere: string | null; finale: string | null; last: Date }>(
    `SELECT ss.id, to_char(ss.premiere_date, 'YYYY-MM-DD') AS premiere, to_char(ss.finale_date, 'YYYY-MM-DD') AS finale, e.air_at AS last
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id JOIN season_episodes e ON e.season_id = ss.id AND e.number = ss.episode_count
      WHERE ss.status = 'airing' AND ss.status_held_at IS NULL AND s.kind IS DISTINCT FROM 'sport' AND e.air_at IS NOT NULL`
  );
  const over = rows.filter((r) => seasonStatus({ premiereDate: r.premiere, endDate: r.finale, lastAt: r.last }, now) === "completed").map((r) => r.id);
  if (over.length) await pool.query("UPDATE show_seasons SET status = 'completed', updated_at = now() WHERE id = ANY($1::uuid[])", [over]);
  return (rowCount ?? 0) + over.length;
}

type OurSeason = { id: string; number: number; listingId: number | null; status: string; finale: string | null };

/**
 * Listing shows TVmaze says changed since the last upkeep: their seasons still going read again, and a season the listings
 * announce made. Runs are once an Eastern day on the clock's six-hourly calls, so up to ~30 hours apart: TVmaze is asked for
 * the day's changes, or the week's when the last upkeep was longer ago, and only shows changed since then are read.
 */
async function keepSeasons(base: string, now: Date, pace: () => Promise<void>, run: ListingsRun) {
  const { rows: ours } = await pool.query(
    `SELECT s.id, s.tvmaze_id, s.set_up_at IS NOT NULL AS "setUp",
            json_agg(json_build_object('id', ss.id, 'number', ss.season_number, 'listingId', ss.listing_id, 'status', ss.status, 'finale', ss.finale_date)
                     ORDER BY ss.season_number) AS seasons
       FROM shows s JOIN show_seasons ss ON ss.show_id = s.id
      WHERE s.tvmaze_id IS NOT NULL AND s.archived = false
      GROUP BY s.id HAVING bool_or(ss.listing_id IS NOT NULL)`
  );
  run.updated = run.seasons = run.made = 0;
  if (!ours.length) {
    run.keptAt = now.toISOString();
    return;
  }
  const from = run.keptAt ? Date.parse(run.keptAt) - 3600_000 : null;
  await pace();
  const changed = await updatedShows(base, from != null && now.getTime() - from <= 24 * 3600_000 ? "day" : "week");
  const due = ours.filter((s) => changed.has(s.tvmaze_id) && (from == null || changed.get(s.tvmaze_id)! * 1000 >= from)).slice(0, MAX_SHOWS);
  run.updated = due.length;
  const since = new Date(now.getTime() - FINISHED_DAYS * 86_400_000).toISOString().slice(0, 10);
  for (const show of due) {
    await pace();
    const found = await showListing(show.tvmaze_id, base);
    if (!found) continue;
    const seasons = show.seasons as OurSeason[];
    for (const s of seasons) {
      if (s.listingId == null || (s.status === "completed" && (!s.finale || s.finale < since))) continue;
      const theirs = found.seasons.find((t) => t.id === s.listingId);
      if (!theirs) continue;
      await pace();
      await listedSeason(show.id, found.show, theirs, base, now, s.id);
      run.seasons++;
    }
    // Its seasons come from the listings (its newest was made from one): a dated season after it is made too.
    const newest = seasons[seasons.length - 1];
    if (newest.listingId == null) continue;
    // One that's announced with no date yet too, once the one before it is over: it's coming, and its page says so.
    const next = found.seasons
      .filter((t: TvSeason) => t.number > newest.number && (!!t.premiereDate || (t.number === newest.number + 1 && newest.status === "completed")))
      .sort((a, b) => a.number - b.number);
    for (const t of next) {
      await pace();
      const id = await listedSeason(show.id, found.show, t, base, now, null);
      // A game's next season plays by last season's rulebook (step 10 part 3), as the desk's New season does.
      if (show.setUp) await ensureSeasonRulebook(pool, id);
      run.made++;
    }
  }
  run.keptAt = now.toISOString();
}

/** Shows here with no listing that the week's schedule has by the same name (one listing, no show here already on it): linked. */
async function linkByName(shows: ScheduleShow[], base: string, now: Date, pace: () => Promise<void>): Promise<number> {
  const { rows: named } = await pool.query("SELECT id, slug, name FROM shows WHERE tvmaze_id IS NULL AND archived = false");
  let linked = 0;
  for (const n of named) {
    const ids = [...new Set(shows.filter((x) => sameShow(n.name, x)).map((x) => x.tvmazeId))];
    if (ids.length !== 1) continue;
    const id = ids[0];
    if ((await pool.query("SELECT 1 FROM shows WHERE tvmaze_id = $1", [id])).rows.length) continue;
    await pace();
    const found = await showListing(id, base);
    if (!found) continue;
    const hit = hitOf(found.show);
    const kind = kindOf(found.show.type, found.show.genres, found.show.name);
    const t = termsOf(kind);
    // The show gains the link and its art; one that isn't a game yet takes the listing's kind too (Make it a game shows it,
    // with Change). Its name stays as it was added.
    const { rowCount } = await pool
      .query(
        `UPDATE shows SET tvmaze_id = $2, listing = $3, art_url = COALESCE(art_url, $4),
                kind = CASE WHEN set_up_at IS NULL THEN $5 ELSE kind END,
                castaway_term = CASE WHEN set_up_at IS NULL THEN $6 ELSE castaway_term END,
                tribe_term = CASE WHEN set_up_at IS NULL THEN $7 ELSE tribe_term END, updated_at = now()
          WHERE id = $1 AND tvmaze_id IS NULL`,
        [n.id, id, JSON.stringify({ ...hit, fetchedAt: now.toISOString() }), hit.art, kind, t.castaway, t.tribe]
      )
      .catch((e) => {
        if ((e as { code?: string }).code === "23505") return { rowCount: 0 }; // someone linked that listing a moment ago
        throw e;
      });
    if (!rowCount) continue;
    linked++;
    // A show added by name has one season with nothing known about it (no premiere, air time or episodes): it takes the
    // listing's, its number (unless a game is on it, which names the season by number) and every episode's air time. A
    // season with a schedule (an admin's, or research's) is never touched.
    const season = pickSeason(found.seasons, now);
    if (!season) continue;
    const { rows: ss } = await pool.query(
      `SELECT ss.id, ss.season_number, ss.listing_id, ss.premiere_date IS NULL AND ss.air_time IS NULL AND ss.episode_count IS NULL AS blank,
              (SELECT count(*)::int FROM season_episodes e WHERE e.season_id = ss.id) AS episodes
         FROM show_seasons ss WHERE ss.show_id = $1`,
      [n.id]
    );
    if (ss.length !== 1 || ss[0].listing_id != null || !ss[0].blank || ss[0].episodes > 0) continue;
    const { rows: played } = await pool.query(
      "SELECT 1 FROM leagues WHERE state->'settings'->>'showId' = $1 AND state->'settings'->>'wikiSeason' = $2 LIMIT 1",
      [n.slug, String(ss[0].season_number)]
    );
    await pool.query("UPDATE show_seasons SET listing_id = $2, season_number = $3, name = COALESCE(name, $4), updated_at = now() WHERE id = $1", [
      ss[0].id,
      season.id,
      played.length ? ss[0].season_number : season.number,
      season.name?.trim() || null,
    ]);
    await pace();
    await listedSeason(n.id, found.show, season, base, now, ss[0].id);
  }
  return linked;
}

/**
 * The daily listings job. Runs when today's run is still to do (or `force`: a run by hand), one at a time; null when it
 * didn't run. Each part goes on if another fails; a day TVmaze didn't answer keeps its old rows and the run is tried again
 * an hour on (at the clock's next call).
 */
export async function refreshListings(base: string, opts: { now?: Date; force?: boolean; how?: ListingsRun["how"] } = {}): Promise<ListingsRun | null> {
  const now = opts.now ?? new Date();
  const prev = await lastRun();
  const run: ListingsRun = { day: easternDay(now), v: RUN_V, at: now.toISOString(), done: null, ok: null, how: opts.how ?? "clock", keptAt: prev?.keptAt };
  if (!(await claim(run, !!opts.force))) return null;
  const pace = pacer(base);
  const errors: string[] = [];
  const failed: string[] = [];
  const note = (what: string, e: unknown) => {
    if (!(e instanceof ListingsUnavailable)) console.error(`[listings] ${what}:`, e);
    errors.push(`${what}: ${(e as Error).message}`.slice(0, 200));
  };
  let shows: ScheduleShow[] = [];
  const rows: ListingRow[] = [];
  try {
    const named = new Map<number, ScheduleShow>();
    const read: string[] = [];
    for (const day of listingDays(now)) {
      try {
        await pace();
        const us = await scheduleDay(day, base);
        await pace();
        const web = await webScheduleDay(day, base);
        const got = scheduleRows(day, us, web);
        rows.push(...got.rows);
        for (const s of got.shows) named.set(s.tvmazeId, s);
        read.push(day);
      } catch (e) {
        if (!(e instanceof ListingsUnavailable)) throw e;
        failed.push(day);
      }
    }
    shows = [...named.values()];
    run.days = read.length;
    run.failedDays = failed;
    run.rows = await writeRows(rows, read, easternDay(now, -1));
  } catch (e) {
    note("the week", e);
  }
  try {
    run.weighed = (await weighWeek(rows, shows, base, now, pace)) ?? undefined;
  } catch (e) {
    note("how well known", e);
  }
  try {
    run.statuses = await statusesByDate(now);
    await keepSeasons(base, now, pace, run);
  } catch (e) {
    note("listing seasons", e);
  }
  try {
    // A day with no hour kept as that, and the hour put on it wherever it's known (air-hours.ts).
    const put = await keepHours(now);
    if (put) console.log(`[listings] ${put} episodes to come given their day's evening, or their hour`);
  } catch (e) {
    note("hours", e);
  }
  try {
    // What hasn't started plays by its show's rules as they are now, what the engine has learned since included (db/rulebooks.js).
    const fresh = await freshenUnstarted(pool);
    if (fresh.seasons || fresh.games) console.log(`[listings] rules brought up to date: ${fresh.seasons} seasons that haven't started, ${fresh.games} games on one`);
  } catch (e) {
    note("the rules of seasons to come", e);
  }
  try {
    run.linked = await linkByName(shows, base, now, pace);
  } catch (e) {
    note("shows by name", e);
  }
  try {
    await lastNightsTalk(now, base);
  } catch (e) {
    note("last night's talk", e);
  }
  try {
    // Art and cast photos for a few shows and seasons nobody's looked for yet (or due TMDB's six-month re-ask): show-art.ts.
    run.art = await sweepArt(base);
  } catch (e) {
    note("art", e);
  }
  // Sport seasons' episodes linked to the sports data's games and their people filled in (sports/season.ts); linked games'
  // finals and lines kept (sports_events) and each matchup season's status from its games (sports/matchup.ts); the sports cache
  // pruned. Each on its own, so one failing doesn't skip the others. A run on a check's stand-in listings never reaches the
  // real ESPN.
  if (isTvmaze(base)) {
    try {
      const sports = await linkSportSeasons({ now });
      run.sports = { seasons: sports.seasons, linked: sports.linked, people: sports.people };
      for (const e of sports.errors) errors.push(`sports: ${e}`);
    } catch (e) {
      note("sports", e);
    }
    try {
      const facts = await refreshSportsEvents({ now });
      run.sports = { ...(run.sports ?? { seasons: 0, linked: 0, people: 0 }), days: facts.days, games: facts.stored };
      for (const e of facts.errors) errors.push(`sports facts: ${e}`);
    } catch (e) {
      note("sports facts", e);
    }
  }
  try {
    // Award shows' own pages read for who's nominated, and what's kept of each nominee asked again before it's too old to keep (awards.ts). A run on stand-in listings never asks the real ones.
    if (isTvmaze(base)) await awardsDaily(now);
  } catch (e) {
    note("award shows", e);
  }
  try {
    await pruneSportsCache();
  } catch (e) {
    note("sports cache", e);
  }
  try {
    run.library = (await remindLibrary(now))?.why;
  } catch (e) {
    note("the library", e);
  }
  // Where people have been, past its thirty days (visits.ts).
  try {
    await pruneSteps();
    await pruneVisitSteps();
    await pruneLetters();
  } catch (e) {
    note("visits", e);
  }
  // Public lobbies nobody's come back to, and the guests who didn't (guests.ts).
  try {
    await pruneLobbies();
  } catch (e) {
    note("lobbies", e);
  }
  // Reddit's comments kept for whoever watches later, past their two days (reddit.ts).
  try {
    await clearOldThreads();
    await forgetLines();
  } catch (e) {
    note("reddit", e);
  }
  // Sign-ins that have run out, and an account whose deletion was cut off.
  try {
    await pruneSignIns();
    await finishGone();
  } catch (e) {
    note("sign-ins", e);
  }
  run.errors = errors;
  run.ok = !errors.length && !failed.length;
  run.done = new Date().toISOString();
  await pool.query("UPDATE app_settings SET value = $2::jsonb, updated_at = now() WHERE key = $1", [KEY, JSON.stringify(run)]);
  console.log(
    `[listings] ${run.day} (${run.how}): ${run.ok ? "ok" : "not all"}; ${run.rows ?? 0} listings over ${run.days ?? 0} days` +
      `${run.weighed ? `, ${run.weighed.known} known to TMDB, ${run.weighed.trending} trending` : ""}` +
      `${failed.length ? ` (${failed.length} unanswered)` : ""}, ${run.seasons ?? 0} seasons read again, ${run.made ?? 0} made, ${run.linked ?? 0} linked` +
      `${run.art ? `; art for ${run.art.shows} shows, ${run.art.seasons} seasons, ${run.art.photos} photos` : ""}` +
      `${run.sports ? `; ${run.sports.linked} games linked over ${run.sports.seasons} sport seasons, ${run.sports.people} players in, ${run.sports.games ?? 0} games' facts kept` : ""}` +
      `${errors.length ? `; ${errors.join("; ")}` : ""}`
  );
  return run;
}

const TALK = "tv_talk";
/**
 * What everybody talked about last night, for a couch with nothing new to say (Home, "Talked about last night"): last night's shows by how many
 * comments their episode threads had on Reddit. One ask a day, and only the show and the count are kept: no thread's title, nor a word of it.
 * `reddit`: a check's stand-in; a run on stand-in listings never asks the real one.
 */
export async function lastNightsTalk(now: Date, base: string, reddit?: string): Promise<void> {
  if ((!isTvmaze(base) && !reddit) || !redditOn(reddit)) return;
  const night = easternDay(now, -1);
  const { rows } = await pool.query("SELECT DISTINCT tvmaze_id AS \"tvmazeId\", name FROM tv_listings WHERE day = $1::date AND COALESCE(type, '') <> 'Sports'", [night]);
  if (!rows.length) return;
  const said = talkOf(await loudest(reddit), rows);
  await pool.query("INSERT INTO app_settings (key, value, updated_at) VALUES ($1, $2::jsonb, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()", [TALK, JSON.stringify({ night, rows: said })]);
}

/** How many trending shows Home is told of: enough that somebody's own can be out of them. */
const TRENDING = 8;
/** The week on TV as Home reads it (/api/listings/week): the same for everyone, from yesterday on, each with whether it's worth a place in its day's row
 *  (tv-picks.ts); what's trending on the streaming services, its latest out in the last few days; and last night's talk, on the day after it. */
export async function listingsWeek(now = new Date()): Promise<{ listings: WeekListing[]; trending: TrendingShow[]; talk?: { tvmazeId: number; comments: number }[] }> {
  const [{ rows }, trending, talk] = await Promise.all([pool.query(
    // A show set up here is a competition by its own kind (Below Deck is a series however its listing reads); the rest by
    // their listing's (competitionOf).
    `SELECT l.tvmaze_id AS "tvmazeId", l.name, l.network, l.country, l.type, l.art_url AS "artUrl", l.weight, l.air_at AS "airAt",
            l.runtime_min AS "runtimeMin", l.season, l.number, l.binge, COALESCE(s.kind = 'competition', l.competition) AS competition,
            f.tvmaze_id IS NOT NULL AS looked, f.tmdb_id AS tmdb, f.popularity, f.votes, f.genres, f.trend, to_char(f.aired, 'YYYY-MM-DD') AS aired
       FROM tv_listings l LEFT JOIN shows s ON s.tvmaze_id = l.tvmaze_id AND s.set_up_at IS NOT NULL LEFT JOIN tv_fame f ON f.tvmaze_id = l.tvmaze_id
      WHERE l.day >= $1::date ORDER BY l.air_at, l.episode_id`,
    [easternDay(now, -1)]
  ), pool.query<{ tvmazeId: number; about: AboutShow }>(
    `SELECT tvmaze_id AS "tvmazeId", about FROM tv_fame
      WHERE trend <= $4 AND (about->>'streaming')::boolean AND COALESCE(about->>'country', 'US') = 'US' AND aired BETWEEN $1::date - $2::int AND $1::date
      ORDER BY trend LIMIT $3`,
    [easternDay(now), FRESH_DAYS, TRENDING, TREND]
  ), pool.query("SELECT value FROM app_settings WHERE key = $1", [TALK])]);
  const said = talk.rows[0]?.value as { night: string; rows: { tvmazeId: number; comments: number }[] } | undefined;
  const fame = new Map<number, Fame | null>(rows.filter((r) => r.looked).map((r) => [r.tvmazeId, r.tmdb == null ? null : { popularity: r.popularity, votes: r.votes, genres: r.genres, trend: r.trend, aired: r.aired }]));
  return {
    ...(said?.night === easternDay(now, -1) && said.rows.length ? { talk: said.rows } : {}),
    listings: weekListings(rows.map((r) => ({ ...r, airAt: (r.airAt as Date).toISOString() })), fame),
    trending: trending.rows.map((r) => ({ tvmazeId: r.tvmazeId, ...r.about })),
  };
}

/** What a check (or someone by hand) sees: the last run and the rows per day. */
export async function listingsStatus() {
  const [last, { rows }] = await Promise.all([
    lastRun(),
    pool.query(`SELECT to_char(day, 'YYYY-MM-DD') AS day, count(*)::int AS n FROM tv_listings GROUP BY day ORDER BY day`),
  ]);
  return { last, days: rows as { day: string; n: number }[] };
}
