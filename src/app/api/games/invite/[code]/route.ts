import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { apiRoute } from "@/lib/server/api-route";
import { gameInvite } from "@/lib/server/couch-joins";

// What a game's own link opens on (docs/PLAN-ways-in.md): the game, whoever sent it and who's in it. Open signed out, since the code is the key. Nothing
// of the couch it's on, and nothing about any episode's results.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ code: string }> }) => {
  const { code } = await params;
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  return NextResponse.json(await gameInvite(code, session?.user ?? null));
});
