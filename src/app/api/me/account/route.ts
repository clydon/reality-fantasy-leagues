import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireSession } from "@/lib/server/auth-helpers";
import { endMine, myEnd } from "@/lib/server/my-account";

// Your account's end (server/my-account.ts). GET: what would go, what would stay, and what it asks for first. DELETE { password }, or { code: your username } where there's no password: it's deleted, and
// this phone's signed out. Open to somebody still waiting to be let in, too: it's theirs to delete.
export const GET = apiRoute(async (req) => NextResponse.json(await myEnd(await requireSession(req))));

export const DELETE = apiRoute(async (req) => {
  const session = await requireSession(req);
  const { finishing, cookies } = await endMine(req, session, ((await req.json().catch(() => null)) ?? {}) as { password?: unknown; code?: unknown });
  const res = NextResponse.json({ ok: true, finishing });
  for (const c of cookies) res.headers.append("set-cookie", c);
  return res;
});
