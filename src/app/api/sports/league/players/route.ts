import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/db";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { leaguePath } from "@/lib/server/sports/find";
import { leagueTable } from "@/lib/server/sports/leaders";

// A league's players by the numbers (docs/PLAN-player-stats.md 1.1: the league's Players tab, a pick's Stats side):
// `?league=football/nfl` answers every player's regular season as the stats table's rows, with the sport's chips (leaders.ts).
// `&hide=<ISO>`: the first game the phone is holding began then, so the numbers come from before it (or none, saying why).
// Nothing about anyone: open signed out, the same for everyone with the same `hide`; the edge keeps it ten minutes.
export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const league = leaguePath(q.get("league"));
  if (!league) throw new HttpError(400, "Say which league: ?league=");
  const sports = sportsFor(req);
  if (sports === null) throw new HttpError(503, "Sports aren't available here");
  const table = await leagueTable(league, sports ? sportsProviders({ base: sports }) : sportsProviders(), { hideFrom: q.get("hide") });
  return NextResponse.json(table, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
});
