import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { requireCouch } from "@/lib/server/couches";
import { resultsRecord } from "@/lib/server/episode-record";

// The Episodes tab's record of a show (docs/PLAN-episodes-tab.md): every result as far as you've seen, with who says so and what your
// game makes of it. For anyone, playing or not (episode-record.ts).
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const couchId = new URL(req.url).searchParams.get("couch");
  if (couchId) await requireCouch(user, couchId);
  return NextResponse.json(await resultsRecord(user, seasonId, couchId));
});
