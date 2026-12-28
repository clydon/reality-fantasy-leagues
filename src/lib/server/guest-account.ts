import { randomBytes } from "node:crypto";
import { auth } from "@/lib/auth";
import { ownFace, partsOf } from "@/lib/faces";
import { placeholderEmail } from "@/lib/no-email";
import { colourName, isPaletteColour, PALETTE } from "@/lib/people";
import { invitesLetIn } from "@/lib/signups";
import { usernamesFor } from "@/new/way-in";
import { isApprovedUser, isSuperAdminUser, type SessionUser } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { accountMade } from "./new-accounts";
import { countMade, notMade, takeOne } from "./sign-ups";
import { signupMode } from "./way-in";

// An account made with only a name (docs/PLAN-ways-in.md, slice 3; the user's yes, December 24: "Dad's name is enough to start"), for somebody who came by a
// watch along's letters (letters.ts). It's signed in on the phone it's made on, and has no password: Settings is where they'd choose one, for another phone.

/** Another from there, taken as it's asked for (every way of making one counts together: sign-ups.ts), or a no in words. makeGuest comes straight after it, and gives it back where nobody was made. */
export function mayMake(from: string): void {
  const no = takeOne(from);
  if (no) throw new HttpError(429, no, { why: "lots" });
}

/** Somebody with an account early access hasn't let in yet: the letters do, as a couch's own link does (lib/signups.ts), or it's a no in words. */
export async function letIn(user: SessionUser): Promise<void> {
  if (isApprovedUser(user) || isSuperAdminUser(user)) return;
  if (!invitesLetIn(await signupMode())) throw new HttpError(403, "You're on the list. We'll tell you when you're let in.", { why: "signups" });
  await pool.query(`UPDATE "user" SET approved = true WHERE id = $1`, [user.id]);
}

export async function makeGuest(...a: Parameters<typeof make>): Promise<{ userId: string; cookies: string[] }> {
  let made = false;
  try {
    return await make(a[0], a[1], a[2], a[3], () => (made = true));
  } catch (e) {
    if (!made) notMade(a[1]);
    throw e;
  }
}
async function make(who: { name: string; /** Its code; anything that isn't one (an animal, from a page left open) is left to be dealt. */ face: unknown; colour: unknown }, from: string, headers: Headers, way: "letters" | "party" = "letters", asMade: () => void = () => undefined): Promise<{ userId: string; cookies: string[] }> {
  if (!invitesLetIn(await signupMode())) throw new HttpError(403, "New people can't come in just now. Sign in if you've been here before.", { why: "signups" });
  const face = partsOf(who.face) ? ownFace(who.face as string) : null;
  const colour = isPaletteColour(who.colour) ? who.colour : PALETTE[randomBytes(1)[0] % PALETTE.length].hex;
  // For the one sign-in below, and gone with it.
  const password = randomBytes(24).toString("base64url");
  let userId: string | null = null;
  let username = "";
  for (username of usernamesFor(who.name, colourName(colour))) {
    userId = await auth.api.signUpEmail({ body: { name: who.name, username, email: placeholderEmail(username), password } }).then(
      (r) => r.user.id,
      (e: { body?: { code?: string } }) => {
        if (e.body?.code === "USERNAME_IS_ALREADY_TAKEN") return null;
        throw e;
      }
    );
    if (userId) break;
  }
  if (!userId) throw new HttpError(409, "Taken. Add a letter.", { field: "name" });
  countMade(from);
  asMade();
  await accountMade(userId, way);
  await pool.query(`UPDATE "user" SET approved = true WHERE id = $1`, [userId]);
  await pool.query("INSERT INTO user_settings (user_id, face, colour) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET face = EXCLUDED.face, colour = EXCLUDED.colour", [userId, face, colour]);
  const res = await auth.api.signInUsername({ body: { username, password }, headers, asResponse: true });
  if (!res.ok) throw new HttpError(500, "Couldn't get you in. Try again.");
  await pool.query(`DELETE FROM account WHERE "userId" = $1 AND "providerId" = 'credential'`, [userId]);
  return { userId, cookies: res.headers.getSetCookie() };
}
