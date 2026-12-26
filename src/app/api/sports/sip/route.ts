import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { sipAct, sipAt, sipBank, sipRead, sportNight } from "@/lib/server/sip";

// Take a sip on a real game (src/lib/server/sip.ts): ?league=football/nfl&event=<id>&couch=<id; none: yours alone>. As an episode's
// (/api/seasons/[seasonId]/watch/[n]/sip), `at` the game's own time (ms since 1970).
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const night = await sportNight(user, q.get("league"), q.get("event"), q.get("couch"));
  return NextResponse.json(q.has("bank") ? await sipBank(user, night) : { sip: (await sipRead(user, night, sipAt(q.get("at")))).sip });
});

export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json(await sipAct(user, await sportNight(user, q.get("league"), q.get("event"), q.get("couch")), body));
});
