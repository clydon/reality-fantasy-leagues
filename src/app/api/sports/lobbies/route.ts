import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { lobbiesNow } from "@/lib/server/lobbies";

// Which games have a public lobby open, and how many are in each (src/lib/server/lobbies.ts), all of them in one answer: `{ open, games: [{ league, event,
// here, href }] }`. The same for everyone with nobody's data in it, so it's open signed out and the edge keeps it a few seconds: one ask a page, never one a
// game. `open` false, there's nothing to offer; true, any football game of today's can be joined at `/play#join-<event>`, listed here or not.
export const GET = apiRoute(async () => NextResponse.json(await lobbiesNow(), { headers: { "Cache-Control": "public, s-maxage=10, stale-while-revalidate=30" } }));
