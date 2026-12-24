import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { pool } from "@/lib/server/db";
import { mayChange } from "@/lib/server/chat";
import { editOnChat, lineOnChat } from "@/lib/server/one-chat";

type RouteParams = { couchId: string; messageId: string };

// Editing and removing a line on the couch's Chat (chat.ts mayChange): your own, or anyone's if you own the couch or run a game on its show.
// `?season=`: asked from that show's Chat.
export const PATCH = apiRoute(async (req, { params }: { params: Promise<RouteParams> }) => {
  const { couchId, messageId } = await params;
  const user = await requireAuth(req);
  const line = await lineOnChat(user, couchId, messageId, new URL(req.url).searchParams.get("season"));
  mayChange(line, user.id, line.moderator, "edit");
  const { text } = (await req.json().catch(() => ({}))) as { text?: string };
  const m = await editOnChat(user, couchId, line, messageId, text);
  return NextResponse.json({ message: { id: m.id, text: m.text, edited: true } });
});

export const DELETE = apiRoute(async (req, { params }: { params: Promise<RouteParams> }) => {
  const { couchId, messageId } = await params;
  const user = await requireAuth(req);
  const line = await lineOnChat(user, couchId, messageId, new URL(req.url).searchParams.get("season"));
  mayChange(line, user.id, line.moderator, "delete");
  await pool.query("DELETE FROM chat_messages WHERE id=$1", [messageId]);
  return NextResponse.json({ ok: true });
});
