import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { joinIn } from "@/lib/server/sports/join-in";

// Play's Join in, its matchups (src/lib/server/sports/join-in.ts): the couch's one-game sports games that take you, a matchup each, with
// its teams and who picked which side. Yours alone (what takes you is per person), so never kept at the edge.
type Params = { params: Promise<{ couchId: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { couchId } = await params;
  const user = await requireAuth(req);
  return NextResponse.json(await joinIn(user, couchId), { headers: { "Cache-Control": "private, no-store" } });
});
