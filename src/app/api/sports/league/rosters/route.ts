import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { leaguePath } from "@/lib/server/sports/find";
import { leagueRosters } from "@/lib/server/sports/rosters";

// Who on your couch has whom in a league, and who's hurt (src/lib/server/sports/rosters.ts): `?league=football/nfl&couch=`; no couch, your own games.
// Yours to see, so never kept at the edge.
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const league = leaguePath(q.get("league"));
  if (!league) throw new HttpError(400, "Say which league: ?league=");
  const couch = q.get("couch");
  if (couch && !/^[0-9a-f-]{36}$/i.test(couch)) throw new HttpError(400, "Say which couch: ?couch=");
  return NextResponse.json(await leagueRosters(user.id, couch, league));
});
