import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { pool } from "@/lib/server/db";
import { HttpError } from "@/lib/server/http-error";
import { historyComments, newestComments, redditFor, redditOn, windowComments, type RedditComment, type RedditThread } from "@/lib/server/reddit";
import { askedPlace, readPlace, threadsOf } from "@/lib/server/reddit-place";

// An episode's Reddit thread and its newest comments, for a show's watch along (docs/PLAN-live-view.md, Reddit for shows; the reader:
// src/lib/server/reddit.ts). GET `?season=&n=`: the show's subreddits (shows.subreddit, set on the desk, one or more; none set, the
// show's own found on Reddit by its name), the episode's airtime (the season's schedule), its season's number and its edition's
// country (the show's listing) find its live discussion thread in each. The same for everyone: open signed out and shared at the edge 20 s. No
// subreddit, no Reddit here or no thread: empty, with `airAt` (a comment's moment is its time less the airtime). A thread somebody
// added by hand (/api/reddit/pick) is in it where the finder has none; `&t=` (ids), those the asker's own couch added, each in its
// subreddit's place; each added one is marked `added`. `&v=` (when you last added one) is only a fresh key at the edge.
/** Someone behind live asks for the comments around their moment: `from` and `to` (ms, whole minutes, so viewers near one moment
 *  share an answer at the edge). Null for live (the newest), unless it's a part asked for whole (`whole`: a stretch of the talk opened). */
function windowOf(q: URLSearchParams): { from: number; to: number } | null {
  const from = Number(q.get("from"));
  const to = Number(q.get("to"));
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 30 * 60_000) return null;
  return to < Date.now() - (q.has("whole") ? 0 : 2 * 60_000) ? { from, to } : null;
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
  const asked = askedPlace((k) => q.get(k));
  if (!("season" in asked)) throw new HttpError(400, "Say which episode: ?season=&n=");
  const base = redditFor(req);
  // The show's subreddits, its airtime, and the finder's thread in each (reddit-place.ts).
  const place = await readPlace(asked, base);
  const { at: airAt, subs, found } = place;
  const none = { threads: [] as RedditThread[], comments: [] as RedditComment[], subs, airAt };
  if (airAt == null || !redditOn(base)) return NextResponse.json(none, { headers: { "Cache-Control": "public, s-maxage=60" } });
  const threads = await threadsOf(place, q.get("t"));
  if (!threads.length) return NextResponse.json(none, { headers: { "Cache-Control": "public, s-maxage=60" } });
  // A thread posted hours before the schedule's airtime (a streaming drop at 3 AM kept at a placeholder noon): its comments timed from
  // when it was posted, which is before the episode began, so none comes earlier than it was said. One posted hours after keeps the
  // airtime (timed from there, they only come later).
  const posted = found[0]?.at;
  const at = posted != null && posted < airAt - 3 * 3_600_000 ? posted : airAt;
  const subsNow = [...new Set([...threads.map((t) => t.sub), ...subs])];
  // The season's cast by name, for Hide names (Settings): names alone, everyone the season has had, so nothing says who's still in.
  const { rows: castRows } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name", [asked.season]);
  const names = castRows.map((r) => r.name as string);
  // Opening at a mark (`upto`): every comment up to it at their pace, from the thread's start (historyComments). Asked again while
  // it's still `filling` (a short edge life then), and kept at the edge once it's whole.
  const hist = historyOf(q);
  if (hist) {
    const reads = await Promise.all(threads.map((t) => historyComments(t, hist.upto, hist.pace, base)));
    const history = reads.flatMap((r) => r.list).sort((a, b) => a.at - b.at);
    const filling = reads.some((r) => r.filling);
    // `upto` and `counts` (ten seconds at a time, every comment): what a folded stretch of the talk says it holds.
    return NextResponse.json({ threads, history, filling, upto: hist.upto, counts: reads.map((r) => r.counts), subs: subsNow, airAt: at, names }, { headers: { "Cache-Control": filling ? "public, s-maxage=3" : "public, s-maxage=300, stale-while-revalidate=600" } });
  }
  // Behind live (`from`, `to`): the kept copy around their place in the episode (migration 0461), else the newest.
  const win = windowOf(q);
  const lists = await Promise.all(threads.map((t) => (win ? windowComments(t, win.from, win.to, base, 10) : newestComments(t, base))));
  const comments = lists.flat().sort((a, b) => a.at - b.at);
  return NextResponse.json({ threads, comments, subs: subsNow, airAt: at, names }, { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=60" } });
});
