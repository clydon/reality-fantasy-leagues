import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { shutBehind } from "@/lib/server/letters";
import { couchWatching, setWatching } from "@/lib/server/sports/watching";

// Who on a couch is watching a game now, and who's said they're in for one that hasn't started (docs/PLAN-sports-couch.md C2; src/lib/server/sports/watching.ts). Ours only, no ESPN.
const couchOf = (req: Request) => {
  const couch = new URL(req.url).searchParams.get("couch") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(couch)) throw new HttpError(400, "Say which couch: ?couch=");
  return couch;
};

export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const league = (new URL(req.url).searchParams.get("league") ?? "").toLowerCase();
  return NextResponse.json(await couchWatching(user, couchOf(req), league), { headers: { "Cache-Control": "private, no-store" } });
});

export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") throw new HttpError(400, "Send { league, game, on }");
  const { on, everywhere, game } = body as Record<string, unknown>;
  // Just me on it (src/new/just-me.ts): the game's letters go with the couch.
  if (on === false && everywhere === true && typeof game === "string") await shutBehind(user.id, game);
  return NextResponse.json(await setWatching(user, couchOf(req), body as Record<string, unknown>));
});
