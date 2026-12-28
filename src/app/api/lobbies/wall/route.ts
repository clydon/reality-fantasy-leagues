import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isUuid } from "@/lib/server/auth-helpers";
import { slimWall } from "@/lib/server/lobby-pages";

// GET ?seasons=<id>,<id>: { posters, doors } (src/lib/play-live-top.ts OnWall), what's on the front page's wall and where its lobbies are, for the top of Games. `seasons`: more to have a poster of where there's
// anything to walk into on them: the ones the reader follows, which the wall has only the latest season of. For anybody, as the wall is, and it says nothing of any episode.
const MOST = 40;
export const GET = apiRoute(async (req) => {
  const ids = (new URL(req.url).searchParams.get("seasons") ?? "").split(",").filter(isUuid).slice(0, MOST);
  return NextResponse.json(await slimWall([...new Set(ids)]), { headers: { "Cache-Control": "private, no-store" } });
});
