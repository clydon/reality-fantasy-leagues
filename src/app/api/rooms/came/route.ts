import { NextResponse } from "next/server";
import type { Came } from "../../../../../rooms/src/protocol";
import { apiRoute } from "@/lib/server/api-route";
import { cameFrom, fromTheRooms, partyCame } from "@/lib/server/party-came";

/** People at once, from one ask. */
const MOST = 20;

// Somebody's just come into a room of the party game (server/party-came.ts). POST { came: [...] } by the rooms at Cloudflare and nobody else: without the key the two share, there's nothing here. It's answered
// at once, and what comes of it is after.
export const POST = apiRoute(async (req) => {
  if (!fromTheRooms(req.headers.get("authorization"))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { came } = (await req.json().catch(() => ({}))) as { came?: unknown };
  const all = (Array.isArray(came) ? came.slice(0, MOST) : []).map(cameFrom).filter((c): c is Came => !!c);
  all.forEach(partyCame);
  return NextResponse.json({ ok: all.length > 0 });
});
