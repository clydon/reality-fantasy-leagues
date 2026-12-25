import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { leftHere } from "@/lib/server/sports/here";
import { roomOf } from "../scope";

// Closing a game's watch along (docs/PLAN-watch-along-talk.md, slice 5): `?league=&couch=&on=<event>`, sent as it closes, so the couch
// sees you've gone and not that you've dropped off. Nothing's written (sports/here.ts).
export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const scope = await roomOf(req, user, { guests: true });
  const event = scope.guest?.event ?? new URL(req.url).searchParams.get("on");
  if (event) leftHere(user.id, { couchId: scope.couchId, league: scope.league, event });
  return NextResponse.json({ ok: true });
});
