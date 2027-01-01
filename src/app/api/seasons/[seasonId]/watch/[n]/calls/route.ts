import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { saysIn } from "@/lib/server/whose-copy";
import { callsRead, makeCall } from "@/lib/server/show-calls";

// Show calls (docs/PLAN-show-calls.md; src/lib/server/show-calls.ts), on a couch (`?couch=`; none: yours alone):
//   GET  ?at=&shut=   what's offered at your point (ms into episode n; none outside the live view), the calls as you may see them, and the night's polls (night-polls.ts)
//   POST { offer, at, mode?, span?, question?, choices?, answer? }   make one -> { id, undoUntil }
type Params = { params: Promise<{ seasonId: string; n: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  return NextResponse.json(await callsRead(user, seasonId, q.get("couch"), n, { at: q.get("at") ?? undefined, shut: q.get("shut") ?? undefined, ...saysIn(q) }));
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json(await makeCall(user, seasonId, new URL(req.url).searchParams.get("couch"), n, body));
});
