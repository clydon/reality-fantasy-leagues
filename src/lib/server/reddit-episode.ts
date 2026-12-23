import { pool } from "./db";
import type { RedditThread } from "./reddit";
import { readPlace, threadsOf } from "./reddit-place";

// An episode's Reddit threads for the night it aired, on Channels (api/reddit/night): the finder's, and any added for everyone (reddit-place.ts, as
// the watch along's own read is).

export interface EpisodeThreads {
  threads: (RedditThread & { added?: true })[];
  subs: string[];
  /** The episode's airtime as the app has it (ms), and the one its comments are timed from; null with none. */
  airAt: number | null;
  at: number;
  /** The season's cast by name, for Hide names (Settings): names alone, everyone the season has had, so nothing says who's still in. */
  names: string[];
}

export async function episodeThreads(season: string, n: number, base?: string): Promise<EpisodeThreads> {
  const place = await readPlace({ season, n }, base);
  const { at: airAt, subs, found } = place;
  const threads = airAt == null ? [] : await threadsOf(place, null);
  if (airAt == null || !threads.length) return { threads: [], subs, airAt, at: airAt ?? 0, names: [] };
  // A thread posted hours before the schedule's airtime (a streaming drop at 3 AM kept at a placeholder noon): its comments timed from
  // when it was posted, which is before the episode began, so none comes earlier than it was said. One posted hours after keeps the
  // airtime (timed from there, they only come later).
  const posted = found[0]?.at;
  const at = posted != null && posted < airAt - 3 * 3_600_000 ? posted : airAt;
  const { rows: castRows } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name", [season]);
  return { threads, subs: [...new Set([...threads.map((t) => t.sub), ...subs])], airAt, at, names: castRows.map((r) => r.name as string) };
}
