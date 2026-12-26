import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { gameBoard, saveBoard } from "@/lib/server/game-board";
import { providersFor, sportsFor } from "@/lib/server/sports";

// A game's settings (src/lib/server/game-board.ts): the whole page in one read, for anybody on its couch, each as far as they've watched. PATCH `{ taps, batch }`: what whoever runs it tapped
// (src/lib/game/game-taps.ts), all of it or none, answered with the page as it is now and the batch its Undo takes back.
type Ctx = { params: Promise<{ seasonId: string }> };
const asked = (req: Request) => {
  const q = new URL(req.url).searchParams;
  return [q.get("couch"), q.get("game") ?? ""] as const;
};
export const GET = apiRoute(async (req, { params }: Ctx) => NextResponse.json(await gameBoard(await requireAuth(req), (await params).seasonId, ...asked(req), providersFor(sportsFor(req)))));
export const PATCH = apiRoute(async (req, { params }: Ctx) => {
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { taps?: unknown; batch?: unknown };
  return NextResponse.json(await saveBoard(user, (await params).seasonId, ...asked(req), body, providersFor(sportsFor(req))));
});
