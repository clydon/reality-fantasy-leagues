import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { backstageScope } from "@/lib/server/backstage";
import { gameSettings, lockDownWrite, momentWrite, newMomentsWrite } from "@/lib/server/backstage-games";

// Games you run (docs/PLAN-new-design.md step 6a): the games somebody runs on a season, each with what it's waiting on. One game's own settings, and setting them, are backstage/game.
// PATCH `{ lockDown: true | false }` (step 15 part 4): frozen for the season, every game you run here in one batch. `{ leagueId, newMoments: "start" | "next" | "vote" }` and `{ leagueId,
// moment: { id, to: "start" | "next" } }` (settings Round 3b, A17): what a game does when the show springs a new moment, and one it's gained, counted by whoever runs it. Each a line in
// Recent changes with its Undo. (It was backstage/settings while a game's own settings came with it: an app left open since then is told to reload, api/[...gone].)
type Ctx = { params: Promise<{ seasonId: string }> };
const scopeOf = async (req: Request, { params }: Ctx) => {
  const { seasonId } = await params;
  return backstageScope(await requireAuth(req), seasonId, new URL(req.url).searchParams.get("couch"));
};
export const GET = apiRoute(async (req, ctx: Ctx) => NextResponse.json(await gameSettings(await scopeOf(req, ctx))));

export const PATCH = apiRoute(async (req, ctx: Ctx) => {
  const scope = await scopeOf(req, ctx);
  const body = (await req.json().catch(() => ({}))) as { leagueId?: unknown; lockDown?: unknown; moment?: unknown; newMoments?: unknown };
  if ("lockDown" in body) return NextResponse.json(await lockDownWrite(scope, body.lockDown));
  if ("moment" in body) return NextResponse.json(await momentWrite(scope, body.leagueId, body.moment));
  return NextResponse.json(await newMomentsWrite(scope, body.leagueId, body.newMoments));
});
