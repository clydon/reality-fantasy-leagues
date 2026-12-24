import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { episodeNumber } from "@/lib/server/episode-gifs";
import { episodeTalk, sayOnEpisode } from "@/lib/server/episode-talk";

// What's said on an episode, for its page (docs/PLAN-talk.md slice 3; episode-talk.ts), on a couch (`?couch=`; without one, only your own):
//   GET   { lines, minutes, canSay } once you've seen it; before, { held }: whose words wait, and nothing else
//   POST  { text } says something about it; 403 before you've seen it
// One is taken back by DELETE .../watch/[n]/[id], wherever on the episode it was said.
type Params = { params: Promise<{ seasonId: string; n: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  return NextResponse.json(await episodeTalk(user, seasonId, new URL(req.url).searchParams.get("couch"), episodeNumber(n)));
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  const { text } = (await req.json().catch(() => ({}))) as { text?: unknown };
  return NextResponse.json({ line: await sayOnEpisode(user, seasonId, new URL(req.url).searchParams.get("couch"), episodeNumber(n), text) });
});
