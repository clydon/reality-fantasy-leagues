import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { askWhatTheyWatch } from "@/lib/server/watch-ask";

// "Ask them" (Home below its first screen): the others on this couch are asked what they watch, once ever, by their own Home. It says only that
// it's done: who had been asked already isn't the asker's to know.
export const POST = apiRoute(async (req, { params }: { params: Promise<{ couchId: string }> }) => {
  const { couchId } = await params;
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(403, "You’re viewing as someone. Asking is theirs to do");
  await askWhatTheyWatch(session.user, couchId);
  return NextResponse.json({ ok: true });
});
