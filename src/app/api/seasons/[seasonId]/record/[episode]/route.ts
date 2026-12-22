import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { episodeShapes } from "@/lib/server/episode-record";

// One episode's shapes for the Episodes tab (episode-record.ts episodeShapes): the show's parts and moments by name, who was in it, their
// groups. 403 before you've seen it.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string; episode: string }> }) => {
  const { seasonId, episode } = await params;
  return NextResponse.json(await episodeShapes(await requireAuth(req), seasonId, episode));
});
