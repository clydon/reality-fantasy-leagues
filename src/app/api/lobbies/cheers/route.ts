import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuth, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { cheer, cheersOf } from "@/lib/server/lobby-cheers";
import { bodyOf } from "@/lib/server/lobby-once";

// The emoji of a public lobby's watch along (docs/PLAN-lobbies.md, "What's said in one"; src/lib/server/lobby-cheers.ts). Anybody with a seat on the episode; 404 for anybody else.
//   POST { season, episode, at, emoji }                   ->   { said }: kept at that moment of the airing (ms); false past what anybody taps
//   GET ?season=<id>&episode=<n>&from=<ms>&to=<ms>        ->   { all: [{ slot, emoji, n }], mine: [{ at, emoji }] }: how many of each, never whose, and the asker's own
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  return NextResponse.json(await cheersOf(user.id, { season: q.get("season"), episode: Number(q.get("episode")), from: Number(q.get("from")), to: Number(q.get("to")) }), { headers: { "Cache-Control": "private, no-store" } });
});

export const POST = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(403, "Acting as them: that’s theirs to say");
  return NextResponse.json(await cheer(session.user.id, await bodyOf<{ season: unknown; episode: unknown; at: unknown; emoji: unknown }>(req)));
});
