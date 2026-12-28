import { letter } from "@/lib/server/letter";
import { betterAuth } from "better-auth";
import { APIError, getOAuthState } from "better-auth/api";
import { username, admin } from "better-auth/plugins";
import { previewSession } from "./preview-session";
import { isPlaceholderEmail } from "@/lib/no-email";
import { whence } from "@/lib/server/letters-gate";
import { countMade, LETTERS_OUT, LETTERS_TO_THERE, mayWriteTo, oneMoreLetter, openNow, takeOne, type LetterKind } from "@/lib/server/sign-ups";
import { HttpError } from "@/lib/server/http-error";
import { googleTakesOver } from "@/lib/server/google-join";
import { authPool } from "@/lib/server/pool";
import { NAME_WONT, nameWontDo } from "@/lib/server/typed";

// A pool of its own, from pool.ts, which says why: it keeps a connection for as long as a sign-up takes, and what we ask inside one (openNow, below) has to come by another. Guarded there against an idle
// connection Neon drops, which can end the server (BACKLOG 39).

// Google sign-in (docs/PLAN-new-design.md step 9 part 2), only once its OAuth app's keys are in the environment: without
// them there's no provider, and the way in shows no Google button (way-in.ts googleOn). Its redirect URI is
// BETTER_AUTH_URL + /api/auth/callback/google. Apple needs a paid developer account, so it waits.
function socialProviders() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  return clientId && clientSecret ? { google: { clientId, clientSecret, prompt: "select_account" as const } } : {};
}

/** Where a request to Better Auth comes from; null for one our own server makes (somebody at the door by name: guest-account.ts), which counts its own. */
const doorOf = (headers: Headers | null | undefined) => ((at) => (at && at !== "?" ? at : null))(headers && whence(headers));

// This app's OWN, and now ONLY, account system -- the real identity behind everything in this
// repo (leagues, players, admin), not a parallel system nobody's league memberships are attached
// to. That used to not be true (Better Auth was a standalone signup with nothing wired to it,
// while real league access went through a totally separate SurvivorDraft session over CORS) --
// see README for that history. It changed once this repo got its own backend instead of riding
// on SurvivorDraft's: at that point there was no reason for two logins to keep existing, so this
// one absorbed the job.
//
// Chosen per explicit direction: Better Auth (not NextAuth/Auth.js), traditional email+password
// with a real reset-password flow (not magic-link-only) -- researched as the better-supported
// 2026 community choice rather than defaulting to older training-data familiarity with NextAuth.
export const auth = betterAuth({
  database: authPool,
  // No schema check at a cold start: every auth request waits on it, so one that fails on a dropped connection was a first-load 500
  // and a "[Better Auth] Could not validate" line (BACKLOG 39). Our migrations (db/migrations) own the schema, not Better Auth.
  // joins: your session and who you are in one trip, not two in a row, on every request (docs/PLAN-speed.md step 3).
  advanced: { database: { validateSchema: false, joins: true } },
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: [
    "https://gameyourshow.com",
    "https://www.gameyourshow.com",
    "https://reality-fantasy-leagues.vercel.app",
  ],
  // Signed in for 60 days since you last used the app, renewed at most daily (updateAge's default).
  // The default 7 is about the gap between two episodes: a player who only opens the app on episode
  // night was signed out about one week in two, and in the installed app that reads as it having
  // forgotten them. Existing sessions move to the new length on their next request.
  session: {
    expiresIn: 60 * 24 * 60 * 60,
  },
  // The preview service only (docs/PLAN-preview-release.md, step 16): its maker signs in each of a preview's made-up people through
  // this real route, many at once from the service's one address, which Better Auth's sign-in limit (on in production) refused with
  // 429. Every account there is made up, with a random password of its preview's own (tools/gameplay-bench/preview/live.cjs), so
  // the limit protects nothing there; everywhere else it stays as it is.
  ...(process.env.PREVIEW_SERVICE === "1" ? { rateLimit: { customRules: { "/sign-in/username": false as const } } } : {}),
  user: {
    // Asked just before a Google sign-in is joined to an account here that has its address (and it refuses if this throws, so nothing's joined that wasn't put right first). Settings' own Link Google
    // comes by here too: that's somebody signed in, adding a way in to their own account, and nothing of theirs goes.
    async validateUserInfo({ user, source }) {
      if (source.action !== "link-account" || source.oauth?.providerId !== "google") return;
      if ((await getOAuthState())?.link) return;
      if (!user.id || !user.email || user.emailVerified !== true) return { error: "account_not_linked" };
      await googleTakesOver(user.id, user.email);
    },
    additionalFields: {
      // Early access gate (db/migrations/0058_user_approval.sql): `input: false` keeps a signup
      // request from setting this itself -- only an admin's Let in (raw SQL, see
      // desk-person-actions.ts) flips it. defaultValue:false here overrides the
      // column's own DEFAULT true on every signup through this app, so an existing/seeded
      // account stays approved but a genuinely new one starts pending.
      approved: { type: "boolean", defaultValue: false, input: false },
    },
  },
  // A username-only account (no real email -- see no-email.ts) has nothing to confirm and never
  // could, so it's created confirmed. Applies to every
  // creation path (signup, admin-created users) since this runs at the adapter level. An account
  // made with Google keeps Google's word on its email. With sign-ups open (the desk's Who gets in),
  // it's approved as it's made.
  databaseHooks: {
    // The address on the net a sign-in was made from is never written down (0543): nothing of ours reads it, and /privacy says so. Better Auth goes on counting tries by it, in memory.
    session: { create: { before: async (session) => ({ data: { ...session, ipAddress: null } }) } },
    // Google put on an account by somebody who's only walked into a public lobby (server/guests.ts): it's theirs from then on, and somebody new.
    account: { create: { after: async (account) => void (account.providerId === "google" && (await (await import("@/lib/server/new-accounts")).accountKept(account.userId, "google"))) } },
    user: {
      create: {
        before: async (user, ctx) => {
          // A slur's nobody's name (typed.ts). One that Google has for them isn't typed here, so it's left off and not refused: they'd have no way in.
          const theirs = user as { name?: string; username?: string | null; displayUsername?: string | null };
          const no = await nameWontDo(theirs.name, theirs.username, theirs.displayUsername);
          if (no && !/callback|social/.test(ctx?.path ?? "")) throw new APIError("BAD_REQUEST", { message: NAME_WONT, code: "NAME_WONT_DO" });
          // So many from one place (sign-ups.ts), counted as it's asked: `after` keeps the count, and one that never gets there gives it back by itself. One that comes by Google's its own to stop, and is only counted: they'd come back from it to nothing.
          const door = doorOf(ctx?.headers);
          const lots = door && !/callback|social/.test(ctx?.path ?? "") ? takeOne(door) : null;
          if (lots) throw new APIError("TOO_MANY_REQUESTS", { message: lots, code: "LOTS_FROM_HERE" });
          return {
            data: {
              ...user,
              // A display name is at most 15 characters (the user, 2026-12-08: an arbitrary limit, so long names aren't an edge case).
              name: no ? "Somebody" : String(user.name ?? "").trim().slice(0, 15),
              emailVerified: isPlaceholderEmail(user.email) || user.emailVerified === true,
              // With sign-ups open (the desk's Who gets in), let in as it's made.
              ...((await openNow()) ? { approved: true } : {}),
            },
          };
        },
        after: async (user, ctx) => {
          const door = doorOf(ctx?.headers);
          if (door) countMade(door);
          // The admins are told, with the invite they came by: the page they made it on, or the one Google brings them back to. (One our own server makes says so itself.)
          if (!ctx?.headers) return;
          const google = /callback|social/.test(ctx.path ?? "");
          const page = google ? (await getOAuthState().catch(() => null))?.callbackURL : ctx.headers.get("referer");
          await (await import("@/lib/server/new-accounts")).accountMade(user.id, google ? "google" : "password", typeof page === "string" ? page : null);
        },
      },
      update: {
        before: async (data) => {
          const theirs = data as { name?: string; username?: string | null; displayUsername?: string | null };
          if (await nameWontDo(theirs.name, theirs.username, theirs.displayUsername)) throw new APIError("BAD_REQUEST", { message: NAME_WONT, code: "NAME_WONT_DO" });
          return typeof data.name === "string" ? { data: { ...data, name: data.name.trim().slice(0, 15) } } : { data };
        },
      },
    },
  },
  socialProviders: socialProviders(),
  // Sign-in only needs who you are: the provider's tokens are kept (Better Auth stores them) but encrypted.
  // allowDifferentEmails: Settings' Link Google (docs/PLAN-new-design.md step 15 part 1) links a Google sign-in to the
  // account you're signed in to even when its email isn't the account's: a username-only account has no real email to
  // match. It only applies to that signed-in link; signing in with Google still finds an account by its own Google link.
  // requireLocalEmailVerified: off, since an account whose address was never confirmed is put right as it's joined (validateUserInfo above), where Better Auth would only turn its owner away.
  account: { encryptOAuthTokens: true, accountLinking: { allowDifferentEmails: true, requireLocalEmailVerified: false } },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // An email's optional here (for a password that's forgotten), so one that isn't confirmed yet keeps nobody out: while this was on, giving one
    // shut the door on you till its letter came, and leaving it blank let you straight in (somebody was stuck at it, 2026-12-27). What an address
    // on its own may do still waits until it's confirmed: claim an invite that was sent to it (server/invites.ts). Google
    // joins one here with the same email, which is put right first where it was never confirmed (server/google-join.ts).
    requireEmailVerification: false,
    // Set from an email: every phone that was signed in is out, since it may be somebody getting another person out of their account. This one signs
    // in after (server/new-password.ts). Changed in Settings, knowing the old one, the others stay.
    revokeSessionsOnPasswordReset: true,
    async sendResetPassword({ user, token }, request) {
      // A username-only account has no real address to send to (see no-email.ts).
      if (isPlaceholderEmail(user.email)) return;
      if (!mayWriteTo("password", user.email, doorOf(request?.headers))) return console.warn("[email] a new password's link wasn't sent: that's enough of them to one address, or from one place, today");
      await sendAuthEmail({
        to: user.email,
        subject: "Your new password",
        kind: "password",
        // Straight to our own page, at the site's own address (the page: app/(new)/reset-password).
        ...letter({
          lines: [`Hi ${user.name},`, "Here’s your link to set a new password. It signs you in, too."],
          button: "Set a new password",
          url: `${(process.env.BETTER_AUTH_URL || "").replace(/\/+$/, "")}/reset-password?token=${encodeURIComponent(token)}`,
          small: ["It works once, for an hour.", "Didn’t ask for this? Leave it, and your password stays as it is."],
        }),
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    // Its link's good for three days, not the hour that's Better Auth's own: somebody who opens it the next morning shouldn't find it dead.
    expiresIn: 3 * 24 * 60 * 60,
    // Defaults to off: without it, the emailed link opened on another phone confirms the address but leaves them
    // at the sign-in form with no session, which reads as the link having done nothing.
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }, request) {
      // Pre-verified by the databaseHooks above -- this shouldn't fire for one, but matches
      // sendResetPassword's own guard rather than assuming that always holds.
      if (isPlaceholderEmail(user.email)) return;
      // One that may not go today keeps nobody out: they're in, and Settings sends it another day.
      await sendConfirmLetter(user, url, doorOf(request?.headers)).catch((e) => {
        if (!(e instanceof HttpError)) throw e;
        console.warn(`[email] a letter asking about an address wasn't sent: ${e.message}`);
      });
    },
  },
  plugins: [
    // Adds `username`/`displayUsername` to the user model and a `/sign-in/username` endpoint --
    // signup is username + email + password, sign-in accepts either (the client picks which
    // endpoint to call based on whether the input looks like an email; see login-screen.tsx).
    username(),
    // Covers nearly all of the Admin user-management surface natively: list/create/update users,
    // set-password, impersonate/stop-impersonating, ban, sessions, remove -- see that endpoint
    // list in node_modules/better-auth/dist/plugins/admin/routes.mjs. League-scoped admin actions
    // (leagues/memberships) still need custom routes; this plugin has no concept of a league.
    // A stopped account (the desk's Stop them signing in: its ban) is told so plainly at sign-in.
    admin({ bannedUserMessage: "This account can't sign in right now." }),
    // A live preview's made-up viewer signed in by the server (preview-session.ts): on the preview service and in development only.
    ...(process.env.NODE_ENV !== "production" || process.env.PREVIEW_SERVICE === "1" ? [previewSession()] : []),
  ],
});

/** The letter that asks whether an address is theirs: as an account's made, and from Settings (server/my-email.ts). Refused (a 429, in words) past what one address, one connection
 *  (`door`) or the day may have of them: anybody can type anybody's address. */
export async function sendConfirmLetter(user: { name: string; email: string }, url: string, door: string | null) {
  if (!mayWriteTo("confirm", user.email, door)) throw new HttpError(429, LETTERS_TO_THERE);
  await sendAuthEmail({
    to: user.email,
    kind: "confirm",
    subject: "Confirm your email",
    ...letter({
      lines: [`Hi ${user.name},`, "You’re in already. This tells us the address is yours, for the day you forget your password."],
      button: "Confirm my email",
      url,
      small: ["Didn’t make an account at Game Your Show? Leave this, and nothing happens."],
    }),
  });
}

// Dev-mode fallback: without a real RESEND_API_KEY, reset links are logged to the server
// console instead of emailed -- lets the whole flow be exercised locally with zero external
// dependency, while staying a one-line swap away from actually sending mail. Also the desk's
// Let in (desk-person-actions.ts: "You're in", to someone who was waiting).
// `kind`: what it's for, each with its share of a day's emails (sign-ups.ts); past it, a 429 in words, and nothing's sent.
export async function sendAuthEmail({ to, subject, text, html, kind }: { to: string; subject: string; text: string; html?: string; kind: LetterKind }) {
  if (!(await oneMoreLetter(kind))) throw new HttpError(429, LETTERS_OUT);
  if (!process.env.RESEND_API_KEY) {
    console.log(`\n[auth email -- no RESEND_API_KEY set, logging instead of sending]\nTo: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  const { Resend } = await import("resend");
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: process.env.AUTH_EMAIL_FROM || "onboarding@resend.dev",
    to,
    subject,
    text,
    ...(html ? { html } : {}),
  });
  // It answers with what went wrong and throws nothing. Unread, a letter that never left was nobody's to know of; now it's in the log (without the address), and
  // whoever sent it knows.
  if (error) {
    const why = `${error.name}: ${String(error.message).replace(/[^\s@<("']+@[^\s>)"',]+/g, "an address")}`;
    console.error(`[email] "${subject}" wasn't sent (${why})`);
    throw new Error(why);
  }
}
