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
import { countGuest, countMade, countParty, notGuest, notMade, notParty, takeGuest, takeOne } from "./sign-ups";
import { signupMode } from "./way-in";

// An account made with only a name (docs/PLAN-ways-in.md, slice 3; the user's yes, December 24: "Dad's name is enough to start"), for somebody who came by a
// watch along's letters (letters.ts). It's signed in on the phone it's made on, and has no password: Settings is where they'd choose one, for another phone.
//
// Or for somebody who's only walked into a public lobby ("lobby": show-lobbies.ts), by the name we deal and nothing they typed. Counted apart from everybody else's (sign-ups.ts), and until it's been given a
// password or a place on a couch it's a guest's, which may do what a lobby needs and no more (guests.ts).

/** Another from there, taken as it's asked for (every way of making one counts together, and a lobby's guests apart: sign-ups.ts), or a no in words. makeGuest comes straight after it, and gives it back where
 *  nobody was made. */
export function mayMake(from: string, way: "guest" | "account" = "account"): void {
  const no = way === "guest" ? takeGuest(from) : takeOne(from);
  if (no) throw new HttpError(429, no, { why: "lots" });
}

/** Somebody with an account early access hasn't let in yet: the letters do, as a couch's own link does (lib/signups.ts), or it's a no in words. */
export async function letIn(user: SessionUser): Promise<void> {
  if (isApprovedUser(user) || isSuperAdminUser(user)) return;
  if (!invitesLetIn(await signupMode())) throw new HttpError(403, "You're on the list. We'll tell you when you're let in.", { why: "signups" });
  await pool.query(`UPDATE "user" SET approved = true WHERE id = $1`, [user.id]);
}

/** A username for somebody who never asked for one. In numbers that read as no letter: made of any, one in a few hundred spelled something the filter won't have, and nobody chose it. */
export const guestName = (): string => `guest_${[...randomBytes(14)].map((b) => "25679"[b % 5]).join("")}`;

export async function makeGuest(...a: Parameters<typeof make>): Promise<{ userId: string; cookies: string[] }> {
  let made = false;
  try {
    return await make(a[0], a[1], a[2], a[3], () => (made = true), a[5]);
  } catch (e) {
    if (!made) (a[3] === "lobby" ? notGuest : a[5] ? notParty : notMade)(a[5] ?? a[1]);
    throw e;
  }
}
async function make(who: { name: string; /** Its code; anything that isn't one (an animal, from a page left open) is left to be dealt. */ face: unknown; colour: unknown }, from: string, headers: Headers, way: "letters" | "party" | "lobby" | "game" = "letters", asMade: () => void = () => undefined, /** Counted by this game alone (sign-ups.ts takeParty). */ game?: string): Promise<{ userId: string; cookies: string[] }> {
  if (!invitesLetIn(await signupMode())) throw new HttpError(403, "New people can't come in just now. Sign in if you've been here before.", { why: "signups" });
  const face = partsOf(who.face) ? ownFace(who.face as string) : null;
  const colour = isPaletteColour(who.colour) ? who.colour : PALETTE[randomBytes(1)[0] % PALETTE.length].hex;
  // For the one sign-in below, and gone with it.
  const password = randomBytes(24).toString("base64url");
  let userId: string | null = null;
  let username = "";
  // (Everybody in a lobby's called much the same, and there are only so many ways to be quick_rose. It's never shown, and they choose their own with a password.)
  const names = way === "lobby" ? [0, 1, 2, 3, 4].map(guestName) : usernamesFor(who.name, colourName(colour));
  for (username of names) {
    userId = await auth.api.signUpEmail({ body: { name: who.name, username, email: placeholderEmail(username), password } }).then(
      (r) => r.user.id,
      (e: { body?: { code?: string } }) => {
        if (e.body?.code === "USERNAME_IS_ALREADY_TAKEN" || (way === "lobby" && e.body?.code === "NAME_WONT_DO")) return null;
        throw e;
      }
    );
    if (userId) break;
  }
  if (!userId) throw new HttpError(409, "Taken. Add a letter.", { field: "name" });
  (way === "lobby" ? countGuest : game ? countParty : countMade)(game ?? from);
  asMade();
  await accountMade(userId, way);
  await pool.query(`UPDATE "user" SET approved = true WHERE id = $1`, [userId]);
  await pool.query("INSERT INTO user_settings (user_id, face, colour) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET face = EXCLUDED.face, colour = EXCLUDED.colour", [userId, face, colour]);
  const res = await auth.api.signInUsername({ body: { username, password }, headers, asResponse: true });
  if (!res.ok) throw new HttpError(500, "Couldn't get you in. Try again.");
  await pool.query(`DELETE FROM account WHERE "userId" = $1 AND "providerId" = 'credential'`, [userId]);
  return { userId, cookies: res.headers.getSetCookie() };
}
