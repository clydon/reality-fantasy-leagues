import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { requireSeason } from "@/lib/server/couches";
import { markRunSeen, putWindowsAway, seasonWaivers } from "@/lib/server/season-waivers";

// Your waivers on a show (docs/PLAN-new-design.md step 6a): with `?couch=` that couch's games here that you play, else all
// of yours. Each game's week: who of yours to replace, optional swaps, your team, who's free, your own picks, the picking
// order and the last run, as far as you've seen (season-waivers.ts, waiver-view.ts). Picks are saved through the league
// routes (/waivers/claims, /waivers/free-agency).
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const couchId = new URL(req.url).searchParams.get("couch");
  await requireSeason(user, seasonId, couchId);
  return NextResponse.json(await seasonWaivers(user, seasonId, couchId));
});

// { seen: { leagueId, periodId } }: you've watched that run (step 15 part 2), on every phone of yours from now on.
// { away: { games: [{ leagueId, periodId }], on } }: an optional swap window put away ("If you like"), or brought back.
export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { seen?: unknown; away?: unknown };
  if (body.away !== undefined) await putWindowsAway(user, body.away);
  else await markRunSeen(user, body.seen);
  return NextResponse.json({ ok: true });
});
