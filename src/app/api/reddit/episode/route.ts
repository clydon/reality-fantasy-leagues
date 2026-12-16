import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isUuid } from "@/lib/server/auth-helpers";
import { pool } from "@/lib/server/db";
import { HttpError } from "@/lib/server/http-error";
import { seasonSchedules } from "@/lib/server/schedule";
import { episodeKey, findEpisodeThread, newestComments, picksFor, redditFor, redditOn, windowComments, withPicks, type RedditComment, type RedditThread } from "@/lib/server/reddit";

// An episode's Reddit thread and its newest comments, for a show's watch along (docs/PLAN-live-view.md, Reddit for shows; the reader:
// src/lib/server/reddit.ts). GET `?season=&n=`: the show's subreddit (shows.subreddit, set on the desk) and the episode's airtime
// (the season's schedule) find its live discussion thread. The same for everyone: open signed out and shared at the edge 20 s. No
// subreddit, no Reddit here or no thread: empty, with `airAt` (a comment's moment is its time less the airtime). A thread someone
// pasted (/api/reddit/pick) stands for its subreddit; each pasted thread is marked `pasted`. `&v=` (a paste's time) is only a fresh
// key at the edge for whoever just pasted.
/** Someone behind live asks for the comments around their moment: `from` and `to` (ms, whole minutes, so viewers near one moment
 *  share an answer at the edge). Null for live (the newest). */
function windowOf(q: URLSearchParams): { from: number; to: number } | null {
  const from = Number(q.get("from"));
  const to = Number(q.get("to"));
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 30 * 60_000) return null;
  return to < Date.now() - 2 * 60_000 ? { from, to } : null;
}

export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const season = q.get("season") ?? "";
  const n = Number(q.get("n"));
  if (!isUuid(season) || !Number.isInteger(n) || n < 1) throw new HttpError(400, "Say which episode: ?season=&n=");
  const { rows } = await pool.query("SELECT s.subreddit FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [season]);
  const sub = (rows[0]?.subreddit as string | null) ?? null;
  // Its airtime as the app has it (the season's schedule: its weekly slot, else the episode's own: schedule.ts).
  const ep = (await seasonSchedules([season])).get(season)?.episodes.find((e) => e.number === n);
  const airAt = ep?.airAt ? Date.parse(ep.airAt) : null;
  const base = redditFor(req);
  const none = { threads: [] as RedditThread[], comments: [] as RedditComment[], subs: sub ? [sub] : [], airAt };
  if (airAt == null || !redditOn(base)) return NextResponse.json(none, { headers: { "Cache-Control": "public, s-maxage=60" } });
  const picked = await picksFor(episodeKey(season, n));
  const found = sub && !picked.some((p) => p.sub.toLowerCase() === sub.toLowerCase()) ? await findEpisodeThread(sub, airAt, n, base).catch(() => null) : null;
  const threads = withPicks(picked, [found]);
  if (!threads.length) return NextResponse.json(none, { headers: { "Cache-Control": "public, s-maxage=60" } });
  // Behind live (`from`, `to`): the kept copy around their place in the episode (migration 0461), else the newest.
  const win = windowOf(q);
  const lists = await Promise.all(threads.map((t) => (win ? windowComments(t, win.from, win.to, base, 10) : newestComments(t, base))));
  const comments = lists.flat().sort((a, b) => a.at - b.at);
  const subs = [...new Set([...threads.map((t) => t.sub), ...(sub ? [sub] : [])])];
  return NextResponse.json({ threads, comments, subs, airAt }, { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=60" } });
});
