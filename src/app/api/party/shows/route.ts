import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { partyShows } from "@/lib/server/party-shows";

// The fifth thing the party's page asks of our server (../nights, ../games, ../pictures, ../gifs), and the only one it asks for anybody: what's coming up in competition and reality, for the door's
// tiles beside football (src/play/landing/shows-next.tsx). The same answer for everybody, kept a few minutes here and on the phone. It reads no session, and says nothing of anybody.
export const GET = apiRoute(async () => NextResponse.json({ shows: await partyShows() }, { headers: { "Cache-Control": "public, max-age=300" } }));
