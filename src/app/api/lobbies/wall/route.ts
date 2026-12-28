import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { openTiles } from "@/lib/server/lobby-pages";

// GET: { tiles } (src/lib/play-live-top.ts OpenTile), the front page's open lobbies with when each is on, for the row at the top of Games. For anybody, as that page is, and it says nothing of what's happened in any of them.
export const GET = apiRoute(async () => NextResponse.json({ tiles: await openTiles() }, { headers: { "Cache-Control": "private, no-store" } }));
