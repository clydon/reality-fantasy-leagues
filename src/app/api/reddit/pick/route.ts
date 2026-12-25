import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isApprovedUser, isUuid, requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/http-error";
import { guestOn } from "@/lib/server/letters";
import { isUsable, type Whose } from "@/lib/reddit-added";
import { redditFor, redditOn, threadById, threadIdOf } from "@/lib/server/reddit";
import { addedFor, addThread, askedPlace, readPlace, takeOut } from "@/lib/server/reddit-place";

// Reddit threads people add to an episode's or a game's watch along by hand (docs/PLAN-watch-along-talk.md, "Who gets an added thread";
// the user, 2026-12-09: "Says there isn't a reddit thread. Definitely is. We should have a way to manually enter in one"). Signed in.
// The place, in the query or the body: { season, n } or { league, teams: [ABBR, ABBR], names, at: ISO }; `couch`, the couch they're on.
// GET     what's been added that you see: { added: [{ sub, id, title, url, whose, yours, by }] }.
// POST    { ...place, couch, link }: checked with Reddit, then kept for whoever it's for: everyone only where the app reads that subreddit
//         here and has no thread in it, so nobody swaps the real one for everyone; else you and your couch, in its place there. Answers
//         { thread, whose }. Not from somebody on that league's game by a friend's four letters (letters.ts guestOn).
// DELETE  { ...place, couch, sub, whose }: takes one out (everyone's, only whoever added it).

const bodyOf = async (req: Request) => (await req.json().catch(() => ({}))) as Record<string, unknown>;
const couchOf = (x: unknown) => (typeof x === "string" && isUuid(x) ? x : null);

export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  return NextResponse.json({ added: await addedFor(user, askedPlace((k) => q.get(k)), couchOf(q.get("couch"))) });
});

export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  if (!isApprovedUser(user)) throw new HttpError(403, "Your account isn't open yet.");
  const b = await bodyOf(req);
  const asked = askedPlace((k) => b[k]);
  // Somebody there by the couch's four letters adds none: it's the couch's own people who choose what's put in front of them.
  if ("league" in asked && (await guestOn(user.id, asked.league))) throw new HttpError(403, "Only the couch adds a thread here.");
  const base = redditFor(req);
  if (!redditOn(base)) throw new HttpError(503, "Reddit isn't set up here.");
  const id = await threadIdOf(typeof b.link === "string" ? b.link.slice(0, 500) : "", base);
  if (!id) throw new HttpError(400, "That link doesn't go to a Reddit thread.");
  const [place, thread] = await Promise.all([readPlace(asked, base), threadById(id, base)]);
  if (place.at == null) throw new HttpError(409, "This episode has no airtime yet, so its thread can't be lined up with it.");
  if (!thread) throw new HttpError(404, "Reddit has no thread at that link.");
  if (!isUsable(thread.at, place.at)) throw new HttpError(409, `That thread wasn't posted near ${"season" in asked ? "this episode's airtime" : "this game's start"}.`);
  const whose = await addThread(user, place, thread, couchOf(b.couch));
  return NextResponse.json({ thread: { sub: thread.sub, id: thread.id, title: thread.title, url: thread.url }, whose });
});

export const DELETE = apiRoute(async (req) => {
  const user = await requireAuth(req);
  if (!isApprovedUser(user)) throw new HttpError(403, "Your account isn't open yet.");
  const b = await bodyOf(req);
  const sub = typeof b.sub === "string" && /^\w{2,24}$/.test(b.sub) ? b.sub : null;
  const whose = ["everyone", "couch", "you"].includes(b.whose as string) ? (b.whose as Whose) : null;
  if (!sub || !whose) throw new HttpError(400, "Say which: { sub, whose }");
  await takeOut(user, askedPlace((k) => b[k]), sub, whose, couchOf(b.couch));
  return NextResponse.json({ ok: true });
});
