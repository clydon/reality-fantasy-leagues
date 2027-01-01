import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { saysIn } from "@/lib/server/whose-copy";
import { actOnCall, undoCall } from "@/lib/server/show-calls";

// One show call (src/lib/server/show-calls.ts), on a couch (`?couch=`):
//   POST   { answer | null, at | before: true }   your call, or take it back
//          { said, at }                           what happened, for the couch's own question
//          { end: true }                          its maker ends it
//   DELETE  ?at=                                  Undo, within 10 s of making it; after, its maker deletes it while it's
//                                                 open on their clock (`at`)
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
  const q = new URL(req.url).searchParams;
  return NextResponse.json(await undoCall(user, seasonId, q.get("couch"), n, callId, { at: q.get("at"), ...saysIn(q) }));
});
