import { NextResponse } from "next/server";
import { seenFrom } from "@/lib/game/day-only";
import { apiRoute } from "@/lib/server/api-route";
import { pool } from "@/lib/server/db";
import { HttpError } from "@/lib/server/http-error";
import { newestComments, openComments, redditFor, redditOn, windowComments, type RedditComment, type RedditThread } from "@/lib/server/reddit";
import { askedPlace, beforeIt, openingKept, openingOf, readPlace, threadsOf } from "@/lib/server/reddit-place";

// An episode's Reddit thread and its newest comments, for a show's watch along (docs/PLAN-live-view.md, Reddit for shows; the reader:
// src/lib/server/reddit.ts). GET `?season=&n=`: the show's subreddits (shows.subreddit, set on the desk, one or more; none set, the
// show's own found on Reddit by its name), the episode's airtime (the season's schedule), its season's number and its edition's
// country (the show's listing) find its live discussion thread in each. The same for everyone: open signed out and shared at the edge 20 s. No
// subreddit, no Reddit here or no thread: empty, with `airAt` (a comment's moment is its time less the airtime). A thread somebody
// added by hand (/api/reddit/pick) is in it where the finder has none; `&t=` (ids), those the asker's own couch added, each in its
// subreddit's place; each added one is marked `added`. `&v=` (when you last added one) is only a fresh key at the edge.
// Somebody coming in (or going to another moment) asks `&into=` (ms into the airing, whole minutes) or `&upto=`, once, and has it all (note 1199): `history` up to
// there, the `comments` around it as above, and where nothing's been said since the airtime, `next`: when the first is, each thread's. `away`: Reddit didn't answer.
/** Someone behind live asks for the comments around their moment: `from` and `to` (ms, whole minutes, so viewers near one moment
 *  share an answer at the edge). Null for live (the newest), unless it's a part asked for whole (`whole`: a stretch of the talk opened). */
function windowOf(q: URLSearchParams): { from: number; to: number } | null {
  const from = Number(q.get("from"));
  const to = Number(q.get("to"));
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 30 * 60_000) return null;
  return to < Date.now() - (q.has("whole") ? 0 : 2 * 60_000) ? { from, to } : null;
}

export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const asked = askedPlace((k) => q.get(k));
  if (!("season" in asked)) throw new HttpError(400, "Say which episode: ?season=&n=");
  const base = redditFor(req);
  // The show's subreddits, its airtime, and the finder's thread in each (reddit-place.ts).
  const place = await readPlace(asked, base);
  const { at: airAt, subs, found } = place;
  const none = { threads: [] as RedditThread[], comments: [] as RedditComment[], subs, airAt, ...(place.away && { away: true }) };
  if (airAt == null || !redditOn(base)) return NextResponse.json(none, { headers: { "Cache-Control": "public, s-maxage=60" } });
  const threads = await threadsOf(place, q.get("t"));
  // (Its thread isn't up yet: somebody waiting for it has what's being said in the one before it.)
  const only = !threads.length && !!place.before?.length && !!openingOf(q, airAt);
  if (!threads.length && !only) return NextResponse.json(none, { headers: { "Cache-Control": `public, s-maxage=${place.away ? 5 : 60}` } });
  // A thread posted hours before the schedule's airtime (a streaming drop at 3 AM kept at a placeholder noon): its comments timed from
  // when it was posted, which is before the episode began, so none comes earlier than it was said. One posted hours after keeps the
  // airtime (timed from there, they only come later).
  // (Its day alone known, whenever its thread went up that day was before it began, for anybody in it.)
  const posted = found[0]?.at;
  const dayAlone = seenFrom(airAt) !== airAt;
  const at = posted != null && posted < airAt - (dayAlone ? 0 : 3 * 3_600_000) ? posted : airAt;
  const subsNow = [...new Set([...threads.map((t) => t.sub), ...subs])];
  // The season's cast by name, for Hide names (Settings): names alone, everyone the season has had, so nothing says who's still in.
  const { rows: castRows } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name", [asked.season]);
  const names = castRows.map((r) => r.name as string);
  // Coming in, or gone to another moment: all of it at once (openComments). Asked again while it's still `filling`.
  const open = openingOf(q, at);
  if (open) {
    const reads = await Promise.all(threads.map((t) => openComments(t, { ...open, begins: at, whole: true }, base)));
    const filling = reads.some((r) => r.filling);
    const away = !only && reads.every((r) => r.away);
    // What people said before it (note 1200), where it's known when that ended: one out somewhere else first has only its own thread.
    const before = at === airAt && !dayAlone ? await beforeIt(place, threads, reads, open, at, base) : null;
    // `upto` and `counts` (ten seconds at a time, every comment): what a folded stretch of the talk says it holds.
    return NextResponse.json(
      {
        threads,
        before: before?.threads,
        history: [...reads.flatMap((r) => r.history), ...(before?.history ?? [])].sort((x, y) => x.at - y.at),
        comments: reads.flatMap((r) => r.comments).sort((x, y) => x.at - y.at),
        next: reads.flatMap((r, i) => (r.next == null ? [] : [{ sub: threads[i].sub, at: r.next }])),
        filling,
        upto: open.upto,
        counts: [...reads.map((r) => r.counts), ...(before?.counts ?? [])],
        ...(away && { away }),
        subs: subsNow,
        airAt: at,
        names,
      },
      { headers: { "Cache-Control": openingKept({ upto: open.upto, filling, away }) } }
    );
  }
  // Behind live (`from`, `to`): the kept copy around their place in the episode (migration 0461), else the newest.
  const win = windowOf(q);
  const lists = await Promise.all(threads.map((t) => (win ? windowComments(t, win.from, win.to, base, 10) : newestComments(t, base))));
  const comments = lists.flat().sort((a, b) => a.at - b.at);
  return NextResponse.json({ threads, comments, subs, airAt: at, names }, { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=60" } });
});
