import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { actOnCall, undoCall } from "@/lib/server/show-calls";

// One show call (src/lib/server/show-calls.ts), on a couch (`?couch=`):
//   POST   { answer | null, at | before: true }   your call, or take it back
//          { said, at }                           what happened, for the couch's own question
//          { end: true }                          its maker ends it
//   DELETE                                        Undo, within 10 s of making it
type Params = { params: Promise<{ seasonId: string; n: string; callId: string }> };

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n, callId } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json(await actOnCall(user, seasonId, new URL(req.url).searchParams.get("couch"), n, callId, body));
});

export const DELETE = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n, callId } = await params;
  const user = await requireAuth(req);
  return NextResponse.json(await undoCall(user, seasonId, new URL(req.url).searchParams.get("couch"), n, callId));
});
