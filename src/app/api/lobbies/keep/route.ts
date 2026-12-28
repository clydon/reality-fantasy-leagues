import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { asOneOfTheirOwn, isGuest } from "@/lib/server/guests";
import { whence } from "@/lib/server/letters-gate";
import { bodyOf } from "@/lib/server/lobby-once";
import { rename } from "@/lib/server/profile";

// Keep my score (docs/PLAN-lobbies.md): the account somebody's been playing on, made theirs with a username and a password. Nothing moves and nothing's typed twice: their seats, their picks and where they are
// are on it already, and they stay signed in here.
//   POST { username, password }   ->   { username }
// 409 with { field: "username" }: somebody has it. 400 with `field`: that one won't do, or the password's too short. 409 why "account": it's an account like any other already.
export const POST = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(403, "Acting as them: their password is theirs to choose");
  const body = await bodyOf<{ username: unknown; password: unknown }>(req);
  const username = typeof body.username === "string" ? body.username.trim() : "";
  const { password } = body;
  if (!(await isGuest(session.user.id))) {
    // The same tap again, its answer lost on the way.
    if (username && username.toLowerCase() === (session.user as { username?: string | null }).username) return NextResponse.json({ username: username.toLowerCase() });
    throw new HttpError(409, "This is an account already. Settings has its password.", { why: "account" });
  }
  // The password first: a name's never changed for one that won't do.
  if (typeof password !== "string" || password.length < 8) throw new HttpError(400, "Make it 8 characters or more.", { field: "password" });
  if (password.length > 128) throw new HttpError(400, "That’s too long.", { field: "password" });
  await asOneOfTheirOwn(session.user.id, whence(req.headers), async () => {
    await rename(req, session, username, username).catch((e) => {
      throw e instanceof HttpError ? new HttpError(e.status, e.message, { field: "username" }) : e;
    });
    await auth.api.setPassword({ body: { newPassword: password }, headers: req.headers });
  });
  return NextResponse.json({ username: username.toLowerCase() });
});
