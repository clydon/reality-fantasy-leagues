import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/http-error";
import { findThread, newestComments, redditFor, redditOn, windowComments, type RedditComment, type RedditThread } from "@/lib/server/reddit";
import { subredditOf } from "@/lib/sports/subreddits";

// A game's Reddit threads and their newest comments, for the live view's line and room (docs/PLAN-live-view.md slices 3-4; the
// reader: src/lib/server/reddit.ts). GET `?league=&teams=ABBR,ABBR&names=Short,Short&at=<the game's start, ISO>`: each team's subreddit's game thread
// (the other team's too: the room can mix them), and their newest comments merged. The same for everyone, so it's open signed out
// and shared at the edge for 20 s (stale for a minute while it asks again). With no Reddit here (no app ID), or no thread, empty.
// `&from=&to=` (ms): someone behind live, the kept copy around their moment instead of the newest.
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
  const league = (q.get("league") ?? "").toLowerCase();
  const teams = (q.get("teams") ?? "").split(",").filter((t) => /^[A-Za-z]{1,5}$/.test(t)).slice(0, 2);
  const at = Date.parse(q.get("at") ?? "");
  // The two teams' short names ("Eagles", "Cowboys"): a thread names one of them.
  const names = (q.get("names") ?? "").split(",").map((n) => n.trim()).filter((n) => /^[\p{L}\p{N} .'&-]{2,30}$/u.test(n)).slice(0, 4);
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league) || !teams.length || !Number.isFinite(at)) throw new HttpError(400, "Say which game: ?league=&teams=&at=");
  const base = redditFor(req);
  const empty = { threads: [] as RedditThread[], comments: [] as RedditComment[], subs: [] as string[] };
  const subs = [...new Set(teams.map((t) => subredditOf(league, t)).filter((s): s is string => !!s))];
  if (!redditOn(base) || !subs.length) return NextResponse.json({ ...empty, subs }, { headers: { "Cache-Control": "public, s-maxage=600" } });
  const threads = (await Promise.all(subs.map((s) => findThread(s, at, names, base).catch(() => null)))).filter((t): t is RedditThread => !!t);
  // Behind live (`from`, `to`): the kept copy around their moment (migration 0461), else the newest.
  const win = windowOf(q);
  const lists = await Promise.all(threads.map((t) => (win ? windowComments(t, win.from, win.to, base) : newestComments(t, base))));
  const comments = lists.flat().sort((a, b) => a.at - b.at);
  return NextResponse.json({ threads, comments, subs }, { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=60" } });
});
