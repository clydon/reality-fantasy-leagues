import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { deleteSet, renameSet } from "@/lib/server/point-sets";

// Points you saved with a name (server/point-sets.ts): PATCH { name } renames them, DELETE drops them. Yours alone; the games on them keep
// the points they have. Saving one is a game's own save (api/leagues/[id]/points, with `name` or `into`).
type Ctx = { params: Promise<{ id: string }> };

export const PATCH = apiRoute(async (req, { params }: Ctx) => {
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { name?: unknown };
  await renameSet(user.id, (await params).id, body.name);
  return NextResponse.json({ ok: true });
});

export const DELETE = apiRoute(async (req, { params }: Ctx) => {
  const user = await requireAuth(req);
  await deleteSet(user.id, (await params).id);
  return NextResponse.json({ ok: true });
});
