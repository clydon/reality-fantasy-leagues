import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { backOnCouch, justGames, leaveWithGames } from "@/lib/server/just-this-game";

type Params = { params: Promise<{ couchId: string; userId: string }> };

// Somebody on a couch, for whoever started it (docs/PLAN-ways-in.md, "Just this game"; just-this-game.ts).
//   GET                              what leaving them with just their games would leave them: { name, keeps, others }
//   POST { action: "justGames" }     does it, and tells nobody -> { id, name }
//   POST { action: "undo", id }      the toast's Undo: they're on the couch as they were
export const GET = apiRoute(async (req, { params }: Params) => {
  const { couchId, userId } = await params;
  const user = await requireAuth(req);
  return NextResponse.json(await justGames(user, couchId, userId), { headers: { "Cache-Control": "private, no-store" } });
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { couchId, userId } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { action?: unknown; id?: unknown };
  if (body.action === "justGames") return NextResponse.json(await leaveWithGames(user, couchId, userId));
  if (body.action === "undo") return NextResponse.json(await backOnCouch(user, couchId, userId, body.id));
  throw new HttpError(400, "action must be justGames or undo");
});
