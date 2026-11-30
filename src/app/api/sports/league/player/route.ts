import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/db";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { leaguePath } from "@/lib/server/sports/find";
import { playerGames } from "@/lib/server/sports/leaders";

// One player's games this regular season (docs/PLAN-player-stats.md 1.2: the person's page, form first): `?league=&athlete=`
// (the provider's athlete id), oldest first, each in the sport's keys; `&hide=<ISO>` leaves out games from then on (a held game).
export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const league = leaguePath(q.get("league"));
  const athlete = q.get("athlete") ?? "";
  if (!league || !athlete) throw new HttpError(400, "Say which league and player: ?league=&athlete=");
  const sports = sportsFor(req);
  if (sports === null) throw new HttpError(503, "Sports aren't available here");
  const got = await playerGames(league, athlete, sports ? sportsProviders({ base: sports }) : sportsProviders(), { hideFrom: q.get("hide") });
  return NextResponse.json(got, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
});
