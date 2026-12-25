import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireSession } from "@/lib/server/auth-helpers";
import { auth } from "@/lib/auth";
import { atDoor, comeIn, nameFor } from "@/lib/server/letters";
import { letIn, makeGuest, mayMake } from "@/lib/server/guest-account";
import { whence } from "@/lib/server/letters-gate";

type Params = { params: Promise<{ letters: string }> };

// Four letters at the door (server/letters.ts), for anybody, signed in or not. GET: whose they are, the game and how many are there, or why not. POST { pick, name,
// animal, colour }: in, as you are; with no account, one's made by the name, on this phone, and it's signed in by the answer.
export const GET = apiRoute(async (req, { params }: Params) => {
  const { letters } = await params;
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  return NextResponse.json(await atDoor(letters, session?.user.id ?? null, whence(req.headers)), { headers: { "Cache-Control": "private, no-store" } });
});

export const POST = apiRoute(async (req, { params }: Params) => {
  const { letters } = await params;
  const from = whence(req.headers);
  const body = (await req.json().catch(() => ({}))) as { pick?: unknown; name?: unknown; animal?: unknown; colour?: unknown };
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  if (session) {
    const { user } = await requireSession(req);
    await letIn(user);
    return NextResponse.json(await comeIn(user.id, letters, body, from));
  }
  // The name first, and the letters with it: nothing's made for one that won't do, nor by letters that don't work.
  const name = await nameFor(body.name, letters, from);
  mayMake(from);
  const { userId, cookies } = await makeGuest({ name, animal: body.animal, colour: body.colour }, from, req.headers);
  const res = NextResponse.json(await comeIn(userId, letters, body, from));
  for (const c of cookies) res.headers.append("set-cookie", c);
  return res;
});
