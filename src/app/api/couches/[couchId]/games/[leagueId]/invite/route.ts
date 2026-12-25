import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { gameCode } from "@/lib/server/game-invites";

// Your link to this one game (docs/PLAN-ways-in.md): anybody on its couch has one, made the first time it's asked for. Whoever comes by it is in the game
// and not on the couch; the couch's own code is /api/couches/[id]/invite.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ couchId: string; leagueId: string }> }) => {
  const { couchId, leagueId } = await params;
  const user = await requireAuth(req);
  return NextResponse.json(await gameCode(user, couchId, leagueId));
});
