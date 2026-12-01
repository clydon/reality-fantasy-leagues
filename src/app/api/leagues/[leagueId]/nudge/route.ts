import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth, isUuid } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { nudgeable, nudgeMove } from "@/lib/server/move-nudge";

// A friend's Nudge (BACKLOG 321, move-nudge.ts): POST { playerId } sends that player the app's reminder of their open move in this
// game with your name, once an episode from you. Anyone on the game's couch. 409 when their move is in or you've nudged them already.
// GET: who you could nudge here now, and whom you have this episode (the Standings' chips; the same check).
export const GET = apiRoute(async (req, { params }: { params: Promise<{ leagueId: string }> }) => {
  const { leagueId } = await params;
  const user = await requireAuth(req);
  if (!isUuid(leagueId)) throw new HttpError(404, "Game not found");
  return NextResponse.json(await nudgeable(user, leagueId));
});

export const POST = apiRoute(async (req, { params }: { params: Promise<{ leagueId: string }> }) => {
  const { leagueId } = await params;
  const user = await requireAuth(req);
  if (!isUuid(leagueId)) throw new HttpError(404, "Game not found");
  const body = (await req.json().catch(() => ({}))) as { playerId?: unknown };
  const playerId = typeof body.playerId === "string" ? body.playerId : "";
  if (!playerId) throw new HttpError(400, "Who to nudge?");
  return NextResponse.json(await nudgeMove(user, leagueId, playerId));
});
