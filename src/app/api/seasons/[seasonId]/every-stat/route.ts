import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { requireSeason } from "@/lib/server/couches";
import { everyStat } from "@/lib/server/every-stat";

// Castaways' Stats: everything the season counts, as far as you've seen it (every-stat.ts). `?couch=`: your games on that couch, for their
// points. For anyone, playing or not.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const couchId = new URL(req.url).searchParams.get("couch");
  await requireSeason(user, seasonId, couchId);
  return NextResponse.json(await everyStat(user, seasonId, couchId));
});
