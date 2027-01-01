import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { addHere, dropHere } from "@/lib/server/ballot";

// Somebody in the room with no phone, on a ballot (ballot.ts; docs/PLAN-award-shows.md, section 6b): a seat with no account, whose picks are made on the phone of whoever typed them in.
//   POST    { league, name }   them, in
//   DELETE  { league, seat }   taken off again, till the show starts
type Params = { params: Promise<{ seasonId: string }> };

export const POST = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { league?: unknown; name?: unknown };
  return NextResponse.json(await addHere(user, seasonId, body.league, body.name));
});
export const DELETE = apiRoute(async (req, { params }: Params) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const body = (await req.json().catch(() => ({}))) as { league?: unknown; seat?: unknown };
  return NextResponse.json(await dropHere(user, seasonId, body.league, body.seat));
});
