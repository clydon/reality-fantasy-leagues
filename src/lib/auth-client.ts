"use client";

import { createAuthClient } from "better-auth/react";
import { usernameClient, adminClient } from "better-auth/client/plugins";
import { writeHere } from "@/lib/party";
import { APP_CACHE, KEPT_ME } from "@/lib/kept-app";
import { forgetResumePage } from "@/lib/resume-page";
import { usernameFrom } from "@/lib/usernames";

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
// field instead of asking the user which kind of thing they typed. A username's put right as making one puts it right (a space
// goes, José's Jose), since what they typed then is what they'll type now. (One made before new ones were 15 at most can be 30.)
export const isEmailTyped = (identifier: string) => /[^@\s].*@/.test(identifier);
export function signInWithIdentifier(identifier: string, password: string) {
  return isEmailTyped(identifier) ? signIn.email({ email: identifier.trim(), password }) : signIn.username({ username: usernameFrom(identifier, 30) || identifier, password });
}

// The one way out. It's a full page load, so every piece of client state (cached queries, the stores) is gone rather than reset by hand,
// as Return to my account's is (src/new/session.tsx).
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
  // Who the party at /play takes them for (src/lib/party.ts). A night of theirs that hasn't been sent stays, marked as theirs, and goes to nobody else.
  writeHere(null);
  try {
    localStorage.removeItem("gys.kept-reads");
    localStorage.removeItem(KEPT_ME);
    localStorage.removeItem("gys.sports");
    localStorage.removeItem("gys-talk");
    // And which games were just them, with what they said and answered there (src/new/just-me.ts, sports/alone.ts): never the next person's on this phone.
    for (const k of Object.keys(localStorage)) if (/^gys-(just-me|alone):/.test(k)) localStorage.removeItem(k);
    indexedDB.deleteDatabase("gys-kept");
  } catch {
    // storage off: nothing kept
  }
  // And the app itself (public/sw.js): whoever's next on this phone starts from the front page, signal or none. Said to the worker too, which may be keeping a new one this minute.
  navigator.serviceWorker?.controller?.postMessage({ type: "forget" });
  if ("caches" in window) void caches.keys().then((all) => all.filter((k) => k.startsWith(APP_CACHE)).forEach((k) => void caches.delete(k)), () => {});
}

/** Once your account's deleted (settings/delete-account.tsx): everything this phone kept goes, whoever it was for, and its notifications. The page is still up, to say it's done; its server has signed it out. */
export async function forgetAll() {
  forgetKept();
  await phoneOff();
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    // storage off: nothing kept
  }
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
