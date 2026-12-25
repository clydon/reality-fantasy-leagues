import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuth, requireAuthSession } from "@/lib/server/auth-helpers";
import { gifsFor } from "@/lib/server/gifs";
import { readOneChat, sayToCouch } from "@/lib/server/one-chat";

// The one Chat (docs/PLAN-talk.md slice 4; one-chat.ts): GET, all the couch says to each other as you may read it, or one show's with
// `?season=`; `&v=` answers { unchanged } when nothing has changed (the open page polls every 5 s); `&from=` everything from there on, once
// you've read back (an earlier answer's `back`). POST { text | gif, hold } says something to the couch on no show: `hold`, the show whose last
// episode out it waits for, null for nobody. (Something on a show is still said at /api/seasons/[id]/chat.)
export const GET = apiRoute(async (req, { params }: { params: Promise<{ couchId: string }> }) => {
  const { couchId } = await params;
  const session = await requireAuthSession(req);
  const q = new URL(req.url).searchParams;
  const read = await readOneChat(session.user, couchId, { season: q.get("season"), v: q.get("v"), from: q.get("from"), readOnly: isImpersonating(session) });
  return NextResponse.json("items" in read ? { ...read, gifs: !!gifsFor(req) } : read);
});

export const POST = apiRoute(async (req, { params }: { params: Promise<{ couchId: string }> }) => {
  const { couchId } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { text?: unknown; gif?: unknown; hold?: unknown };
  return NextResponse.json({ message: await sayToCouch(user, couchId, body, gifsFor(req)) });
});
