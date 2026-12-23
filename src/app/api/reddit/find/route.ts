import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { isUsable } from "@/lib/reddit-added";
import { offeredThreads, redditFor, redditOn, threadById, threadIdOf, type OfferedThread } from "@/lib/server/reddit";
import { askedPlace, readPlace } from "@/lib/server/reddit-place";

// Finding a Reddit thread to add to a watch along by hand (docs/PLAN-watch-along-talk.md, slice 3). Signed in; asked only while the panel's
// open, and Reddit's answers kept a minute for everyone (reddit.ts offeredThreads). GET with the place ({ season, n } or { league, teams,
// names, at }) and:
//   nothing more   the likely live threads in the subreddits the app reads here, then the busiest
//   &q=words       those subreddits' threads with those words
//   &link=         the thread a link names, in any subreddit
//   &upto=ms       behind live, their moment: no thread posted after it is given, since a title can tell what happens
// Answers { threads: [{ id, sub, title, url, at, count }], why }: `why`, in words, when there's nothing to give.

const nothing = (why: string | null) => NextResponse.json({ threads: [] as OfferedThread[], why });

export const GET = apiRoute(async (req) => {
  await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const asked = askedPlace((k) => q.get(k));
  const base = redditFor(req);
  if (!redditOn(base)) return nothing("Reddit isn't set up here.");
  const upto = Number(q.get("upto")) || Infinity;
  const place = await readPlace(asked, base);
  if (place.at == null) return nothing("This episode has no airtime yet, so a thread can't be lined up with it.");
  const link = q.get("link")?.slice(0, 500);
  if (link) {
    const id = await threadIdOf(link, base);
    if (!id) return nothing("That link doesn't go to a Reddit thread.");
    const t = await threadById(id, base);
    if (!t) return nothing("Reddit has no thread at that link.");
    if (t.at > upto) return nothing("That thread was posted later than where you are, and its title could give something away. Add it once you're there.");
    if (!isUsable(t.at, place.at)) return nothing(`That thread wasn't posted near ${"season" in asked ? "this episode's airtime" : "this game's start"}.`);
    return NextResponse.json({ threads: [t], why: null });
  }
  if (!place.subs.length) return nothing("No subreddit's set for this one. Paste a thread's link.");
  const got = await offeredThreads(place.subs, { q: q.get("q")?.trim().slice(0, 80) || null, at: place.at, show: "season" in asked }, base);
  if (!got) return nothing("Reddit didn't answer. Try again in a moment, or paste a link.");
  return NextResponse.json({ threads: got.filter((t) => t.at <= upto).slice(0, 8), why: null });
});
