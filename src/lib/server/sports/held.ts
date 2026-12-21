import { pool } from "../db";
import { leagueNow } from "./league-now";
import { proLeagues } from "./week";
import type { SportsProvider } from "./types";
import { eastDay, holdFrom } from "@/lib/sports/hold";

// The spoiler shield's server half (BACKLOG 427; docs/design-round/spoiler-shield-journey.md, "What's held"; db/migrations/0470):
//   holdWindows  each league's hold window (src/lib/sports/hold.ts), from its calendar and, for a league cut by days, the recent days'
//                first games, read through the request's providers (a check's stand-in under next dev), cached two minutes.
//   shownFor     the games you've shown, from your account, so a reveal holds on every phone and never asks again.
//   ageMarks     a game before its window counts as seen: each sport season you follow moves its mark (show_follows.seen_through,
//                forward only) through its last game before the window, so its results come in when the screens stop holding it.
//   remember / forget   a game shown, or taken back (Hide again: the screens hold it again; the season's mark never goes back).

type Queryable = { query: typeof pool.query };

const KEEP_MS = 2 * 60_000;
const SHOWN_DAYS = 60;
const memo = new Map<string, { at: number; from: number }>();

/** The leagues a person's windows are read for: every pro league the app reads, and any other they follow (a college league). */
async function leaguesOf(userId: string | null, db: Queryable): Promise<string[]> {
  const out = new Set(proLeagues());
  if (userId) {
    const { rows } = await db.query("SELECT DISTINCT league FROM league_follows WHERE user_id = $1", [userId]).catch(() => ({ rows: [] as { league: string }[] }));
    for (const r of rows) out.add(String(r.league));
  }
  return [...out];
}

/** The first game's start (ISO) on each of the last three East days, for a league cut by days. */
async function firstStarts(league: string, providers: SportsProvider[], now: number): Promise<Record<string, string | null>> {
  const out: Record<string, string | null> = {};
  for (const n of [0, -1, -2]) {
    const day = eastDay(now, n);
    let first: string | null = null;
    for (const p of providers) {
      const events = await p.eventsOn(league, day).catch(() => []);
      for (const e of events) if (e.at && (!first || e.at < first)) first = e.at;
      if (events.length) break;
    }
    out[day] = first;
  }
  return out;
}

/**
 * Each league's hold window: when it starts (ISO). A league whose calendar can't be read is left out, and the phone holds every
 * game of it that has begun (the safe side). `tag` names the data source in the cache (a stand-in's games aren't ESPN's).
 */
export async function holdWindows(leagues: string[], o: { providers?: SportsProvider[]; tag?: string; now?: number } = {}): Promise<Record<string, string>> {
  const now = o.now ?? Date.now();
  const out: Record<string, string> = {};
  await Promise.all(
    leagues.map(async (league) => {
      const key = `${o.tag ?? ""}|${league}`;
      const hit = memo.get(key);
      if (hit && now - hit.at < KEEP_MS) {
        out[league] = new Date(hit.from).toISOString();
        return;
      }
      try {
        const lnow = await leagueNow(league, { providers: o.providers, now: new Date(now) });
        const starts = lnow && !lnow.weeks.length && lnow.days.length && o.providers ? await firstStarts(league, o.providers, now) : {};
        const from = holdFrom(lnow, starts, now);
        memo.set(key, { at: now, from });
        out[league] = new Date(from).toISOString();
      } catch (e) {
        console.error(`[held] ${league}:`, e);
      }
    })
  );
  return out;
}

/** The games you've shown in the last 60 days (event ids). */
export async function shownFor(userId: string, db: Queryable = pool): Promise<string[]> {
  const { rows } = await db.query(`SELECT event_id FROM sports_shown WHERE user_id = $1 AND shown_at > now() - interval '${SHOWN_DAYS} days'`, [userId]);
  return rows.map((r: { event_id: string }) => String(r.event_id));
}

/** A game you showed, kept (again: its time moves on). */
export async function remember(userId: string, league: string, event: string, db: Queryable = pool): Promise<void> {
  await db.query(
    `INSERT INTO sports_shown (user_id, league, event_id) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, league, event_id) DO UPDATE SET shown_at = now()`,
    [userId, league, event]
  );
}

/** A game taken back (Hide again): held on the screens again. */
export async function forget(userId: string, league: string, event: string, db: Queryable = pool): Promise<void> {
  await db.query("DELETE FROM sports_shown WHERE user_id = $1 AND league = $2 AND event_id = $3", [userId, league, event]);
}

/**
 * Each sport season you follow in these leagues, marked seen through its last episode whose every game began before the league's
 * window (forward only). Answers how many marks moved. An episode with a game in the window isn't seen by its age: a season of weeks
 * on a league held by the day (a week's Pick'em on the NBA) had its whole week marked seen once its first day's games were older
 * than the latest day, a game still on that night included (release 1's final cut: check-holder-moment.js).
 */
export async function ageMarks(userId: string, windows: Record<string, string>, db: Queryable = pool): Promise<number> {
  const leagues = Object.keys(windows);
  if (!leagues.length) return 0;
  const { rowCount } = await db.query(
    `UPDATE show_follows f SET seen_through = a.ep, updated_at = now()
       FROM (SELECT e.season_id, max(e.episode) AS ep
               FROM season_events e
               JOIN unnest($2::text[], $3::timestamptz[]) AS w(league, since) ON w.league = e.league AND e.starts_at < w.since
              WHERE e.season_id IN (SELECT season_id FROM show_follows WHERE user_id = $1)
                AND NOT EXISTS (SELECT 1 FROM season_events x
                                 WHERE x.season_id = e.season_id AND x.episode = e.episode AND x.league = e.league AND x.starts_at >= w.since)
              GROUP BY e.season_id) a
      WHERE f.user_id = $1 AND f.season_id = a.season_id AND COALESCE(f.seen_through, 0) < a.ep`,
    [userId, leagues, leagues.map((l) => windows[l])]
  );
  return rowCount ?? 0;
}

/** Your rows older than 60 days, gone (a few rows a person; read back only for a week or a day). */
export async function pruneShown(userId: string, db: Queryable = pool): Promise<void> {
  await db.query(`DELETE FROM sports_shown WHERE user_id = $1 AND shown_at < now() - interval '${SHOWN_DAYS} days'`, [userId]);
}

/** GET /api/sports/held's answer: the windows, your shown games; marks aged on the way. */
export async function heldFor(userId: string, o: { providers?: SportsProvider[]; tag?: string; now?: number; db?: Queryable } = {}) {
  const db = o.db ?? pool;
  const windows = await holdWindows(await leaguesOf(userId, db), o);
  const [shown] = await Promise.all([shownFor(userId, db), ageMarks(userId, windows, db).catch((e) => console.error("[held] marks:", e)), pruneShown(userId, db).catch(() => {})]);
  return { windows, shown };
}
