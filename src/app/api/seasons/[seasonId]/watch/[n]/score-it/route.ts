import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { scoreItFor } from "@/lib/server/score-it";

// Score it for episode n (docs/PLAN-community-scoring.md; score-it.ts), on a couch (`?couch=`): the season's entries, their words,
// and the cast and groups as the episode began. 403 for an episode past your next one; 409 before it airs or with no rulebook.
type Params = { params: Promise<{ seasonId: string; n: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  return NextResponse.json(await scoreItFor(user, seasonId, new URL(req.url).searchParams.get("couch"), n));
});
