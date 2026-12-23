import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { openNote, takeNoteBack } from "@/lib/server/episode-notes";

// One note (lib/server/episode-notes.ts). POST: it's been shown to me (only once I'm at its episode). DELETE: take back one of mine nobody has read.
// Anyone else, and anyone short of its episode, is told there's none.
const mine = async (req: Request) => {
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(404, "Note not found");
  return session.user;
};

export const POST = apiRoute(async (req, { params }: { params: Promise<{ couchId: string; noteId: string }> }) => {
  const { couchId, noteId } = await params;
  await openNote(await mine(req), couchId, noteId);
  return NextResponse.json({ ok: true });
});

export const DELETE = apiRoute(async (req, { params }: { params: Promise<{ couchId: string; noteId: string }> }) => {
  const { couchId, noteId } = await params;
  await takeNoteBack(await mine(req), couchId, noteId);
  return NextResponse.json({ ok: true });
});
