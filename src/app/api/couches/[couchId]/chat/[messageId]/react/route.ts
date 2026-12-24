import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { toggleReaction } from "@/lib/server/chat";
import { lineOnChat } from "@/lib/server/one-chat";

// An emoji on a line on the couch's Chat: toggles.
export const POST = apiRoute(async (req, { params }: { params: Promise<{ couchId: string; messageId: string }> }) => {
  const { couchId, messageId } = await params;
  const user = await requireAuth(req);
  await lineOnChat(user, couchId, messageId, new URL(req.url).searchParams.get("season"));
  const { emoji } = (await req.json().catch(() => ({}))) as { emoji?: string };
  await toggleReaction(messageId, user.id, emoji);
  return NextResponse.json({ ok: true });
});
