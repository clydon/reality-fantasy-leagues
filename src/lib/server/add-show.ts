import type { PoolClient } from "pg";
import {
  airTimeOf,
  episodesOf,
  hitOf,
  kindByName,
  nameParts,
  pickSeason,
  releaseOf,
  sameShow,
  seasonSpan,
  seasonStatus,
  slugOf,
  toldApart,
  zoneOf,
  type ListingHit,
  type NamedShow,
  type ShowKind,
  type TvEpisode,
  type TvSeason,
  type TvShow,
} from "@/lib/game/listing";
import { episodeWordFromTitles, ONE_NIGHT } from "@/lib/game/show-words";
import { writeListed } from "./air-hours";
import { pool, HttpError } from "./db";
import { setFollow } from "./follows";
import { findArtLater } from "./show-art";
import { latestBegun, seasonSchedules } from "./schedule";
import { isTvmaze, ListingsUnavailable, seasonListing, showListing } from "./listings";
import { linkLater } from "./sports/season";
import { seasonTail } from "@/lib/game/season-name.js";

// Add a show (docs/PLAN-new-design.md step 10 part 1; the mock's refine.js addShowSheet): follow a show from its TV listing,
// or by name when the listings don't have it. A show is made once for everyone: found by its TVmaze id, else by its name
// (a show an admin set up before the listings came in is matched and linked, never made twice), else made from the
// listing: its name, art and a first guess at its kind, the season on now (else the next, else the latest) with every
// episode's air time as season_episodes rows. A show made here is "Not a game yet" (shows.set_up_at NULL) until someone
// makes it one (step 10 part 2). Then it's followed, openly, with where you are (never past what's aired).
//
// A season that was already here keeps its schedule (the couch's games lock lineups by it); only a season made from its
// listing reads its episodes again, when someone adds it a day or more after the last read, and when the daily listings
// job sees its show change (step 11 part 2, tv-listings.ts, which also makes a listed show's next season with listedSeason).

/** New shows one person can make in a day (each is one more in everyone's search). */
export const NEW_SHOWS_A_DAY = 10;
const REFRESH_MS = 24 * 3600 * 1000;

export interface AddedShow {
  seasonId: string;
  /** "Love Island 8", for the toast. */
  label: string;
  /** Made just now (nobody had added it before). */
  made: boolean;
  /** Set up as a game (false: "Not a game yet"). */
  ready: boolean;
  /** Episodes aired so far: what where you are can go up to. */
  aired: number;
  seenThrough: number;
}

type Db = Pick<PoolClient, "query">;

/** What a kind of show calls its people, their groups and its episodes (shows.castaway_term, tribe_term, episode_term: 0142).
 *  A sport's episode word is read from its listing's titles once its episodes are in (listedSeason); "Event" until then. */
export const termsOf = (kind: ShowKind) =>
  kind === "competition"
    ? { castaway: "Contestant", tribe: "Team", episode: "Episode" }
    : kind === "sport"
      ? { castaway: "Player", tribe: "Team", episode: "Event" }
      : kind === "awards"
        ? { castaway: "Nominee", tribe: "Group", episode: ONE_NIGHT }
      : { castaway: "Cast member", tribe: "Group", episode: "Episode" };

async function newSlug(db: Db, name: string): Promise<string> {
  const base = slugOf(name);
  const { rows } = await db.query("SELECT slug FROM shows WHERE slug = $1 OR slug LIKE $2", [base, `${base}-%`]);
  const taken = new Set(rows.map((r) => r.slug as string));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

async function madeToday(userId: string): Promise<number> {
  const { rows } = await pool.query("SELECT count(*)::int AS n FROM shows WHERE created_by = $1 AND created_at > now() - interval '1 day'", [userId]);
  return rows[0].n as number;
}

export async function makeShow(
  db: Db,
  userId: string | null,
  name: string,
  listing: { hit: ListingHit; fetchedAt: string } | null,
  cap = true
): Promise<string> {
  if (cap && userId && (await madeToday(userId)) >= NEW_SHOWS_A_DAY) throw new HttpError(429, `You've added ${NEW_SHOWS_A_DAY} new shows today. Try again tomorrow.`);
  const kind = listing?.hit.kind ?? kindByName(name);
  const t = termsOf(kind);
  // Another country's by the same name is here: whichever isn't American says its own (lib/game/listing.ts toldApart). Never a sport's.
  const apart = kind === "sport" || !listing ? null : toldApart({ name, country: listing.hit.country }, (await db.query<NamedShow>("SELECT id, name, listing FROM shows WHERE kind <> 'sport' AND archived = false AND tvmaze_id IS DISTINCT FROM $1", [listing.hit.tvmazeId])).rows);
  if (apart) name = apart.name;
  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = await newSlug(db, name);
    const { rows } = await db.query(
      `INSERT INTO shows (slug, name, castaway_term, tribe_term, episode_term, kind, art_url, created_by, set_up_at, tvmaze_id, listing)
       VALUES ($1, $2, $3, $4, $10, $5, $6, $7, NULL, $8, $9)
       ON CONFLICT DO NOTHING RETURNING id`,
      [slug, name.slice(0, 120), t.castaway, t.tribe, kind, listing?.hit.art ?? null, userId, listing?.hit.tvmazeId ?? null, listing ? JSON.stringify({ ...listing.hit, fetchedAt: listing.fetchedAt }) : null, t.episode]
    );
    if (rows.length) {
      for (const s of apart?.rename ?? []) await db.query("UPDATE shows SET name = $2, updated_at = now() WHERE id = $1 AND name = listing->>'name'", [s.id, s.name]);
      return rows[0].id as string;
    }
    // Someone else made it a moment ago (its TVmaze id), or took the slug: look again.
    if (listing) {
      const { rows: again } = await db.query("SELECT id FROM shows WHERE tvmaze_id = $1", [listing.hit.tvmazeId]);
      if (again.length) return again[0].id as string;
    }
  }
  throw new HttpError(409, "Couldn't add that show just now. Try again.");
}

/** The show already here that this listing is: by its TVmaze id, else by name and country (and then it's linked). */
export async function showForListing(hit: ListingHit, fetchedAt: string): Promise<string | null> {
  const { rows } = await pool.query("SELECT id FROM shows WHERE tvmaze_id = $1", [hit.tvmazeId]);
  if (rows.length) return rows[0].id as string;
  const { rows: named } = await pool.query("SELECT id, name, created_by IS NULL AS curated FROM shows WHERE tvmaze_id IS NULL AND archived = false");
  const match = named.filter((s) => sameShow(s.name, hit)).sort((a, b) => Number(b.curated) - Number(a.curated))[0];
  if (!match) return null;
  // Linked, so the next person finds it by its id. A show an admin named keeps its name and art; it only gains the link.
  await pool.query("UPDATE shows SET tvmaze_id = $2, listing = $3, updated_at = now() WHERE id = $1 AND tvmaze_id IS NULL", [
    match.id,
    hit.tvmazeId,
    JSON.stringify({ ...hit, fetchedAt }),
  ]);
  return match.id as string;
}

/** The season of an existing show to follow, when one's here: the listing's season by number, else the show's own on now
 *  or coming up (an admin's numbering wins over the listing's), else null (make it from the listing). A season someone
 *  picked by number (`chosen`) is that number or nothing: never an admin's other season. */
async function seasonHere(showId: string, number: number | null, chosen = false): Promise<{ id: string; listingId: number | null; fetchedAt: Date | null } | null> {
  const { rows } = await pool.query(
    `SELECT id, season_number, status, listing_id, listing_fetched_at FROM show_seasons WHERE show_id = $1 ORDER BY season_number DESC`,
    [showId]
  );
  const pick = (number != null ? rows.find((r) => r.season_number === number) : null) ?? (chosen ? null : rows.find((r) => r.status !== "completed" && r.listing_id == null));
  return pick ? { id: pick.id, listingId: pick.listing_id, fetchedAt: pick.listing_fetched_at } : null;
}

/** A season's row from its listing (status, dates, how it's released, its air time and zone). */
function seasonRow(show: TvShow, listed: TvSeason, episodes: ReturnType<typeof episodesOf>, raw: TvEpisode[], now: Date) {
  const season = { ...listed, ...seasonSpan(listed, raw) };
  const status = seasonStatus(season, now);
  const { release, dropAt } = releaseOf(raw);
  // Over: as many as there were, whatever was ordered (Dancing with the Stars 35: thirteen, and twelve aired).
  const count = status === "completed" && episodes.length ? episodes.length : season.episodeOrder && season.episodeOrder > 0 ? season.episodeOrder : null;
  return {
    status,
    premiere: season.premiereDate ?? null,
    finale: season.endDate ?? null,
    release,
    dropAt,
    count,
    airTime: airTimeOf(show),
    tz: zoneOf(show) ?? "America/New_York",
    // The season's own poster, the medium one (as the show's): the season's art until TMDB's (show-art.ts) replaces it.
    art: season.image?.medium ?? null,
  };
}

/** Write a listing season's episodes: when each is out (air-hours.ts), then its name and a picture from it. */
async function writeEpisodes(db: Db, seasonId: string, episodes: ReturnType<typeof episodesOf>, now: Date) {
  await writeListed(db, seasonId, episodes, now);
  for (const e of episodes) {
    // Whoever dated it (research, an admin), its name is the listing's where nobody's said one, and so is a picture from it till TMDB's (show-art.ts fillStills).
    await db.query(
      `UPDATE season_episodes SET title = CASE WHEN title IS NULL OR title ~* '^(tba|tbd|to be announced)$' THEN COALESCE($3, title) ELSE title END, still_url = COALESCE(still_url, $4)
        WHERE season_id = $1 AND number = $2 AND ((still_url IS NULL AND $4::text IS NOT NULL) OR ((title IS NULL OR title ~* '^(tba|tbd|to be announced)$') AND title IS DISTINCT FROM COALESCE($3, title)))`,
      [seasonId, e.number, e.title, e.still]
    );
  }
}

/** Make (or read again: `existing`) a season from its listing: the season's row and every regular episode's air time.
 *  `given`: its episodes, when they're in hand (an import's file: library/import.ts). */
export async function listedSeason(showId: string, show: TvShow, season: TvSeason, base: string, now: Date, existing: string | null, given?: TvEpisode[]): Promise<string> {
  const raw = given ?? (await seasonListing(season.id, base));
  const episodes = episodesOf(raw, hitOf(show).kind === "sport");
  const row = seasonRow(show, season, episodes, raw, now);
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    let id = existing;
    if (!id) {
      const { rows } = await c.query(
        `INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, finale_date, episode_count, release, drop_at, air_time, air_tz, listing_id, listing_fetched_at, art_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now(), $13)
         ON CONFLICT (show_id, season_number) DO NOTHING RETURNING id`,
        [showId, season.number, season.name?.trim() || null, row.status, row.premiere, row.finale, row.count, row.release, row.dropAt, row.airTime, row.tz, season.id, row.art]
      );
      id = rows[0]?.id ?? (await c.query("SELECT id FROM show_seasons WHERE show_id = $1 AND season_number = $2", [showId, season.number])).rows[0].id;
    } else {
      // A status, times or count set by hand hold over the listing's (0422, 0423: the desk's Setup).
      await c.query(
        `UPDATE show_seasons SET status = CASE WHEN status_held_at IS NULL THEN $2 ELSE status END,
                premiere_date = CASE WHEN times_held_at IS NULL THEN $3 ELSE premiere_date END,
                finale_date = CASE WHEN times_held_at IS NULL AND count_held_at IS NULL THEN $4 ELSE finale_date END,
                episode_count = CASE WHEN count_held_at IS NULL THEN $5 ELSE episode_count END,
                release = CASE WHEN times_held_at IS NULL THEN $6 ELSE release END, drop_at = CASE WHEN times_held_at IS NULL THEN $7 ELSE drop_at END,
                air_time = CASE WHEN times_held_at IS NULL THEN COALESCE($8, air_time) ELSE air_time END, art_url = COALESCE(art_url, $9), listing_fetched_at = now(), updated_at = now()
          WHERE id = $1 AND listing_id IS NOT NULL`,
        [id, row.status, row.premiere, row.finale, row.count, row.release, row.dropAt, row.airTime, row.art]
      );
    }
    await writeEpisodes(c, id!, episodes, now);
    // A sport's word for an episode, from its titles ("Game 4: Brewers at Rays" -> Game), until research or the desk says otherwise.
    const word = episodeWordFromTitles(episodes.map((e) => e.title));
    if (word) await c.query("UPDATE shows SET episode_term = $2 WHERE id = $1 AND kind = 'sport' AND episode_term = 'Event'", [showId, word]);
    await c.query("COMMIT");
    return id!;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

/** A show's season to follow when it has no listing (added by name): its own on now or coming up, else its latest, else a
 *  first season with nothing known about it yet. */
async function seasonByName(showId: string): Promise<string> {
  const { rows } = await pool.query("SELECT id, status FROM show_seasons WHERE show_id = $1 ORDER BY season_number DESC", [showId]);
  const pick = rows.find((r) => r.status !== "completed") ?? rows[0];
  if (pick) return pick.id as string;
  const { rows: made } = await pool.query(
    `INSERT INTO show_seasons (show_id, season_number, status) VALUES ($1, 1, 'upcoming')
     ON CONFLICT (show_id, season_number) DO UPDATE SET updated_at = now() RETURNING id`,
    [showId]
  );
  return made[0].id as string;
}

async function followAt(userId: string, seasonId: string, seen: number | undefined, follow = true, live = false, priv = false): Promise<AddedShow> {
  const now = new Date();
  const [schedules, { rows }] = await Promise.all([
    seasonSchedules([seasonId], now),
    pool.query(
      `SELECT s.name, ss.season_number, ss.called, s.set_up_at IS NOT NULL AS ready FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`,
      [seasonId]
    ),
  ]);
  // (Somebody may have seen one on its day before anybody can say it's out: day-only.js.)
  const aired = latestBegun(schedules.get(seasonId), now);
  const want = Number.isInteger(seen) && (seen as number) > 0 ? Math.min(seen as number, aired) : 0;
  let mark = want;
  if (follow) try {
    mark = (await setFollow(userId, seasonId, { following: true, seenThrough: want, ...(live ? { keepUp: "ask" } : {}), ...(priv ? { private: true } : {}) })).seenThrough;
  } catch (e) {
    // You play it: where you are moves with your games' reveals, so it's only followed.
    if (!(e instanceof HttpError) || e.status !== 409) throw e;
    mark = (await setFollow(userId, seasonId, { following: true, ...(priv ? { private: true } : {}) })).seenThrough;
  }
  const r = rows[0];
  // As people say it: "The Traitors", not "The Traitors (US)" (way-in.ts plainShow).
  const show = r.name.replace(/\s*\([^)]*\)\s*$/, "").trim() || r.name;
  return { seasonId, label: `${show}${seasonTail({ seasonNumber: r.season_number, seasonCalled: r.called })}`, made: false, ready: !!r.ready, aired, seenThrough: mark };
}

/**
 * Add a show to your shows (POST /api/me/shows): `{ listing: <TVmaze id> }` or `{ name }`, with where you are
 * (`seenThrough`, capped at what's aired), `live` (Live, keep-up.ts) and `private` (hidden from your couch); `season` (a number) for one of the listing's seasons
 * other than the one it would follow (Where are you's picker; the user, 2026-11-05). Returns the season it follows. The desk's
 * New show flow (step 10 part 3) makes a show the same way without following it or counting it against a day's new shows
 * (`follow: false, cap: false`).
 */
export async function addShow(
  userId: string,
  body: { listing?: unknown; name?: unknown; seenThrough?: unknown; live?: unknown; season?: unknown; private?: unknown },
  base: string,
  now = new Date(),
  opts: { follow?: boolean; cap?: boolean } = {}
): Promise<AddedShow> {
  const follow = opts.follow !== false;
  const cap = opts.cap !== false;
  const seen = Number.isInteger(body.seenThrough) ? (body.seenThrough as number) : undefined;
  // Live (keep-up.ts): Tonight asks "Seen it?" as each new episode ends.
  const live = body.live === true;
  // Added privately (settings Round 2, A8): hidden from your couch from the start.
  const priv = body.private === true;
  if (body.listing !== undefined) {
    const id = body.listing;
    if (!Number.isInteger(id) || (id as number) < 1) throw new HttpError(400, "Which show? (a TV listing's id)");
    const chosen = body.season !== undefined && body.season !== null;
    if (chosen && (!Number.isInteger(body.season) || (body.season as number) < 0)) throw new HttpError(400, "Which season? (its number)");
    const number = chosen ? (body.season as number) : null;
    let found: Awaited<ReturnType<typeof showListing>>;
    try {
      found = await showListing(id as number, base);
    } catch (e) {
      if (!(e instanceof ListingsUnavailable)) throw e;
      // The listings are down: a show that's already here can still be followed (its season on now, else its latest; the one
      // picked, when it's here).
      const { rows } = await pool.query(
        `SELECT ss.id FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE s.tvmaze_id = $1 AND ($2::int IS NULL OR ss.season_number = $2)
          ORDER BY (ss.status <> 'completed') DESC, ss.season_number DESC LIMIT 1`,
        [id, number]
      );
      if (!rows.length) throw new HttpError(503, "TV listings aren't answering. Try again in a minute.");
      return followAt(userId, rows[0].id, seen, follow, live, priv);
    }
    if (!found) throw new HttpError(404, "That show isn't in the TV listings");
    const hit = hitOf(found.show);
    const fetchedAt = now.toISOString();
    const season = chosen ? (found.seasons.find((s) => s.number === number) ?? null) : pickSeason(found.seasons, now);
    if (chosen && !season) throw new HttpError(404, "That season isn't in the TV listings");
    let showId = await showForListing(hit, fetchedAt);
    const made = !showId;
    if (!showId) showId = await makeShow(pool, userId, hit.name, { hit, fetchedAt }, cap);
    const here = await seasonHere(showId, season?.number ?? null, chosen);
    let seasonId: string;
    let stale = false;
    if (here) {
      seasonId = here.id;
      // A season made from its listing is read again when it's a day old; one that was already here keeps its schedule.
      stale = here.listingId != null && !!season && here.listingId === season.id && (!here.fetchedAt || now.getTime() - here.fetchedAt.getTime() > REFRESH_MS);
      if (stale) await listedSeason(showId, found.show, season!, base, now, here.id).catch((e) => console.error("[add-show] refresh:", e));
    } else if (season) {
      seasonId = await listedSeason(showId, found.show, season, base, now, null);
    } else {
      seasonId = await seasonByName(showId);
    }
    // A show nobody had added, or a season just made: its art (and the season's poster) from TMDB after the answer.
    if (made || !here) findArtLater({ showId: made ? showId : undefined, seasonId: here ? undefined : seasonId }, base);
    // A sport's season just made or read again: its games linked to the sports data's, and its people from them, after the answer
    // (sports/season.ts). A check's stand-in listings never reach the real ESPN (the daily job links it otherwise).
    if (hit.kind === "sport" && (!here || stale) && isTvmaze(base)) linkLater(seasonId);
    return { ...(await followAt(userId, seasonId, seen, follow, live, priv)), made };
  }
  if (typeof body.name === "string") {
    const name = body.name.trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 80) throw new HttpError(400, "A show's name, 2 to 80 letters");
    const { rows } = await pool.query("SELECT id, name, created_by IS NULL AS curated FROM shows WHERE archived = false");
    const key = nameParts(name);
    const match = rows.filter((s) => sameShow(s.name, { name, country: key.country })).sort((a, b) => Number(b.curated) - Number(a.curated))[0];
    const showId = match?.id ?? (await makeShow(pool, userId, name, null, cap));
    return { ...(await followAt(userId, await seasonByName(showId), seen, follow, live, priv)), made: !match };
  }
  throw new HttpError(400, "Which show? A TV listing or a name");
}
