import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { couchHub } from "@/lib/server/couch-hub";
import { sportsFor, sportsProviders } from "@/lib/server/sports";

// The hub's couch (docs/PLAN-new-design.md step 8): power rankings, the trophy shelf, Commercial break's games, By the
// numbers' couch accolades, your numbers and On the couch, as you may see them (couch-hub.ts). For someone on the couch
// (or a site admin); 404 otherwise. Read when the hub opens, not polled.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ couchId: string }> }) => {
  const { couchId } = await params;
  const user = await requireAuth(req);
  // A check's stand-in for the sports provider (its header), for who's watching a game's team names; else the providers as they are.
  const sports = sportsFor(req);
  return NextResponse.json(await couchHub(user, couchId, sports ? { providers: sportsProviders({ base: sports }) } : {}));
});
