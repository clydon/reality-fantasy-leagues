"use client";

import { createAuthClient } from "better-auth/react";
import { usernameClient, adminClient } from "better-auth/client/plugins";
import { forgetResumePage } from "@/lib/resume-page";

// This app's own, and now only, session (see src/lib/auth.ts for why "now only"). No baseURL: it
// defaults to the same-origin "/api/auth" (better-auth/dist/client/config.mjs), which is correct
// everywhere this runs since the API route lives in this same Next.js app. An explicit baseURL
// here used to read process.env.BETTER_AUTH_URL -- a SERVER-only var Next.js never inlines into
// the browser bundle (only NEXT_PUBLIC_* vars are), so every deployed environment silently fell
// back to its hardcoded "http://localhost:8935" default and every fetch failed off that machine.
export const authClient = createAuthClient({
  plugins: [usernameClient(), adminClient()],
});

export const { useSession, signIn, signUp, signOut, requestPasswordReset, resetPassword, updateUser, changePassword, admin } = authClient;

// signIn.username({username, password}) and signIn.email({email, password}) are two different
// endpoints (the username plugin doesn't also do email lookup) -- this picks the right one based
// on whether the input looks like an email, so the login form can offer one "username or email"
// field instead of asking the user which kind of thing they typed.
export function signInWithIdentifier(identifier: string, password: string) {
  return identifier.includes("@") ? signIn.email({ email: identifier, password }) : signIn.username({ username: identifier, password });
}

// The one way out, shared by the sidebar, the mobile More sheet, Account settings and the
// Dashboard. Two things it gets right that four hand-rolled copies did not:
//
//   * it always lands on "/" -- signing out from /account used to leave you sitting on /account,
//     which then re-rendered as the signup form;
//   * it's a full page load, so every piece of client state (the Zustand store's identity, loaded
//     league, cached queries) is gone rather than reset by hand. Same reasoning as AuthGate's
//     stop-impersonating and exit-demo paths, which already reload for exactly this reason.
//
// Best-effort on the network call: a failed sign-out request must still get you off the page, and
// the cookie is cleared server-side either way on the next authenticated request.
//
// While you're viewing as someone (Act as them), signing out ends that hour first (the desk's route, which writes its end
// in their History) and then signs you out: signing out only the hour would leave your own session waiting in Better
// Auth's admin_session cookie (docs/PLAN-desk-parity.md Noticed af, step 8). Not viewing as anyone, it's nothing to end.
async function endAnyHour() {
  await fetch("/api/desk/acting?ifActing", { method: "DELETE" }).catch(() => {});
}

/** Signing out turns this phone's notifications off first (BACKLOG 237: a signed-out phone kept getting your pushes). Never holds
 *  the sign-out up for long: a browser that won't answer gets two seconds. */
async function phoneOff() {
  try {
    const { disablePushOnThisDevice } = await import("./push-client");
    await Promise.race([disablePushOnThisDevice(), new Promise((r) => setTimeout(r, 2000))]);
  } catch {
    // ignored on purpose: signing out matters more
  }
}

/** Said as signing out begins: the page still open keeps nothing more (kept-reads.tsx saves as a page is left, which put it all back). */
export const SIGNED_OUT = "gys-signed-out";

/** What this phone kept of Home's and the shows' reads (src/new/kept-reads.tsx's key, kept-store.ts's database): forgotten on signing out. */
function forgetKept() {
  window.dispatchEvent(new Event(SIGNED_OUT));
  try {
    localStorage.removeItem("gys.kept-reads");
    localStorage.removeItem("gys.sports");
    indexedDB.deleteDatabase("gys-kept");
  } catch {
    // storage off: nothing kept
  }
}

export async function logOut() {
  forgetKept();
  try {
    await endAnyHour();
    await phoneOff();
    await signOut();
    forgetResumePage();
  } catch {
    // ignored on purpose -- see above
  }
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = "/";
}

/** logOut, landing somewhere else: the new design's front door is /welcome (docs/PLAN-new-design.md step 9 part 2). */
export async function logOutTo(to: string) {
  forgetKept();
  try {
    await endAnyHour();
    await phoneOff();
    await signOut();
    forgetResumePage();
  } catch {
    // ignored on purpose, as logOut
  }
  window.location.href = to;
}
