import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { colourName } from "@/lib/people";
import { apiRoute } from "@/lib/server/api-route";
import { isImpersonating, requireSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { letIn, makeGuest, mayMake } from "@/lib/server/guest-account";
import { whence } from "@/lib/server/letters-gate";
import { dealtBy, isOnce, joinLobby, wantOf } from "@/lib/server/show-lobbies";

// Into a public lobby (docs/PLAN-lobbies.md; src/lib/server/show-lobbies.ts), in one tap and one request.
//   POST { season, episode, kind, once, anyway? }   ->   { lobby, kind, seasonId, episode, already, go, made }
// Signed in, as you are. With no account, one's made by the name we deal, on this phone, and the answer signs it in (guest-account.ts): `once`, 36 letters and digits (0-9, a-f) the page makes up as it's
// opened and sends with every tap on it, is what makes two taps the one account, and what their name, color and face are dealt by (the page's read, asked with it, says who that is). Tapped again, it's the seat you have. `go`: where to go next.
// 409 with `why`: "aired" (its picks have closed), "none" (not on this episode), "ahead" (you're further back on the show: `at`, the episode you're on; `may`, whether { anyway: true } would let you in).

/** Accounts just made, by what the page said with the tap: the same tap again (its answer never came) is the same account. */
const making = ((globalThis as { gysLobbyMade?: Map<string, Promise<{ userId: string; cookies: string[] }>> }).gysLobbyMade ??= new Map());
const HELD_MS = 2 * 60_000;

export const POST = apiRoute(async (req) => {
  const body = (await req.json().catch(() => ({}))) as { season?: unknown; episode?: unknown; kind?: unknown; once?: unknown; anyway?: unknown };
  // What they want first: nobody's given an account to be told no with.
  const want = await wantOf(body);
  const o = { anyway: body.anyway === true };
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  if (session) {
    if (isImpersonating(session)) throw new HttpError(403, "Acting as them: a seat’s theirs to take");
    const { user } = await requireSession(req);
    await letIn(user);
    return NextResponse.json({ ...(await joinLobby(user.id, want, o)), made: false });
  }
  const once = body.once;
  if (!isOnce(once)) throw new HttpError(400, "once: 36 of 0-9 and a-f, made up as the page opens", { why: "once" });
  let one = making.get(once);
  if (!one) {
    const from = whence(req.headers);
    mayMake(from, "guest");
    const { colour, face } = dealtBy(once);
    one = makeGuest({ name: `Quick ${colourName(colour)}`, face, colour }, from, req.headers, "lobby");
    making.set(once, one);
    one.then(
      () => setTimeout(() => making.delete(once), HELD_MS).unref?.(),
      () => making.delete(once)
    );
  }
  const { userId, cookies } = await one;
  const res = NextResponse.json({ ...(await joinLobby(userId, want, o)), made: true });
  for (const c of cookies) res.headers.append("set-cookie", c);
  return res;
});
