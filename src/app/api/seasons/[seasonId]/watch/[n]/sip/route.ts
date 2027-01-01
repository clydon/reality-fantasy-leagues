import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { saysIn } from "@/lib/server/whose-copy";
import { showNight, sipAct, sipAt, sipBank, sipRead } from "@/lib/server/sip";

// Take a sip on an episode (src/lib/server/sip.ts), on a couch (`?couch=`; none: yours alone):
//   GET  ?at=      the table from where you are, { sip }; ?bank=1  what a deal's made from
//   POST { put, round, at } | { in } | { out } | { tap, at, key, tapped } | { again }   -> { sip }
type Params = { params: Promise<{ seasonId: string; n: string }> };

export const GET = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const night = await showNight(user, seasonId, q.get("couch"), n, saysIn(q));
  return NextResponse.json(q.has("bank") ? await sipBank(user, night) : { sip: (await sipRead(user, night, sipAt(q.get("at")))).sip });
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json(await sipAct(user, await showNight(user, seasonId, new URL(req.url).searchParams.get("couch"), n, body), body));
});
