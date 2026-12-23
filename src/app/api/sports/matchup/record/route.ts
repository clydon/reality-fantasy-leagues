import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { requireCouch } from "@/lib/server/couches";
import { sportsFor, sportsProviders } from "@/lib/server/sports";
import { couchPickRecord } from "@/lib/server/sports/pick-record";

// The couch's record on who wins in a league (src/lib/server/sports/pick-record.ts). GET `?couch=&league=`: the couch's own members only.
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const couch = q.get("couch") ?? "";
  const league = (q.get("league") ?? "").toLowerCase();
  if (!/^[0-9a-f-]{36}$/i.test(couch)) throw new HttpError(400, "Say which couch: ?couch=");
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league)) throw new HttpError(400, "Say which league");
  await requireCouch(user, couch);
  const sports = sportsFor(req);
  return NextResponse.json({ people: sports === null ? [] : await couchPickRecord(couch, league, sports ? { providers: sportsProviders({ base: sports }) } : {}) }, { headers: { "Cache-Control": "private, no-store" } });
});
