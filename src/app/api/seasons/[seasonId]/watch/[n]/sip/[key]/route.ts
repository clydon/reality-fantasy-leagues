import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { saysIn } from "@/lib/server/whose-copy";
import { showNight, sipAt, sipUndo } from "@/lib/server/sip";

// DELETE ?couch=&at=   a tap of yours taken back, by the key your phone made for it (src/lib/server/sip.ts)
type Params = { params: Promise<{ seasonId: string; n: string; key: string }> };

export const DELETE = apiRoute(async (req, { params }: Params) => {
  const { seasonId, n, key } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  return NextResponse.json(await sipUndo(user, await showNight(user, seasonId, q.get("couch"), n, saysIn(q)), key, sipAt(q.get("at"))));
});
