import { pool } from "./db";
import { episodeKey, findEpisodeThread, picksFor, redditOn, subredditsFor, subsOf, withPicks, type RedditThread } from "./reddit";
import { seasonSchedules } from "./schedule";

// An episode's Reddit threads, found once for whoever reads them: a show's watch along (api/reddit/episode) and the night it aired, on Channels
// (api/reddit/night).

export interface EpisodeThreads {
  threads: (RedditThread & { pasted?: true })[];
  subs: string[];
  /** The episode's airtime as the app has it (ms), and the one its comments are timed from; null with none. */
  airAt: number | null;
  at: number;
  /** The season's cast by name, for Hide names (Settings): names alone, everyone the season has had, so nothing says who's still in. */
  names: string[];
}

export async function episodeThreads(season: string, n: number, base?: string): Promise<EpisodeThreads> {
  const { rows } = await pool.query(
    `SELECT s.subreddit, s.name, s.listing->>'country' AS country, s.listing->>'network' AS network, ss.season_number, ss.name AS season_name,
            ss.episode_count, ss.air_tz
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`,
    [season]
  );
  const show = rows[0] as
    | { subreddit: string | null; name: string; country: string | null; network: string | null; season_number: number | null; season_name: string | null; episode_count: number | null; air_tz: string | null }
    | undefined;
  // Its airtime as the app has it (the season's schedule: its weekly slot, else the episode's own: schedule.ts).
  const ep = (await seasonSchedules([season])).get(season)?.episodes.find((e) => e.number === n);
  const airAt = ep?.airAt ? Date.parse(ep.airAt) : null;
  const desk = subsOf(show?.subreddit);
  if (airAt == null || !show || !redditOn(base)) return { threads: [], subs: desk, airAt, at: airAt ?? 0, names: [] };
  // The desk's "-": no Reddit for it.
  const subs = show.subreddit === "-" ? [] : desk.length ? desk : await subredditsFor(show.name, show.country, base, show.network);
  const picked = await picksFor(episodeKey(season, n));
  const finale = /\bfinale\b/i.test(`${ep?.title ?? ""} ${ep?.note ?? ""}`) || (show.episode_count != null && n === show.episode_count);
  const ask = { n, airAt, season: show.season_number, show: show.name, country: show.country, names: show.season_name ?? "", finale, tz: show.air_tz };
  const found = await Promise.all(
    subs.filter((sub) => !picked.some((p) => p.sub.toLowerCase() === sub.toLowerCase())).map((sub) => findEpisodeThread(sub, ask, undefined, base).catch(() => null))
  );
  const threads = withPicks(picked, found);
  if (!threads.length) return { threads, subs, airAt, at: airAt, names: [] };
  // A thread posted hours before the schedule's airtime (a streaming drop at 3 AM kept at a placeholder noon): its comments timed from
  // when it was posted, which is before the episode began, so none comes earlier than it was said. One posted hours after keeps the
  // airtime (timed from there, they only come later).
  const posted = found.find((t) => !!t && threads.some((x) => x.id === t.id))?.at;
  const at = posted != null && posted < airAt - 3 * 3_600_000 ? posted : airAt;
  const { rows: castRows } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name", [season]);
  return { threads, subs: [...new Set([...threads.map((t) => t.sub), ...subs])], airAt, at, names: castRows.map((r) => r.name as string) };
}
