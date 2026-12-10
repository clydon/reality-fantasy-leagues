import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isApprovedUser, isUuid, requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/http-error";
import { seasonSchedules } from "@/lib/server/schedule";
import { clearPick, episodeKey, gameKey, redditFor, redditOn, setPick, threadById, threadIdOf } from "@/lib/server/reddit";

// A Reddit thread pasted for an episode or a game (migration 0475; the user, 2026-12-09: "Says there isn't a reddit thread. Definitely
// is. We should have a way to manually enter in one. Or two if opposing teams for sports"). Signed in.
// POST { season, n, link } (an episode) or { league, teams: [ABBR, ABBR], at: ISO, link } (a game): the thread the link names, checked
// with Reddit (a real thread, posted from a day before the airtime or start to twelve hours after), stands for its subreddit there for
// everyone watching; answers { thread }. A third subreddit takes the oldest pasted one's place (two at most: a game's two teams).
// DELETE { ...the same, sub }: puts a pasted thread back (the finder looks again in that subreddit).

type Body = { season?: unknown; n?: unknown; league?: unknown; teams?: unknown; at?: unknown; link?: unknown; sub?: unknown };

/** The episode's or the game's key, and its airtime or start (ms). */
async function placeOf(b: Body): Promise<{ key: string; at: number }> {
  if (typeof b.season === "string") {
    const n = Number(b.n);
    if (!isUuid(b.season) || !Number.isInteger(n) || n < 1) throw new HttpError(400, "Say which episode: { season, n }");
    const ep = (await seasonSchedules([b.season])).get(b.season)?.episodes.find((e) => e.number === n);
    const at = ep?.airAt ? Date.parse(ep.airAt) : NaN;
    if (!Number.isFinite(at)) throw new HttpError(409, "This episode has no airtime yet, so its thread can't be lined up with it.");
    return { key: episodeKey(b.season, n), at };
  }
  const league = typeof b.league === "string" ? b.league.toLowerCase() : "";
  const teams = (Array.isArray(b.teams) ? b.teams : []).filter((t): t is string => typeof t === "string" && /^[A-Za-z]{1,5}$/.test(t)).slice(0, 2);
  const at = Date.parse(typeof b.at === "string" ? b.at : "");
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league) || !teams.length || !Number.isFinite(at)) throw new HttpError(400, "Say which game: { league, teams, at }");
  return { key: gameKey(league, teams, at), at };
}

export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  if (!isApprovedUser(user)) throw new HttpError(403, "Your account isn't open yet.");
  const b = (await req.json().catch(() => ({}))) as Body;
  const { key, at } = await placeOf(b);
  const base = redditFor(req);
  if (!redditOn(base)) throw new HttpError(503, "Reddit isn't set up here.");
  const link = typeof b.link === "string" ? b.link.slice(0, 500) : "";
  const id = await threadIdOf(link, base);
  if (!id) throw new HttpError(400, "That isn't a Reddit thread's link. Open the thread and copy its link.");
  const thread = await threadById(id, base);
  if (!thread) throw new HttpError(404, "Reddit has no thread at that link (it may have been taken down).");
  if (thread.at < at - 24 * 3_600_000 || thread.at > at + 12 * 3_600_000)
    throw new HttpError(409, `That thread wasn't posted around ${typeof b.season === "string" ? "this episode's airtime" : "this game's start"}. Is it the right one?`);
  const kept = { sub: thread.sub, id: thread.id, title: thread.title, url: thread.url };
  await setPick(key, kept, user.id);
  return NextResponse.json({ thread: { ...kept, pasted: true } });
});

export const DELETE = apiRoute(async (req) => {
  const user = await requireAuth(req);
  if (!isApprovedUser(user)) throw new HttpError(403, "Your account isn't open yet.");
  const b = (await req.json().catch(() => ({}))) as Body;
  const { key } = await placeOf(b);
  const sub = typeof b.sub === "string" && /^\w{2,24}$/.test(b.sub) ? b.sub : null;
  if (!sub) throw new HttpError(400, "Say which subreddit's thread: { sub }");
  await clearPick(key, sub);
  return NextResponse.json({ ok: true });
});
