import { createEmailVerificationToken } from "better-auth/api";
import { auth, sendConfirmLetter } from "@/lib/auth";
import { isEmail } from "@/lib/email-slip";
import { isPlaceholderEmail, placeholderEmail, realEmail } from "@/lib/no-email";
import { isImpersonating, type Session } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { Made, whence } from "./letters-gate";

// Your own email (Settings, Account): put right, given for the first time, or its letter sent again. A changed one is what a forgotten password goes to from there on, so it's unconfirmed till its own
// letter's opened, and nothing sent to the one before opens anything any more.

/** Letters somebody can ask for in a day, and passwords they can try in an hour: nobody's inbox is filled from here (nor from any number of accounts: sign-ups.ts), and no
 *  password's found by asking. */
const letters = ((globalThis as { gysEmailLetters?: Made }).gysEmailLetters ??= new Made(6, 86_400_000));
const tries = ((globalThis as { gysEmailTries?: Made }).gysEmailTries ??= new Made(10));

interface Mine {
  email: string;
  confirmed: boolean;
  password: boolean;
}

async function mine(id: string): Promise<Mine> {
  const { rows } = await pool.query(
    `SELECT email, "emailVerified" AS confirmed, EXISTS (SELECT 1 FROM account a WHERE a."userId" = u.id AND a."providerId" = 'credential') AS password FROM "user" u WHERE id = $1`,
    [id]
  );
  if (!rows[0]) throw new HttpError(404, "No such account");
  return rows[0];
}

/** Its letter, by hand rather than Better Auth's own route: that one keeps a letter that didn't go to itself, and whoever asked is waiting for it. Why it didn't, or null. */
async function send(req: Request, user: { id: string; name: string }, email: string): Promise<HttpError | null> {
  const { secret, baseURL } = await auth.$context;
  const token = await createEmailVerificationToken(secret, email);
  return sendConfirmLetter({ name: user.name, email }, `${baseURL}/verify-email?token=${token}&callbackURL=${encodeURIComponent("/settings?page=account")}`, whence(req.headers)).then(
    () => null,
    (e) => (e instanceof HttpError ? e : new HttpError(502, "Couldn’t send it. Try again in a minute."))
  );
}

/** The one that's there, its letter again. */
export async function sendAgain(req: Request, session: Session): Promise<{ email: string }> {
  if (isImpersonating(session)) throw new HttpError(403, "Acting as them: their email is theirs to confirm");
  const { id, name } = session.user;
  const is = await mine(id);
  const email = realEmail(is.email);
  if (!email) throw new HttpError(409, "There’s no email on your account yet.");
  if (is.confirmed) throw new HttpError(409, "It’s confirmed already.");
  mayWrite(id);
  const no = await send(req, { id, name }, email);
  if (no) throw no;
  return { email };
}

function mayWrite(id: string) {
  if (!letters.may(id)) throw new HttpError(429, "That’s a few emails in a row. Try again tomorrow.");
  letters.one(id);
}

/** Whether that's their password: ten tries in an hour, whatever it's asked for (their email, their account's end). */
export async function theirPassword(req: Request, id: string, password: unknown): Promise<void> {
  if (typeof password !== "string" || !password) throw new HttpError(403, "Your password first.", { why: "password" });
  if (!tries.may(id)) throw new HttpError(429, "That’s a few tries. Try again in an hour.");
  await auth.api.verifyPassword({ body: { password }, headers: req.headers }).catch(() => {
    tries.one(id);
    throw new HttpError(403, "That isn’t your password.", { why: "password" });
  });
}

/** Another email. A confirmed one is what gets somebody back in, so with one of those to lose they say their password first (`why: "password"`); one that was never confirmed is put right with nothing asked. */
export async function changeEmail(req: Request, session: Session, raw: unknown, password: unknown): Promise<{ email: string; sent: boolean }> {
  if (isImpersonating(session)) throw new HttpError(403, "Acting as them: change it on the desk, under Name and email");
  const { id, name } = session.user;
  const email = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!isEmail(email) || email.length > 254 || isPlaceholderEmail(email)) throw new HttpError(400, "That email doesn’t look right.");
  const is = await mine(id);
  if (email === is.email.toLowerCase()) return is.confirmed ? { email, sent: false } : { ...(await sendAgain(req, session)), sent: true };
  if (is.confirmed && realEmail(is.email) && is.password) await theirPassword(req, id, password);
  // (What making an account says of one, too.)
  const has = () => new HttpError(409, "There’s another account with that email.");
  if ((await pool.query(`SELECT 1 FROM "user" WHERE lower(email) = $1 AND id <> $2`, [email, id])).rowCount) throw has();
  mayWrite(id);
  await pool.query(`UPDATE "user" SET email = $2, "emailVerified" = false, "updatedAt" = now() WHERE id = $1`, [id, email]).catch((e: { code?: string }) => {
    throw e.code === "23505" ? has() : e;
  });
  // A link to a new password that went to the one before: that may be somebody else's inbox.
  await pool.query(`DELETE FROM verification WHERE identifier LIKE 'reset-password:%' AND value = $1`, [id]);
  return { email, sent: !(await send(req, { id, name }, email)) };
}

/** Off the account, with nothing in its place: their password first, since it's how they'd get back in without it. One who has none (Google, or a name alone) makes one up before. */
export async function removeEmail(req: Request, session: Session, password: unknown): Promise<void> {
  if (isImpersonating(session)) throw new HttpError(403, "Acting as them: their email is theirs to remove");
  const { id, name } = session.user;
  const is = await mine(id);
  if (!realEmail(is.email)) throw new HttpError(409, "There’s no email on your account.");
  if (!is.password) throw new HttpError(409, "Choose a password first, so you can still sign in.");
  await theirPassword(req, id, password);
  // (Nothing to confirm, so it's as one made with a username alone: auth.ts.)
  await pool.query(`UPDATE "user" SET email = $2, "emailVerified" = true, "updatedAt" = now() WHERE id = $1`, [id, placeholderEmail(((session.user as { username?: string | null }).username || name).replace(/\s+/g, ""))]);
  await pool.query(`DELETE FROM verification WHERE (identifier LIKE 'reset-password:%' AND value = $1) OR lower(identifier) = $2`, [id, is.email.toLowerCase()]);
}
