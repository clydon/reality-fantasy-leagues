import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/http-error";
import { bestComments, newestComments, openComments, redditFor, redditOn, windowComments, type RedditComment, type RedditThread } from "@/lib/server/reddit";
import { askedPlace, beforeIt, openingKept, openingOf, readPlace, threadsOf } from "@/lib/server/reddit-place";

// A game's Reddit threads and their newest comments, for the live view's line and room (docs/PLAN-live-view.md slices 3-4; the
// reader: src/lib/server/reddit.ts). GET `?league=&teams=ABBR,ABBR&names=Short,Short&at=<the game's start, ISO>`: each team's subreddit's game thread
// (the other team's too: the room can mix them), and their newest comments merged. The same for everyone, so it's open signed out
// and shared at the edge for 20 s (stale for a minute while it asks again). With no Reddit here (no app ID), or no thread, empty.
// `&from=&to=` (ms): someone behind live, the kept copy around their moment instead of the newest.
// `&upto=` (ms, a whole minute): somebody coming in, or gone to another moment, who has it all at once, as an episode's does (/api/reddit/episode): `history` from
// before there (its most upvoted, and what's kept: a game's thread is never read whole for it), the `comments` around it, `next`, `away`.
// `&best=<from>-<to>,...` (ms, whole minutes; at most 24 parts): the recap (BACKLOG 306), each thread's most voted comment in each
// part of the game (`best`, each with its part's index), the user's rule: one from each team's subreddit a part.
// A thread somebody added by hand (/api/reddit/pick) is in it where the finder has none; `&t=` (ids), those the asker's own couch added,
// each in its subreddit's place; each added one is marked `added`. `&v=` (when you last added one) is only a fresh key at the edge.
/** Someone behind live asks for the comments around their moment: `from` and `to` (ms, whole minutes, so viewers near one moment
 *  share an answer at the edge). Null for live (the newest), unless it's a part asked for whole (`whole`: a stretch of the talk opened). */
function windowOf(q: URLSearchParams): { from: number; to: number } | null {
  const from = Number(q.get("from"));
  const to = Number(q.get("to"));
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 30 * 60_000) return null;
  return to < Date.now() - (q.has("whole") ? 0 : 2 * 60_000) ? { from, to } : null;
}

/** The recap's parts (`best`): from-to pairs in ms, each under 3 hours, at most 24. Null when not asked (or not readable). */
function partsOf(q: URLSearchParams): { from: number; to: number }[] | null {
  const raw = q.get("best");
  if (!raw) return null;
  const parts = raw
    .split(",")
    .slice(0, 24)
    .map((x) => x.split("-").map(Number))
    .filter(([f, t]) => Number.isFinite(f) && Number.isFinite(t) && t > f && t - f <= 3 * 3_600_000)
    .map(([from, to]) => ({ from, to }));
  return parts.length ? parts : null;
}

export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const asked = askedPlace((k) => q.get(k));
  if (!("league" in asked)) throw new HttpError(400, "Say which game: ?league=&teams=&at=");
  const base = redditFor(req);
  // Each team's subreddit, and the finder's thread there (reddit-place.ts).
  const place = await readPlace(asked, base);
  const { subs } = place;
  const open = openingOf(q, null);
  if (!redditOn(base)) return NextResponse.json({ threads: [] as RedditThread[], comments: [] as RedditComment[], subs }, { headers: { "Cache-Control": "public, s-maxage=600" } });
  const threads = await threadsOf(place, q.get("t"));
  const parts = partsOf(q);
  if (parts) {
    const best = (await Promise.all(threads.map((t) => bestComments(t, parts, base).catch(() => [])))).flat().sort((a, b) => a.at - b.at);
    return NextResponse.json({ threads, best, subs }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } });
  }
  if (open) {
    if (!threads.length && !place.before?.length) return NextResponse.json({ threads, history: [], comments: [], subs, ...(place.away && { away: true }) }, { headers: { "Cache-Control": `public, s-maxage=${place.away ? 5 : 20}` } });
    const reads = await Promise.all(threads.map((t) => openComments(t, { ...open, begins: place.at ?? 0, whole: false }, base)));
    const filling = reads.some((r) => r.filling);
    const away = !!reads.length && reads.every((r) => r.away);
    // What people said before it (note 1200).
    const before = await beforeIt(place, threads, reads, open, place.at ?? 0, base);
    return NextResponse.json(
      {
        threads,
        before: before.threads,
        history: [...reads.flatMap((r) => r.history), ...before.history].sort((x, y) => x.at - y.at),
        comments: reads.flatMap((r) => r.comments).sort((x, y) => x.at - y.at),
        next: reads.flatMap((r, i) => (r.next == null ? [] : [{ sub: threads[i].sub, at: r.next }])),
        filling,
        upto: open.upto,
        counts: [...reads.map((r) => r.counts), ...before.counts],
        ...(away && { away }),
        subs,
      },
      { headers: { "Cache-Control": openingKept({ upto: open.upto, filling, away }) } }
    );
  }
  // Behind live (`from`, `to`): the kept copy around their moment (migration 0461), else the newest.
  const win = windowOf(q);
  const lists = await Promise.all(threads.map((t) => (win ? windowComments(t, win.from, win.to, base) : newestComments(t, base))));
  const comments = lists.flat().sort((a, b) => a.at - b.at);
  return NextResponse.json({ threads, comments, subs }, { headers: { "Cache-Control": "public, s-maxage=10, stale-while-revalidate=30" } });
});
