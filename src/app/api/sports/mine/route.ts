import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { myGames, myGameTimes, mySportSeasons } from "@/lib/server/sports/mine";
import { stopwatch } from "@/lib/server/timing";

// The games you play, by their provider's ids, with your pick on each (src/lib/server/sports/mine.ts): the hub's scores strip puts
// them among your teams' games (docs/PLAN-sports-couch.md A1); and each sports season your games and your couches' games are on,
// with its league, for each league's card in Your shows (A2); and when each of your games is played (on now, next, over), for a
// league's Your games (docs/design-round/couch-quiet-journey.md). Yours alone: never kept at the edge.
export const GET = apiRoute(async (req) => {
  const sw = stopwatch("mine");
  const user = await requireAuth(req);
  sw.mark("auth");
  const [games, seasons, times] = await Promise.all([sw.time("games", myGames(user.id)), sw.time("seasons", mySportSeasons(user.id)), sw.time("times", myGameTimes(user.id))]);
  sw.done();
  return NextResponse.json({ games, seasons, times }, { headers: { "Cache-Control": "private, no-store" } });
});
