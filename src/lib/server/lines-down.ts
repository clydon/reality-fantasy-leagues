import { isUuid } from "./auth-helpers";
import { deskSeenThrough } from "./guard";
import { HttpError } from "./http-error";
import { pool } from "./pool";

// Taking a line down (docs/PLAN-lobbies.md, "What's said in one"; migration 0547): one tap in a watch along, and it's off everybody's feed for good. No reason's asked and nobody's told who.
//
//   takeDown   up to five an episode from one person, and ten from one connection, go for everybody; past that, or once an admin has put one back, it's hidden from them alone
//   standing   THE ONE PLACE THAT FILTERS: every read of Reddit's comments hands its list through it (reddit.ts), so whatever shows them, on the page, a room or the front, has none that's down
//   hiddenFor  the ones only they don't want, for their own phone to leave out: what Reddit said is one answer shared by everybody
//   linesDesk  what's down, for the desk, and Put it back

/** What one person may take off everybody's feed in an episode; and one connection, however many people are on it: a guest's an account anybody can make another of. */
export const EACH = 5;
export const PLACE = 10;
/** The lines each connection's taken down, by episode. In this process and nowhere else: no address is written down (letters-gate.ts). */
const places = ((globalThis as { gysLinesFrom?: Map<string, Set<string>> }).gysLinesFrom ??= new Map());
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

/** A line taken down by somebody: whether it's gone for everybody, or only from them. The same one twice is once. */
export async function takeDown(userId: string, body: { season?: unknown; episode?: unknown; line?: unknown }, from: string | null = null): Promise<{ everybody: boolean }> {
  const { season, episode, line } = body;
  if (typeof season !== "string" || !isUuid(season) || !Number.isInteger(episode) || (episode as number) < 1) throw new HttpError(400, "Which episode?");
  if (typeof line !== "string" || !/^[0-9a-z]{3,20}$/.test(line)) throw new HttpError(400, "Which line?");
  const key = `${from}|${season}|${episode}`;
  const here = from ? (places.get(key) ?? new Set<string>()) : null;
  const room = !here || here.has(line) || here.size < PLACE;
  const { rows } = await pool.query<{ everybody: boolean }>(
    `INSERT INTO lines_down (source, line, season_id, episode, said, by_user, everybody)
     SELECT 'reddit', $2, ss.id, $4, (SELECT left(c.body, 600) FROM reddit_comments c WHERE c.id = $2 LIMIT 1), $1,
            $6 AND (SELECT count(*) FROM lines_down d WHERE d.by_user = $1 AND d.season_id = ss.id AND d.episode = $4 AND d.everybody) < $5
            AND NOT EXISTS (SELECT 1 FROM lines_down d WHERE d.source = 'reddit' AND d.line = $2 AND d.back_at IS NOT NULL)
       FROM show_seasons ss WHERE ss.id = $3
     ON CONFLICT (by_user, source, line) DO UPDATE SET at = lines_down.at RETURNING everybody AND back_at IS NULL AS everybody`,
    [userId, line, season, episode, EACH, room]
  );
  if (!rows[0]) throw new HttpError(404, "Show not found");
  if (rows[0].everybody) {
    kept.now = null;
    if (here) {
      if (places.size > 20_000) places.delete(places.keys().next().value!);
      places.set(key, here.add(line));
    }
  }
  return rows[0];
}

/** What's hidden from them alone on an episode, by its id. */
export async function hiddenFor(userId: string, season: string | null, episode: number): Promise<string[]> {
  if (!season || !isUuid(season) || !Number.isInteger(episode)) throw new HttpError(400, "Which episode?");
  const { rows } = await pool.query<{ line: string }>("SELECT line FROM lines_down WHERE by_user = $1 AND season_id = $2 AND episode = $3 AND (NOT everybody OR back_at IS NOT NULL)", [userId, season, episode]);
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
