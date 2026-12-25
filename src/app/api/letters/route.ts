import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { passesOf, setLetters } from "@/lib/server/letters";

// The letters on the couch's own watch along of a game (server/letters.ts). POST { couch, league, event, on, game } turns them on or off, for anybody on the
// couch: { letters, open, guests }. GET: the watch alongs you came by somebody's letters into, and are in now.
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  return NextResponse.json({ passes: await passesOf(user.id) });
});

export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  return NextResponse.json(await setLetters(user, (await req.json().catch(() => ({}))) as Record<string, unknown>));
});
