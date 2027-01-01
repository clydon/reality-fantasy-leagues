import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireLeagueRole } from "@/lib/server/auth-helpers";
import { capMove } from "@/lib/server/cap";

// A team where what you paid is what they cost (src/lib/server/cap.ts): { buy } | { out } | { swap: [out, in] } | { fill: true } | { back: n }, with `after`, the episode it's
// done after, and `playerId` where whoever runs the game does it for a friend. Answers { turn }, as it then is: the money, who's on it, and everybody there is to have.
export const POST = apiRoute(async (req, { params }: { params: Promise<{ leagueId: string }> }) => {
  const { leagueId } = await params;
  const { user, membership } = await requireLeagueRole(req, leagueId, "member");
  return NextResponse.json({ turn: await capMove(user, leagueId, membership, (await req.json().catch(() => ({}))) as Record<string, unknown>) });
});
