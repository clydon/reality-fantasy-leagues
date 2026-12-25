import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { pool } from "@/lib/server/db";
import { editMessage, mayChange } from "@/lib/server/chat";
import { messageInRoom } from "@/lib/server/league-chat";
import { takeBackSent } from "@/lib/server/said-once";
import { roomOf } from "../scope";

type RouteParams = { messageId: string };

// Editing and removing a message in a league's room (chat.ts mayChange): your own, or anyone's for the couch's owner. DELETE `?sent=1`: yours by the phone's
// own key for it, taken back before the phone had heard whether it got in (said-once.ts, as a show's watch along does).
export const PATCH = apiRoute(async (req, { params }: { params: Promise<RouteParams> }) => {
  const { messageId } = await params;
  const user = await requireAuth(req);
  const scope = await roomOf(req, user);
  mayChange(await messageInRoom(user, scope, messageId), user.id, scope.moderator, "edit");
  const { text } = (await req.json().catch(() => ({}))) as { text?: string };
  const m = await editMessage(messageId, text);
  return NextResponse.json({ message: { id: m.id, text: m.text, edited: true } });
});

export const DELETE = apiRoute(async (req, { params }: { params: Promise<RouteParams> }) => {
  const { messageId } = await params;
  const user = await requireAuth(req);
  const scope = await roomOf(req, user, { guests: true });
  if (new URL(req.url).searchParams.get("sent") === "1") {
    await takeBackSent(user.id, messageId, (db, line) => db.query("DELETE FROM chat_messages WHERE id = $1 AND user_id = $2", [line, user.id]));
    return NextResponse.json({ ok: true });
  }
  mayChange(await messageInRoom(user, scope, messageId), user.id, scope.moderator, "delete");
  await pool.query("DELETE FROM chat_messages WHERE id=$1", [messageId]);
  return NextResponse.json({ ok: true });
});
