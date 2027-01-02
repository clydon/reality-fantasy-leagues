import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { showNight, sipAct, sipBank, sipRead } from "@/lib/server/sip";

// Take a sip on an episode (src/lib/server/sip.ts), on a couch (`?couch=`; none: yours alone):
//   GET   the night's list, { sip }; ?bank=1  what a line can be swapped for
//   POST  { list: "new", round } | { undo: round } | { line, words }   -> { sip }
type Params = { params: Promise<{ seasonId: string; n: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const night = await showNight(user, seasonId, q.get("couch"), n);
  return NextResponse.json(q.has("bank") ? await sipBank(night) : { sip: await sipRead(user, night) });
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json(await sipAct(user, await showNight(user, seasonId, new URL(req.url).searchParams.get("couch"), n), body));
});
