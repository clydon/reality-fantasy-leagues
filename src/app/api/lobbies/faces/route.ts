import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/db";
import { seasonNow } from "@/lib/server/lobby-board";
import { facesOf } from "@/lib/server/lobby-form";
import { seasonAsked } from "@/lib/server/show-lobbies";

// Whoever somebody's thinking of picking in a lobby (docs/PLAN-lobbies.md; src/lib/server/lobby-form.ts), for the app's own card of them: GET ?season=<id>&episode=<n>. For anybody, and the same for everybody: as far
// as the episode before that one, and not a word of it, whatever they've seen themselves. Nothing of anybody's own is read or answered.
export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const seasonId = await seasonAsked({ season: q.get("season"), show: null, number: null });
  const n = Number(q.get("episode"));
  const { episodes } = await seasonNow(seasonId);
  // (One that's further off than the next isn't being played, and an episode's first has nothing before it.)
  if (n < 2 || !episodes.some((e) => e.n === n && e.state !== "later")) throw new HttpError(404, "Nothing before that one yet", { why: "none" });
  return NextResponse.json(await facesOf(seasonId, n), { headers: { "Cache-Control": "private, max-age=300" } });
});
