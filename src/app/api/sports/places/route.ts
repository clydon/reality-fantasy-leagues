import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { placesOf, setPlace } from "@/lib/server/sports/places";

// Where you left each game's watch along, with your account (BACKLOG 306 slice 2; sports/places.ts): GET your places of the last 3
// days; POST { game, league, place, clock } keeps one (place: null forgets it); `behind`: just put behind, answered with how far live had
// told you (`seen`).
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  return NextResponse.json({ places: await placesOf(user.id) });
});

export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const { seen } = await setPlace(user.id, (await req.json().catch(() => ({}))) as Record<string, unknown>);
  return NextResponse.json({ ok: true, seen });
});
