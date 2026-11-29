import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isUuid } from "@/lib/server/auth-helpers";
import { pool } from "@/lib/server/db";
import { HttpError } from "@/lib/server/http-error";
import { seasonSchedules } from "@/lib/server/schedule";
import { findEpisodeThread, newestComments, redditFor, redditOn, windowComments, type RedditComment, type RedditThread } from "@/lib/server/reddit";

// An episode's Reddit thread and its newest comments, for a show's watch along (docs/PLAN-live-view.md, Reddit for shows; the reader:
// src/lib/server/reddit.ts). GET `?season=&n=`: the show's subreddit (shows.subreddit, set on the desk) and the episode's airtime
// (the season's schedule) find its live discussion thread. The same for everyone: open signed out and shared at the edge 20 s. No
// subreddit, no Reddit here or no thread: empty, with `airAt` (a comment's moment is its time less the airtime).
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
  const ep = sub ? (await seasonSchedules([season])).get(season)?.episodes.find((e) => e.number === n) : null;
  const airAt = ep?.airAt ? Date.parse(ep.airAt) : null;
  const base = redditFor(req);
  const none = { threads: [] as RedditThread[], comments: [] as RedditComment[], subs: sub ? [sub] : [], airAt };
  if (!sub || airAt == null || !redditOn(base)) return NextResponse.json(none, { headers: { "Cache-Control": "public, s-maxage=300" } });
  const thread = await findEpisodeThread(sub, airAt, n, base).catch(() => null);
  if (!thread) return NextResponse.json(none, { headers: { "Cache-Control": "public, s-maxage=60" } });
  // Behind live (`from`, `to`): the kept copy around their place in the episode (migration 0461), else the newest.
  const win = windowOf(q);
  const comments = (win ? await windowComments(thread, win.from, win.to, base) : await newestComments(thread, base)).sort((a, b) => a.at - b.at);
  return NextResponse.json({ threads: [thread], comments, subs: [sub], airAt }, { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=60" } });
});
