import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { requireCouch } from "@/lib/server/couches";
import { sportsFor } from "@/lib/server/sports";
import { matchupAsks, matchupCouch } from "@/lib/server/sports/matchup-couch";

// The couch on one sports game (src/lib/server/sports/matchup-couch.ts): every couch game it counts in, your pick in each and the
// picks you may see. GET `?couch=&league=&event=`. Yours alone (picks are per viewer), so never kept at the edge.
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const couch = q.get("couch") ?? "";
  const league = (q.get("league") ?? "").toLowerCase();
  const event = q.get("event") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(couch)) throw new HttpError(400, "Say which couch: ?couch=");
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league) || !/^[\w.-]{1,40}$/.test(event)) throw new HttpError(400, "Say which league and game");
  await requireCouch(user, couch);
  const now = new Date();
  const [games, asks] = await Promise.all([matchupCouch(user, couch, league, event, now, sportsFor(req)), matchupAsks(couch, league, event, now)]);
  return NextResponse.json({ games, asks }, { headers: { "Cache-Control": "private, no-store" } });
});
