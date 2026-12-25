import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, isUuid, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { readNights, takeOut } from "@/lib/server/nights";

// Your parties (src/new/party/page.tsx): the nights of yours that were kept (server/nights.ts), the newest first. GET. DELETE ?id=: take one out. Yours alone: an
// admin acting as somebody sees none and takes none out.
export const GET = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(403, "Their nights are theirs");
  return NextResponse.json({ nights: await readNights(session.user.id) }, { headers: { "Cache-Control": "private, no-store" } });
});
export const DELETE = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(403, "Their nights are theirs");
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!isUuid(id)) throw new HttpError(404, "That night isn't here");
  await takeOut(session.user.id, id);
  return NextResponse.json({ ok: true });
});
