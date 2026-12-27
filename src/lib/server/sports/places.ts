// Where you left a game's watch along, with your account (BACKLOG 306 slice 2; migration 0465): the live view's place (src/new/sports/
// place.ts) and your clock on the game, so every device you sign in on says "You're at the half" and asks Welcome back. A row a game,
// kept 3 days (nobody comes back to a game much past that); now and then the older rows go.
import { HttpError, pool } from "@/lib/server/db";
import { once } from "@/lib/server/request-once";
import { momentsFrom, seenAt, type BehindRow, type Moments } from "@/lib/sports/moment-read";
import { behindAt, ownMoment, type Waits } from "@/lib/sports/moment-table";
import { morningAfter } from "@/lib/sports/morning-after";

export interface PlaceRow {
  game: string;
  league: string;
  /** `out`: they've closed it (watching.ts: nobody's told they're on it). `seen`: how far live had told them before they put their clock behind (place.ts; seenTo). `just`: the last word on the couch's switch on it,
   *  from whichever of their screens (src/new/just-me.ts): when they chose Just me, and since then nobody's told of it (watching.ts JUST_ME); less than nothing, when
   *  they turned the couch on again. */
  place: { wall: number; moment: number | null; words: string | null; mode: "live" | "synced"; running: boolean; seen?: number; just?: number; out?: true };
  clock: Record<string, unknown> | null;
}

const KEEP = "3 days";

export async function placesOf(userId: string): Promise<PlaceRow[]> {
  const { rows } = await pool.query(
    `SELECT game_id, league, place, clock FROM sports_places WHERE user_id = $1 AND updated_at > now() - interval '${KEEP}' ORDER BY updated_at DESC LIMIT 100`,
    [userId]
  );
  return rows.map((r) => ({ game: r.game_id, league: r.league, place: r.place, clock: r.clock }));
}

const num = (x: unknown) => typeof x === "number" && Number.isFinite(x);

/** A place as the phone keeps it, or null when it isn't one. */
export function placeOf(x: unknown): PlaceRow["place"] | null {
  if (!x || typeof x !== "object") return null;
  const p = x as Record<string, unknown>;
  if (!num(p.wall) || (p.moment !== null && !num(p.moment)) || (p.mode !== "live" && p.mode !== "synced") || typeof p.running !== "boolean") return null;
  const words = typeof p.words === "string" ? p.words.slice(0, 40) : null;
  return { wall: p.wall as number, moment: (p.moment as number | null) ?? null, words, mode: p.mode, running: p.running, ...(num(p.seen) ? { seen: p.seen as number } : {}), ...(num(p.just) && p.just ? { just: p.just as number } : {}), ...(p.out === true ? { out: true as const } : {}) };
}

/** A game clock (clock.ts GameClock), or null. */
export function clockOf(x: unknown): PlaceRow["clock"] {
  if (!x || typeof x !== "object") return null;
  const c = x as Record<string, unknown>;
  if (c.mode === "live") return { mode: "live" };
  if (c.mode === "synced" && num(c.at) && num(c.wall) && typeof c.running === "boolean") return { mode: "synced", at: c.at, wall: c.wall, running: c.running };
  return null;
}

/**
 * Keep (or with `place: null`, forget) where you left a game. `behind`: they've just put their clock behind, so its score waits for them
 * again on every phone of theirs, one they'd asked for too, as Hide again does (the main session, 2026-12-22: jumping to live and then
 * setting your clock back says you don't want to know past here). What's hidden is all that goes back: how far live had told them is kept
 * with the place and answered (`seen`), and what had begun by then stays closed (seenTo). Watching it live till now ("live"), that's its
 * last play, as the phone says; a score asked for and not watched ("back") had told them all of it until now.
 */
export async function setPlace(userId: string, body: { game?: unknown; league?: unknown; place?: unknown; clock?: unknown; behind?: unknown }): Promise<{ seen: number | null; just: number | null }> {
  const game = typeof body.game === "string" ? body.game.trim() : "";
  const league = typeof body.league === "string" ? body.league.trim() : "";
  if (!/^[A-Za-z0-9-]{1,40}$/.test(game) || !league || league.length > 64) throw new HttpError(400, "Which game?");
  if (body.place === null) {
    await pool.query("DELETE FROM sports_places WHERE user_id = $1 AND game_id = $2", [userId, game]);
    return { seen: null, just: null };
  }
  const place = placeOf(body.place);
  if (!place) throw new HttpError(400, "That isn't a place in a game");
  const now = Date.now();
  // Shown by the game's id alone, as the phone keeps it (scores.tsx).
  const gone = place.mode === "synced" && (body.behind === "live" || body.behind === "back");
  const shown = gone && !!(await pool.query("DELETE FROM sports_shown WHERE user_id = $1 AND event_id = $2", [userId, game])).rowCount;
  const seen = shown && body.behind === "back" ? now : place.seen ? Math.min(place.seen, now) : null;
  // (No later than now: a phone whose clock runs ahead doesn't have the last word for good.)
  const just = place.just ? Math.sign(place.just) * Math.min(Math.abs(place.just), now) : undefined;
  // Going behind, the phone says where it was live and then where it is now, one on the other's heels: the older of the two, come in last,
  // never puts them back live. The couch's switch is by the last word on it, whichever screen's place this is.
  const { rows } = await pool.query(
    `INSERT INTO sports_places AS p (user_id, game_id, league, place, clock, updated_at) VALUES ($1, $2, $3, $4::jsonb || jsonb_strip_nulls(jsonb_build_object('seen', $6::numeric)), $5, now())
     ON CONFLICT (user_id, game_id) DO UPDATE SET league = EXCLUDED.league, clock = EXCLUDED.clock, updated_at = now(),
       place = EXCLUDED.place || jsonb_strip_nulls(jsonb_build_object('seen', GREATEST((p.place->>'seen')::numeric, (EXCLUDED.place->>'seen')::numeric),
         'just', CASE WHEN abs(COALESCE((EXCLUDED.place->>'just')::numeric, 0)) < abs(COALESCE((p.place->>'just')::numeric, 0)) THEN p.place->'just' END))
     WHERE NOT ((EXCLUDED.place->>'wall')::numeric < (p.place->>'wall')::numeric AND p.updated_at > now() - interval '5 seconds')
     RETURNING (p.place->>'seen')::numeric AS seen, (p.place->>'just')::numeric AS just`,
    [userId, game, league, JSON.stringify({ ...place, seen: undefined, just }), JSON.stringify(clockOf(body.clock)), seen]
  );
  if (Math.random() < 0.02) await pool.query(`DELETE FROM sports_places WHERE updated_at < now() - interval '${KEEP}'`).catch(() => {});
  return { seen: rows[0]?.seen ? Number(rows[0].seen) : null, just: rows[0]?.just ? Number(rows[0].just) : null };
}

/**
 * How far into a game live had told someone before they put their clock behind (its own time, ms; 0: it never had). A move on a part of a game is made at
 * the mover's own moment, on their word (air-times.ts moveMoment), but one that had closed to them with the live game stays closed,
 * wherever their clock is now. By the game, or by a season's episode.
 */
export async function seenTo(userId: string, on: { event: string } | { seasonId: string; episode: number }, db: { query: typeof pool.query } = pool): Promise<number> {
  const { rows } =
    "event" in on
      ? await db.query("SELECT (place->>'seen')::numeric AS seen FROM sports_places WHERE user_id = $1 AND game_id = $2", [userId, on.event])
      : await db.query("SELECT max((p.place->>'seen')::numeric) AS seen FROM sports_places p JOIN season_events e ON e.event_id = p.game_id WHERE p.user_id = $1 AND e.season_id = $2 AND e.episode = $3", [userId, on.seasonId, on.episode]);
  return Number(rows[0]?.seen ?? 0);
}

/**
 * Of `events`, the games you're behind live on with your own clock (lane 6 part 33, the NFL live test's bug 3: the bell told a final
 * to someone a quarter behind): a place kept with a synced clock whose moment now hasn't reached the game's final. The final's moment
 * isn't kept, so its final_at stands for it (the end came before the job marked it final: an upper bound); the app forgets the place
 * and shows the score as your clock reaches the end (live-view.tsx endedOnClock), sooner. A game not final yet: behind while the
 * clock's yours. Walked off with the clock running, you're where you left it (moment-read.ts seenAt), as your pages have it. One you're watching as if live (recordings.ts) waits until you've watched it, a clock kept or not (lane 6 part 59: the
 * phone holds its score, so the bell and your game's page do).
 */
export async function behindOn(userId: string, events: string[], now = Date.now(), db: { query: typeof pool.query } = pool): Promise<Set<string>> {
  if (!events.length) return new Set();
  const { rows } = await db.query(
    `SELECT p.game_id, p.place, p.clock, (SELECT max(f.final_at) FROM sports_events f WHERE f.event_id = p.game_id AND f.final) AS final_at
       FROM sports_places p WHERE p.user_id = $1 AND p.game_id = ANY($2::text[]) AND p.updated_at > now() - interval '${KEEP}'`,
    [userId, events]
  );
  const { rows: taped } = await db.query("SELECT game_id FROM sports_recordings WHERE user_id = $1 AND game_id = ANY($2::text[])", [userId, events]);
  const out = new Set<string>(taped.map((r) => String(r.game_id)));
  for (const r of rows) {
    const place = placeOf(r.place);
    if (behindAt(clockOf(r.clock) as never, place, r.final_at ? new Date(r.final_at).getTime() : null, seenAt(place, now))) out.add(String(r.game_id));
  }
  return out;
}

/** What a final's line waits for in the bell of someone behind live on some of its games as it ends (moment-table.ts waitedAt), or null. A
 *  game whose score they've shown isn't one, wherever their clock on it is. */
export async function waitsFor(userId: string, events: string[], now = Date.now(), db: { query: typeof pool.query } = pool): Promise<Waits | null> {
  const behind = await behindOn(userId, events, now, db);
  if (behind.size) for (const r of (await db.query("SELECT event_id FROM sports_shown WHERE user_id = $1 AND event_id = ANY($2::text[])", [userId, [...behind]])).rows) behind.delete(String(r.event_id));
  if (!behind.size) return null;
  const { rows } = await db.query("SELECT tz FROM user_settings WHERE user_id = $1", [userId]);
  return { events: [...behind], morning: morningAfter(now, rows[0]?.tz) };
}

/**
 * Of `events`, your moment now on each game you're watching on your own clock (lane 6 part 34: Squares' pays held till your clock
 * reaches their period's end), and when your clock reached a moment (`reached`: wall time, for the bell's unread; a paused clock's
 * kept time stands for it). Games you're live on, or have no place on, aren't in it.
 */
export async function momentsOn(userId: string, events: string[], now = Date.now(), db: { query: typeof pool.query } = pool): Promise<Map<string, { moment: number; reached: (m: number) => number }>> {
  const out = new Map<string, { moment: number; reached: (m: number) => number }>();
  if (!events.length) return out;
  const { rows } = await db.query(
    `SELECT game_id, place, clock FROM sports_places WHERE user_id = $1 AND game_id = ANY($2::text[]) AND updated_at > now() - interval '${KEEP}'`,
    [userId, events]
  );
  for (const r of rows) {
    const clock = clockOf(r.clock) as { mode: string; at?: number; wall?: number; running?: boolean } | null;
    const place = placeOf(r.place);
    const seen = seenAt(place, now);
    const moment = ownMoment(clock, place, seen);
    if (moment === null) continue;
    const [at, wall, running] = clock?.mode === "synced" ? [clock.at!, clock.wall!, !!clock.running] : [place!.moment!, place!.wall, place!.running];
    out.set(String(r.game_id), { moment, reached: (m) => Math.min(seen, running ? wall + Math.max(0, m - at) : wall) });
  }
  return out;
}

/**
 * Each season of someone's with a game they're behind live on, and where its games are told them (moment-read.ts momentsFrom: lane 6
 * part 64, BACKLOG 676): every read of your games on a season asks it (season-games.ts), so a season's page, its row on Home and on the
 * Games sheet say what the watch along says, and a picks game nothing of how it ended. A game shown isn't one of them. One read a request, both tables by their
 * person's key: nothing for anyone with no clock kept.
 */
export function momentsIn(userId: string, now = Date.now()): Promise<Map<string, Moments>> {
  return once(`moments-in:${userId}`, async () => {
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (e.season_id, e.event_id) e.season_id, e.event_id, e.episode, k.place, k.clock, k.taped, COALESCE(f.starts_at, e.starts_at) AS starts_at,
              CASE WHEN f.final THEN f.final_at END AS final_at
         FROM (SELECT COALESCE(p.game_id, r.game_id) AS game_id, COALESCE(p.league, r.league) AS league, p.place, p.clock, r.game_id IS NOT NULL AS taped
                 FROM (SELECT * FROM sports_places WHERE user_id = $1 AND updated_at > now() - interval '${KEEP}') p
                 FULL JOIN (SELECT * FROM sports_recordings WHERE user_id = $1) r ON r.game_id = p.game_id) k
         JOIN season_events e ON e.provider = 'espn' AND e.league = k.league AND e.event_id = k.game_id
         LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
        WHERE NOT EXISTS (SELECT 1 FROM sports_shown s WHERE s.user_id = $1 AND s.event_id = e.event_id)
        ORDER BY e.season_id, e.event_id, e.episode`,
      [userId]
    );
    const time = (x: unknown) => (x ? new Date(x as string).getTime() : null);
    const seasons = new Map<string, BehindRow[]>();
    for (const r of rows) {
      const row: BehindRow = { event: String(r.event_id), episode: Number(r.episode), clock: clockOf(r.clock) as BehindRow["clock"], place: placeOf(r.place), taped: !!r.taped, startsAt: time(r.starts_at), finalAt: time(r.final_at) };
      seasons.set(r.season_id, [...(seasons.get(r.season_id) ?? []), row]);
    }
    return new Map([...seasons].flatMap(([id, list]) => ((m) => (m ? [[id, m] as const] : []))(momentsFrom(list, now))));
  });
}
