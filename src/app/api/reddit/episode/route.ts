import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isUuid } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/http-error";
import { episodeThreads } from "@/lib/server/reddit-episode";
import { historyComments, newestComments, redditFor, windowComments, type RedditComment } from "@/lib/server/reddit";

// An episode's Reddit thread and its newest comments, for a show's watch along (docs/PLAN-live-view.md, Reddit for shows; the reader:
// src/lib/server/reddit.ts). GET `?season=&n=`: the show's subreddits (shows.subreddit, set on the desk, one or more; none set, the
// show's own found on Reddit by its name), the episode's airtime (the season's schedule), its season's number and its edition's
// country (the show's listing) find its live discussion thread in each. The same for everyone: open signed out and shared at the edge 20 s. No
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

/** Opening at a mark (or jumping to one): `upto` (ms, a whole minute, past) and the chat's pace (`all`, or how many a minute). */
function historyOf(q: URLSearchParams): { upto: number; pace: "all" | number } | null {
  const upto = Number(q.get("upto"));
  if (!q.has("upto") || !Number.isFinite(upto) || upto <= 0 || upto > Date.now()) return null;
  const p = q.get("pace");
  const n = Number(p);
  return { upto, pace: p === "all" ? "all" : Number.isInteger(n) && n >= 1 && n <= 60 ? n : 5 };
}

export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const season = q.get("season") ?? "";
  const n = Number(q.get("n"));
  if (!isUuid(season) || !Number.isInteger(n) || n < 1) throw new HttpError(400, "Say which episode: ?season=&n=");
  const base = redditFor(req);
  const { threads, subs, airAt, at, names } = await episodeThreads(season, n, base);
  if (!threads.length) return NextResponse.json({ threads, comments: [] as RedditComment[], subs, airAt }, { headers: { "Cache-Control": "public, s-maxage=60" } });
  // Opening at a mark (`upto`): every comment up to it at their pace, from the thread's start (historyComments). Asked again while
  // it's still `filling` (a short edge life then), and kept at the edge once it's whole.
  const hist = historyOf(q);
  if (hist) {
    const reads = await Promise.all(threads.map((t) => historyComments(t, hist.upto, hist.pace, base)));
    const history = reads.flatMap((r) => r.list).sort((a, b) => a.at - b.at);
    const filling = reads.some((r) => r.filling);
    return NextResponse.json({ threads, history, filling, subs, airAt: at, names }, { headers: { "Cache-Control": filling ? "public, s-maxage=3" : "public, s-maxage=300, stale-while-revalidate=600" } });
  }
  // Behind live (`from`, `to`): the kept copy around their place in the episode (migration 0461), else the newest.
  const win = windowOf(q);
  const lists = await Promise.all(threads.map((t) => (win ? windowComments(t, win.from, win.to, base, 10) : newestComments(t, base))));
  const comments = lists.flat().sort((a, b) => a.at - b.at);
  return NextResponse.json({ threads, comments, subs, airAt: at, names }, { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=60" } });
});
