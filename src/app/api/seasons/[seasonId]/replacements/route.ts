import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isUuid, requireAuth } from "@/lib/server/auth-helpers";
import { requireSeason } from "@/lib/server/couches";
import { HttpError } from "@/lib/server/http-error";
import { replacements } from "@/lib/server/replace";

// Everybody a game of yours has replaced, as far as you've watched (?league=, and ?couch= as everywhere); with ?player=, that friend's turn too, for whoever
// runs the game to pick for them (src/lib/server/replace.ts). Read when Replacements opens and after a pick; nothing polls.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const league = q.get("league") ?? "";
  if (!isUuid(league)) throw new HttpError(400, "league required");
  await requireSeason(user, seasonId, q.get("couch"));
  return NextResponse.json(await replacements(user, seasonId, q.get("couch"), league, q.get("player")));
});
