import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { makeLine, makeOptions } from "@/lib/server/sports/make";

// Make a game's options (docs/PLAN-make-a-game.md step 4; src/lib/server/sports/make.ts). GET `?league=&teams=a,b&couch=`: the two
// teams' players with their averages, and the couch's Again; `?league=&athlete=&stat=`: one player's average a game in one stat.
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const sports = sportsFor(req);
  if (sports === null) throw new HttpError(503, "Sports aren't available here");
  const providers = sports ? sportsProviders({ base: sports }) : undefined;
  const league = (q.get("league") ?? "").toLowerCase();
  const athlete = q.get("athlete");
  if (athlete) return NextResponse.json(await makeLine(league, athlete.replace(/^[a-z]+:/, ""), q.get("stat") ?? "", providers));
  const teams = (q.get("teams") ?? "").split(",").filter(Boolean);
  return NextResponse.json(await makeOptions(user, league, teams, q.get("couch"), providers), { headers: { "Cache-Control": "private, max-age=300" } });
});
