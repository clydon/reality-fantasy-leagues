import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { asOneOfTheirOwn } from "@/lib/server/guests";
import { whence } from "@/lib/server/letters-gate";

// A first password, for an account that has none: made by a name alone at a watch along's letters (server/guest-account.ts), or signed in with Google. POST
// { password }. One that has a password changes it with the one it has (Better Auth's own changePassword). For somebody who's only
// walked into a public lobby it's the same as Keep my score (api/lobbies/keep): an account of their own from then on, counted and told of as one.
export const POST = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  if (isImpersonating(session)) throw new HttpError(403, "Acting as them: their password is theirs to choose");
  const { password } = (await req.json().catch(() => ({}))) as { password?: unknown };
  if (typeof password !== "string" || password.length < 8) throw new HttpError(400, "Make it 8 characters or more.");
  const set = () =>
    auth.api.setPassword({ body: { newPassword: password }, headers: req.headers }).then(
      () => undefined,
      (e: { body?: { code?: string } }) => {
        if (e.body?.code === "PASSWORD_ALREADY_SET") throw new HttpError(409, "You have a password already.");
        if (e.body?.code === "PASSWORD_TOO_LONG") throw new HttpError(400, "That's too long.");
        throw e;
      }
    );
  await asOneOfTheirOwn(session.user.id, whence(req.headers), set);
  return NextResponse.json({ ok: true });
});
