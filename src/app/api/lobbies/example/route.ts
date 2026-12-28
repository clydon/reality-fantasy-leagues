import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { showPage } from "@/lib/server/lobby-pages";

// MADE UP: an episode's lobbies with numbers nobody counted (src/lib/server/lobby-examples.ts), for the pages to be built on until /api/lobbies answers. It goes with them. 404 on a server that hasn't said LOBBIES_EXAMPLE=1.
//   GET ?season=<id>&episode=<n>
export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  return NextResponse.json(await showPage(q.get("season") ?? "", Number(q.get("episode")) || null), { headers: { "Cache-Control": "private, no-store" } });
});
