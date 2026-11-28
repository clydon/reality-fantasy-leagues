import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { liveLocks } from "@/lib/server/live-games";

// What locks when you start episode n (Round 2k's start sheet; live-games.ts liveLocks), on a couch (`?couch=`): each of your games
// there with a move for it, and what you've set.
type Params = { params: Promise<{ seasonId: string; n: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  const ep = Number(n);
  if (!Number.isInteger(ep) || ep < 1) throw new HttpError(400, "episode must be a whole number");
  return NextResponse.json({ locks: await liveLocks(user.id, seasonId, ep, new URL(req.url).searchParams.get("couch")) });
});
