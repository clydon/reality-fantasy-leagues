import { auth } from "@/lib/auth";
import { colourName } from "@/lib/people";
import { isImpersonating, requireSession } from "./auth-helpers";
import { HttpError } from "./db";
import { letIn, makeGuest, mayMake } from "./guest-account";
import { whence } from "./letters-gate";
import { dealtBy, isOnce } from "./show-lobbies";

// Whoever's tapped their way into a lobby (api/lobbies/join, api/lobbies/private): as they are if they're signed in, else with an account made this moment by the name we deal, on this phone. The answer signs
// it in with `cookies`.

/** Accounts just made, by what the page said with the tap: the same tap again (its answer never came) is the same account. */
const making = ((globalThis as { gysLobbyMade?: Map<string, Promise<{ userId: string; cookies: string[] }>> }).gysLobbyMade ??= new Map());
const HELD_MS = 2 * 60_000;

/** `once`: 36 of 0-9 and a-f the page made up as it opened. Everything that could say no to them is asked before this is. */
export async function whoComes(req: Request, once: unknown): Promise<{ userId: string; cookies: string[]; made: boolean }> {
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  if (session) {
    if (isImpersonating(session)) throw new HttpError(403, "Acting as them: a seat’s theirs to take");
    const { user } = await requireSession(req);
    await letIn(user);
    return { userId: user.id, cookies: [], made: false };
  }
  if (!isOnce(once)) throw new HttpError(400, "once: 36 of 0-9 and a-f, made up as the page opens", { why: "once" });
  let one = making.get(once);
  if (!one) {
    const from = whence(req.headers);
    mayMake(from, "guest");
    const { colour, face } = dealtBy(once);
    // (Never by the name they've given their friends: that's for that table alone, and the admins' alert says an account's.)
    one = makeGuest({ name: `Quick ${colourName(colour)}`, face, colour }, from, req.headers, "lobby");
    making.set(once, one);
    one.then(
      () => setTimeout(() => making.delete(once), HELD_MS).unref?.(),
      () => making.delete(once)
    );
  }
  return { ...(await one), made: true };
}
