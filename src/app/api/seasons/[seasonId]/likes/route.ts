import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { requireSeason } from "@/lib/server/couches";
import { putLikeAway, seasonLikes } from "@/lib/server/likes";

// "If you like" on a show (likes.ts), on a couch (`?couch=`):
//   GET   this week's trivia and the next episode's calls, where there's one of yours to do
//   POST  { what, on }: one put away for its round or its episode, or brought back
type Params = { params: Promise<{ seasonId: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const couchId = new URL(req.url).searchParams.get("couch");
  await requireSeason(user, seasonId, couchId);
  return NextResponse.json(await seasonLikes(user, seasonId, couchId));
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  await requireSeason(user, seasonId, null);
  await putLikeAway(user, seasonId, (await req.json().catch(() => ({}))) as { what?: unknown; on?: unknown });
  return NextResponse.json({ ok: true });
});
