import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isUuid, requireAuth } from "@/lib/server/auth-helpers";
import { requireSeason } from "@/lib/server/couches";
import { HttpError } from "@/lib/server/db";
import { readOnlyFor } from "@/lib/server/read-only";
import { matchups } from "@/lib/server/season-games";

// Head to head, one episode whole: GET ?game=<league id>&ep=<n>[&couch=<id>]: { games }, every game of it with who each of them started and what for, yours first
// (lib/game/h2h/read.ts). The page's arrows and anybody else's game ask for one; your own next and last come with the games themselves (GameView.h2h). Read as the
// game's page is, at your own mark: an episode past it comes back as one that hasn't been played, and who anybody else starts isn't in it before it locks.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const [game, couchId, n] = [q.get("game"), q.get("couch"), Number(q.get("ep"))];
  await requireSeason(user, seasonId, couchId);
  if (!game || !isUuid(game) || !Number.isInteger(n) || n < 1 || n > 999) throw new HttpError(400, "Which game, and which episode?");
  return NextResponse.json({ games: await matchups(user, seasonId, couchId, game, n, await readOnlyFor(req, user, seasonId, couchId)) });
});
