import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { sipAt, sipUndo, sportNight } from "@/lib/server/sip";

// DELETE ?league=&event=&couch=&at=   a tap of yours taken back, by the key your phone made for it (src/lib/server/sip.ts)
export const DELETE = apiRoute(async (req, { params }: { params: Promise<{ key: string }> }) => {
  const { key } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  return NextResponse.json(await sipUndo(user, await sportNight(user, q.get("league"), q.get("event"), q.get("couch")), key, sipAt(q.get("at"))));
});
