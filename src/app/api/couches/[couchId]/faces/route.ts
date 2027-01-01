import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { putFace, readFaces, talkOf } from "@/lib/server/talk-faces";

// Whose face is on which line from outside in a watch along's talk (src/lib/server/talk-faces.ts): an episode's with ?season=&n=, a game's with ?league=&event=.
//   GET -> { faces: { "reddit:<id>": [{ id, name }] } }        read as it opens, and every few seconds while somebody's in it with you
//   POST { what, on } -> the same, with yours on that line or off it
type Params = { params: Promise<{ couchId: string }> };
const asked = (req: Request) => {
  const q = new URL(req.url).searchParams;
  return { season: q.get("season"), n: q.get("n"), league: q.get("league"), event: q.get("event") };
};

export const GET = apiRoute(async (req, { params }: Params) => {
  const { couchId } = await params;
  const user = await requireAuth(req);
  return NextResponse.json(await readFaces(await talkOf(user, couchId, asked(req))));
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { couchId } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json(await putFace(user, await talkOf(user, couchId, asked(req)), body));
});
