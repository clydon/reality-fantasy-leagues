import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { sportsResults } from "@/lib/server/sports/results";

// Your results in a sports league (src/lib/server/sports/results.ts; docs/design-round/sports-results-spec.md): each of your games
// there, each answer of yours and how it went, your points and place, and the games they're on with their finals. GET
// `?league=football/nfl`. Yours alone: never kept at the edge.
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const league = (new URL(req.url).searchParams.get("league") ?? "").toLowerCase();
  if (!/^[a-z0-9.-]+\/[a-z0-9.-]+$/.test(league)) throw new HttpError(400, "Which league?");
  const sports = sportsFor(req);
  if (sports === null) throw new HttpError(503, "Sports aren't available here");
  return NextResponse.json(await sportsResults(user, league, sports ? sportsProviders({ base: sports }) : undefined), { headers: { "Cache-Control": "private, no-store" } });
});
