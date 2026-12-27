import { auth } from "@/lib/auth";
import { realEmail } from "@/lib/no-email";
import { asTyped } from "@/lib/usernames";
import { HttpError, pool } from "./db";

// Setting a new password from an emailed link (the page: welcome/password.tsx). Better Auth makes the link's token, keeps it an hour and takes it
// once; what's here is what its own endpoint leaves out: whether the link is still good before anything's typed, whose it is, and being signed in
// after. Whoever has the link has the inbox, so it confirms the address too: without that, somebody who never confirmed theirs would set a password
// and still be kept out.

const verificationOf = async (token: string) => {
  const { internalAdapter } = await auth.$context;
  const v = await internalAdapter.findVerificationValue(`reset-password:${token}`);
  return v && v.expiresAt > new Date() ? { userId: v.value, adapter: internalAdapter } : null;
};

export interface ResetLink {
  name: string;
  /** What they sign in with: people forget that as often. */
  signIn: string;
}

/** Whose link it is, while it's good; null once it's been used, or is over an hour old, or never was one. */
export async function resetLink(token: string | null): Promise<ResetLink | null> {
  if (!token || token.length > 200) return null;
  const v = await verificationOf(token);
  const user = v && ((await v.adapter.findUserById(v.userId)) as { name: string; email: string; username?: string | null } | null);
  if (!user) return null;
  return { name: user.name, signIn: (user.username && asTyped(user.username, user.name)) || realEmail(user.email) || user.name };
}

export const GONE = "That link has been used, or it’s over an hour old.";

/** The new password, and in: the session's cookies, or null where it's set but they have to sign in themselves. Every phone that was in is out
 *  (auth.ts revokeSessionsOnPasswordReset) and hears nothing more, but this one (`here`: its push endpoint), as Your phones does it (phones.ts). */
export async function setNewPassword(token: string, password: string, headers: Headers, here: string | null): Promise<string[] | null> {
  const v = await verificationOf(token);
  if (!v) throw new HttpError(410, GONE);
  if (password.length < 8) throw new HttpError(400, "Make it 8 characters or more.");
  if (password.length > 128) throw new HttpError(400, "That’s too long: 128 characters at most.");
  // Taken once: a second tap, or the link opened twice, is refused by Better Auth itself.
  await auth.api.resetPassword({ body: { token, newPassword: password } }).catch(() => {
    throw new HttpError(410, GONE);
  });
  const user = (await v.adapter.findUserById(v.userId)) as { id: string; email: string; emailVerified: boolean };
  if (!user.emailVerified) await v.adapter.updateUser(user.id, { emailVerified: true });
  await pool.query("DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint IS DISTINCT FROM $2", [user.id, here]);
  const res = await auth.api.signInEmail({ body: { email: user.email, password }, headers, asResponse: true }).catch((e) => {
    console.error("[new password] set, but not signed in:", (e as Error).message);
    return null;
  });
  return res?.ok ? res.headers.getSetCookie() : null;
}
