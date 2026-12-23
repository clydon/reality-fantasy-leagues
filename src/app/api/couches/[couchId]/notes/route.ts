import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { leaveNote } from "@/lib/server/episode-notes";

// Leave a note for someone on the couch at an episode they haven't reached (lib/server/episode-notes.ts): { to, seasonId, episode, text }. It
// answers with the note's id, for Undo. There's no reading them here: they come with the couch's own read, each to the two it's between.
export const POST = apiRoute(async (req, { params }: { params: Promise<{ couchId: string }> }) => {
  const { couchId } = await params;
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(403, "You’re viewing as someone. Their notes are theirs to write");
  return NextResponse.json(await leaveNote(session.user, couchId, (await req.json().catch(() => ({}))) as Record<string, unknown>));
});
