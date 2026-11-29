import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { pickCall } from "@/lib/server/sports/calls";

// A call from any game card, by anyone on the couch (docs/PLAN-casual-backend.md 3.1; docs/PLAN-sport-show.md slice 1): POST
// `?couch=` { league, event, team, side | null }, `team` either side of the game (its schedule says the pair). The first tap on a game
// starts the couch's one-game Pick'em on it and answers; a later one joins and answers; null takes yours back; closed at kickoff.
// With no couch, a call is your own (/api/sports/own). Answers the game with every pick, as GET /api/sports/calls lists it.
export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const couch = new URL(req.url).searchParams.get("couch") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(couch)) throw new HttpError(400, "Say which couch: ?couch=");
  const sports = sportsFor(req);
  if (sports === null) throw new HttpError(503, "Sports aren't available here");
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") throw new HttpError(400, "Send { league, event, team, side }");
  const providers = sports ? { providers: sportsProviders({ base: sports }) } : {};
  return NextResponse.json({ game: await pickCall(user, couch, body as Record<string, unknown>, { ...providers, anyone: true }) });
});
