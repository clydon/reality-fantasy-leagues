import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { saysIn, type SaysCopy } from "@/lib/server/whose-copy";
import { HttpError } from "@/lib/server/db";
import { confirmLiveResult, markLiveResult, takeBackLiveResult } from "@/lib/server/live-results-write";
import { coveredRead } from "@/lib/server/score-stage";

// One scored result on episode n (docs/PLAN-community-scoring.md; live-results-write.ts), on a couch (`?couch=`):
//   POST    { action: 'confirm', at, mode? }   confirm it (a side of a split, or a friend's you saw too): it counts now
//   POST    { action: 'reveal' | 'hide' }       open it (it reached you covered), or hide it for yourself alone
//   DELETE                                      take yours back; `?sent=1`: the id is the key it was sent under (docs/PLAN-lost-signal.md)
//   GET     ?at=                                a covered one's tap, before the hold (W5, score-stage.ts coveredRead): which part
//                                               it's from, who marked it, when that part usually comes; only once it has reached you
type Params = { params: Promise<{ seasonId: string; n: string; resultId: string }> };

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n, resultId } = await params;
  const user = await requireAuth(req);
  const couch = new URL(req.url).searchParams.get("couch");
  const body = (await req.json().catch(() => ({}))) as { action?: unknown; at?: unknown; mode?: unknown; tapped?: unknown } & SaysCopy;
  if (body.action === "confirm") return NextResponse.json(await confirmLiveResult(user, seasonId, couch, n, resultId, body));
  if (body.action === "reveal" || body.action === "hide") return NextResponse.json(await markLiveResult(user, seasonId, couch, n, resultId, body.action));
  throw new HttpError(400, "action must be confirm, reveal or hide");
});

export const DELETE = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n, resultId } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  return NextResponse.json(await takeBackLiveResult(user, seasonId, q.get("couch"), n, resultId, { sent: q.get("sent") === "1", tapped: q.get("tapped") ?? undefined }));
});

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n, resultId } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  return NextResponse.json(await coveredRead(user, seasonId, q.get("couch"), n, resultId, { at: q.get("at"), ...saysIn(q) }));
});
