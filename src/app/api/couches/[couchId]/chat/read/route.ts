import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { chatScope, markCouchChatRead } from "@/lib/server/couch-chat";
import { markChatRead } from "@/lib/server/one-chat";

// You've looked at the couch's Chat up to `at` (forward only): every show on it, or with `?season=` that show's alone.
export const POST = apiRoute(async (req, { params }: { params: Promise<{ couchId: string }> }) => {
  const { couchId } = await params;
  const session = await requireAuthSession(req);
  // An admin viewing as this person mustn't mark their chat read for them.
  if (isImpersonating(session)) return NextResponse.json({ ok: true, skipped: "impersonating" });
  const { at } = (await req.json().catch(() => ({}))) as { at?: string };
  const season = new URL(req.url).searchParams.get("season");
  if (!season) await markChatRead(session.user, couchId, at);
  else {
    const scope = await chatScope(session.user, season, couchId);
    if (scope.out || scope.role === "viewer") return NextResponse.json({ ok: true, skipped: "not in this chat" });
    await markCouchChatRead(session.user.id, scope, at);
  }
  return NextResponse.json({ ok: true });
});
