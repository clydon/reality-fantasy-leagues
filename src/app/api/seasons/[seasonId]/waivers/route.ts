import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { requireSeason } from "@/lib/server/couches";
import { markRunSeen, putSwapsAway, seasonWaivers } from "@/lib/server/season-waivers";

// Who's yours to change on a season: with `?couch=` that couch's games here that you play, else all of yours. On a show, each game's turn: who of yours is
// out, who you could have, till when (pick-view.ts). In a sport, the week: your add/drops, your team, who's free, your own picks, the picking order and the
// last run (waiver-view.ts). As far as you've seen. Saved through the league routes (/replace; /waivers/claims, /waivers/free-agency).
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const couchId = new URL(req.url).searchParams.get("couch");
  await requireSeason(user, seasonId, couchId);
  return NextResponse.json(await seasonWaivers(user, seasonId, couchId));
});

// { seen: { leagueId, periodId } }: you've watched that run (step 15 part 2), on every phone of yours from now on.
// { away: { games: [{ leagueId, periodId }], on } }: a game's swap put away ("If you like"), or brought back.
export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { seen?: unknown; away?: unknown };
  if (body.away !== undefined) await putSwapsAway(user, body.away);
  else await markRunSeen(user, body.seen);
  return NextResponse.json({ ok: true });
});
