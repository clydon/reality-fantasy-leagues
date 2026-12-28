import { isUuid } from "./auth-helpers";
import { tx } from "./db";
import { deskSeenThrough } from "./guard";
import { HttpError } from "./http-error";
import { Made } from "./letters-gate";
import { pool } from "./pool";
import { seasonSchedules } from "./schedule";

// Taking a line down (docs/PLAN-lobbies.md, "What's said in one"; migration 0547): one tap in a watch along, and it's off everybody's feed for good. No reason's asked and nobody's told who.
//
//   takeDown   up to five an episode and fifteen a day from one person, and twice that from one connection, go for everybody; past that, or once an admin has put one back, it's hidden from them alone. Which
//              episode is the line's own to say, never whoever taps: one person emptied a feed by saying another every five (2026-12-28)
//   standing   THE ONE PLACE THAT FILTERS: every read of Reddit's comments hands its list through it (reddit.ts), so whatever shows them, on the page, a room or the front, has none that's down
//   hiddenFor  the ones only they don't want, for their own phone to leave out: what Reddit said is one answer shared by everybody
//   linesDesk  what's down, for the desk, and Put it back

/** What one person may take off everybody's feed in an episode; and one connection, however many people are on it: a guest's an account anybody can make another of. */
export const EACH = 5;
export const EACH_A_DAY = 15;
export const PLACE = 10;
export const PLACE_A_DAY = 30;
const DAY = 86_400_000;
/** What each connection's taken down for everybody. In this process and nowhere else: no address is written down (letters-gate.ts). */
const places = ((globalThis as { gysLinesFrom?: { episode: Made; day: Made } }).gysLinesFrom ??= { episode: new Made(PLACE, 3 * DAY), day: new Made(PLACE_A_DAY, DAY) });
/** Known here this long: a line's gone from a page's next read, or the one after. (A read shared at the edge is kept there a while of its own: api/reddit/episode.) */
const KEEP_MS = 10_000;
/** (On globalThis, as looks.ts says why: the route that takes one down and the ones that read them share it.) */
const kept = ((globalThis as { gysLinesDown?: { now: { at: number; ids: Promise<ReadonlySet<string>> } | null } }).gysLinesDown ??= { now: null });
const readDown = async (): Promise<ReadonlySet<string>> => new Set((await pool.query<{ line: string }>("SELECT DISTINCT line FROM lines_down WHERE source = 'reddit' AND everybody AND back_at IS NULL")).rows.map((r) => r.line));

/** These lines, without the ones that are down for everybody. Not known (the database didn't answer): the last we knew, else as they came. */
export async function standing<T extends { id: string }>(lines: T[]): Promise<T[]> {
  if (!lines.length) return lines;
  if (!kept.now || Date.now() - kept.now.at >= KEEP_MS) {
    const was = kept.now?.ids;
    kept.now = { at: Date.now(), ids: readDown().catch((e) => (console.warn("[lines-down]", (e as Error).message), was ?? new Set<string>())) };
  }
  const ids = await kept.now.ids;
  return ids.size ? lines.filter((l) => !ids.has(l.id)) : lines;
}

/** Which episode a thread was last read for, by its id (reddit-place.ts threadsOf says, as it reads one). Only since this server started. */
const nights = ((globalThis as { gysThreadNights?: Map<string, { season: string; n: number }> }).gysThreadNights ??= new Map());
export function nightOfThreads(night: { season: string; n: number }, threads: { id: string }[]): void {
  for (const t of threads) {
    if (nights.size > 5_000) nights.delete(nights.keys().next().value!);
    nights.set(t.id, night);
  }
}
/** A comment's said this long before its episode's on, at the most (a thread's up early), and this long after. */
const EARLY_MS = 3 * 3_600_000;
const LATE_MS = 48 * 3_600_000;
/**
 * Whose night a line's from: its thread's episode, as it was read for one; else (the server's been started since) the episode of the season they're on that was on as it was said, by its schedule. Null for one
 * that isn't here: nobody's seen it, or it's gone with Reddit's copy.
 */
async function nightOf(line: string, season: string): Promise<{ season: string; episode: number; said: string } | null> {
  const { rows } = await pool.query<{ thread: string; said: string; at: Date }>("SELECT thread_id AS thread, left(body, 600) AS said, at FROM reddit_comments WHERE id = $1 LIMIT 1", [line]);
  if (!rows[0]) return null;
  const { thread, said, at } = rows[0];
  const its = nights.get(thread);
  if (its) return { season: its.season, episode: its.n, said };
  const on = (await seasonSchedules([season])).get(season)?.episodes.filter((e) => ((t) => !!e.airAt && at.getTime() > t - EARLY_MS && at.getTime() < t + LATE_MS)(Date.parse(e.airAt ?? "")));
  return on?.length ? { season, episode: on.at(-1)!.number, said } : null;
}

/** A line taken down by somebody: whether it's gone for everybody, or only from them. The same one twice is once. */
export async function takeDown(userId: string, body: { season?: unknown; episode?: unknown; line?: unknown }, from: string | null = null): Promise<{ everybody: boolean }> {
  const { season, episode, line } = body;
  if (typeof season !== "string" || !isUuid(season) || !Number.isInteger(episode) || (episode as number) < 1) throw new HttpError(400, "Which episode?");
  if (typeof line !== "string" || !/^[0-9a-z]{3,20}$/.test(line)) throw new HttpError(400, "Which line?");
  const night = await nightOf(line, season);
  if (!night) throw new HttpError(404, "That one’s gone already", { why: "none" });
  const here = `${from}|${night.season}|${night.episode}`;
  const everybody = await tx(async (db) => {
    // One of theirs at a time: sixty at once are counted one after another.
    await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`lines:${userId}`]);
    const { rows: had } = await db.query<{ everybody: boolean }>("SELECT everybody AND back_at IS NULL AS everybody FROM lines_down WHERE by_user = $1 AND source = 'reddit' AND line = $2", [userId, line]);
    if (had[0]) return had[0].everybody;
    const { rows } = await db.query<{ room: boolean }>(
      `SELECT (SELECT count(*) FROM lines_down d WHERE d.by_user = $1 AND d.season_id = $3 AND d.episode = $4 AND d.everybody) < $5
              AND (SELECT count(*) FROM lines_down d WHERE d.by_user = $1 AND d.everybody AND d.at > now() - interval '1 day') < $6
              AND NOT EXISTS (SELECT 1 FROM lines_down d WHERE d.source = 'reddit' AND d.line = $2 AND d.back_at IS NOT NULL) AS room`,
      [userId, line, night.season, night.episode, EACH, EACH_A_DAY]
    );
    const all = rows[0].room && (!from || (places.episode.may(here) && places.day.may(from)));
    if (all && from) {
      places.episode.one(here);
      places.day.one(from);
    }
    await db.query("INSERT INTO lines_down (source, line, season_id, episode, said, by_user, everybody) VALUES ('reddit', $2, $3, $4, $5, $1, $6)", [userId, line, night.season, night.episode, night.said, all]);
    return all;
  });
  if (everybody) kept.now = null;
  return { everybody };
}

/** What's hidden from them alone on a season these few days, by its id. (Reddit's copy is here for two, and which episode a line's counted under is its own to say: takeDown.) */
export async function hiddenFor(userId: string, season: string | null, episode: number): Promise<string[]> {
  if (!season || !isUuid(season) || !Number.isInteger(episode)) throw new HttpError(400, "Which episode?");
  const { rows } = await pool.query<{ line: string }>("SELECT line FROM lines_down WHERE by_user = $1 AND season_id = $2 AND at > now() - interval '4 days' AND (NOT everybody OR back_at IS NOT NULL)", [userId, season]);
  return rows.map((r) => r.line);
}

// ---------- the desk ----------

export interface LineDown {
  line: string;
  /** What it said; null: we hadn't kept it, or (`held`) they're still watching that season, and a line's often taken down for what it gives away. */
  said: string | null;
  held?: true;
  /** "Survivor 51", and the episode it was under. */
  show: string | null;
  episode: number | null;
  /** When it was first taken down, and by how many. Never who. */
  at: string;
  by: number;
  /** Put back: it stands. */
  back: string | null;
}
/** What's been taken down for everybody in thirty days, the latest first. */
export async function linesDesk(adminId: string): Promise<LineDown[]> {
  const { rows } = await pool.query(
    `SELECT d.line, min(d.season_id::text) AS season, (SELECT max(e.number) FROM season_episodes e WHERE e.season_id = min(d.season_id::text)::uuid AND e.air_at <= now()) AS aired, max(d.said) AS said, min(d.at) AS at, count(*)::int AS by, max(d.back_at) AS back, min(d.episode) AS episode, min(s.name || ' ' || COALESCE(ss.called, ss.season_number::text)) AS show
       FROM lines_down d LEFT JOIN show_seasons ss ON ss.id = d.season_id LEFT JOIN shows s ON s.id = ss.show_id
      WHERE d.everybody AND d.at > now() - interval '30 days' GROUP BY d.source, d.line ORDER BY min(d.at) DESC LIMIT 100`
  );
  const seen = new Map(await Promise.all([...new Set(rows.flatMap((r) => (r.season ? [r.season as string] : [])))].map(async (id) => [id, await deskSeenThrough(adminId, id)] as const)));
  const held = (r: (typeof rows)[number]) => !!r.said && !!r.season && (seen.get(r.season) ?? 0) < Math.max(r.aired ?? 0, r.episode ?? 0);
  return rows.map((r) => ({ line: r.line, said: held(r) ? null : r.said, ...(held(r) ? { held: true as const } : {}), show: r.show, episode: r.episode, at: r.at.toISOString(), by: r.by, back: r.back?.toISOString() ?? null }));
}
/** Put back, for good: whoever takes it down from here only hides it from themselves. */
export async function putBack(adminId: string, line: unknown): Promise<void> {
  const { rowCount } = await pool.query("UPDATE lines_down SET back_at = now(), back_by = $2 WHERE line = $1 AND everybody AND back_at IS NULL", [String(line ?? ""), adminId]);
  if (!rowCount) throw new HttpError(404, "That one’s back already");
  kept.now = null;
}
