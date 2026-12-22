import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { requireSeason } from "@/lib/server/couches";
import { seasonStats } from "@/lib/server/season-stats";

// A season's cast stats (docs/PLAN-new-design.md step 3), counted over Episodes ?from= to ?to= (both clamped to where
// you are): with `?couch=`, points as that couch's game here counts them. For anyone, playing or not (season-stats.ts).
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const couchId = q.get("couch");
  await requireSeason(user, seasonId, couchId);
  return NextResponse.json(await seasonStats(user, seasonId, couchId, { from: q.get("from"), to: q.get("to") }));
});
