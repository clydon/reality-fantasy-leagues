import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { markIn, planNight, planOptions } from "@/lib/server/watch-plans";

// Planned nights (docs/PLAN-new-design.md step 11 part 3; watch-plans.ts), on a couch (`?couch=`).
//   GET   what can be planned: the episodes from your next (when each is out, whether its live airing can be), everyone
//         else on the couch and whether they watch it, and the couch's plans for the season still to come
//   POST  { episode, how: "live" | "start", startsAt (a shared start), invite: [userIds], now? }: plan it; one push to those
//         invited. `now` (Tonight's Up next, Start now): a shared start right now, and a line from you in the couch chat.
//         -> { plan, plans, told }
//         { episode, in: true | false }: I'm in on its live airing, a quiet mark: nobody's asked, nobody's told -> { plan, plans }
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  return NextResponse.json(await planOptions(user, seasonId, new URL(req.url).searchParams.get("couch")));
});

export const POST = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { episode?: unknown; how?: unknown; startsAt?: unknown; invite?: unknown; now?: unknown; in?: unknown };
  const couch = new URL(req.url).searchParams.get("couch");
  if (body.in !== undefined) return NextResponse.json(await markIn(user, seasonId, couch, body));
  return NextResponse.json(await planNight(user, seasonId, couch, body));
});
