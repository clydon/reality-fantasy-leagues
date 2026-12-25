import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { switched } from "@/lib/server/sports/here";
import { placesOf, setPlace } from "@/lib/server/sports/places";

// Where you left each game's watch along, with your account (BACKLOG 306 slice 2; sports/places.ts): GET your places of the last 3
// days; POST { game, league, place, clock } keeps one (place: null forgets it); `behind`: just put behind, answered with how far live had
// told you (`seen`), and with the last word on the couch's switch on it, from whichever of your screens (`just`: places.ts).
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  return NextResponse.json({ places: await placesOf(user.id) });
});

export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const { seen, just } = await setPlace(user.id, body);
  if (just) switched(user.id, String(body.game).trim(), just);
  return NextResponse.json({ ok: true, seen, ...(just ? { just } : {}) });
});
