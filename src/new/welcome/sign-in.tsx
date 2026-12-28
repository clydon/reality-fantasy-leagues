"use client";

import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { api } from "@/lib/api";
import { isEmailTyped, logOutTo, signInWithIdentifier } from "@/lib/auth-client";
import type { WayIn } from "@/lib/server/way-in";
import { NavLink, useNav } from "../nav";
import { paths, safeNext, START_STEPS } from "../routes";
import { Wordmark } from "../ui/bars";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { authError, Field, GoogleButton, OrLine, PrivacyLink } from "./account";
import { NobodyHere } from "../party/left-word";
import { AskForLink } from "./password";
import { PasswordField } from "./password-field";

// Signing in (/signin, docs/PLAN-new-design.md step 9 part 2; the mock's landing.js signinRoute): Continue with Google
// when it's set up, else a username or email and a password (Better Auth; auth-client.ts picks the endpoint), Forgot
// password (Better Auth's reset email when the server can send one, resetBy()), and Start free. Then on to `next`, or Home.

/** Where somebody Google's new to goes: on with the invite they came by, where they'll say what friends call them; else first run. */
const forNew = (to: string | null) => (to && /^\/join\//.test(to) ? `${to}${to.includes("?") ? "&" : "?"}welcome=1` : paths.start(1));

export function SignInScreen({ way, next, error, forgot: asking = false }: { way: WayIn; next: string | null; error: string | null; forgot?: boolean }) {
  const nav = useNav();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(error ? "Couldn't sign in with Google. Try again, or use your username." : null);
  const [busy, setBusy] = useState(false);
  /** Refused with what's in the boxes now: trying the same again gets nobody in, so a new password's the thing to press till one of them changes. */
  const [refused, setRefused] = useState(false);
  const [forgot, setForgot] = useState(asking && !way.me);
  const to = safeNext(next);
  const invalid = problem ? { "aria-invalid": true, "aria-describedby": "signin-error" } : {};

  async function arrive() {
    // Whether it's been let in yet (early access).
    const me = await api.me().catch(() => null);
    const dest = to ?? (me && !me.user.approved ? paths.start(START_STEPS) : paths.home);
    // A full load: everything reads who's signed in from the start.
    window.location.assign(dest);
  }

  return (
    <div className="flex min-h-dvh flex-col px-4 pb-10" data-signin>
      {!way.me && <NobodyHere />}
      <header className="-mx-1.5 flex h-14 items-center justify-between pt-[env(safe-area-inset-top,0px)]">
        <button type="button" aria-label="Back" onClick={() => nav.back(paths.welcome)} className="grid size-11 place-items-center rounded-[3px]">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <NavLink href={paths.welcome} aria-label="Game Your Show" className="pr-1.5">
          <Wordmark />
        </NavLink>
      </header>
      <h1 className="type-caption mt-3 text-[46px] leading-[.9]">
        Welcome
        <br />
        back
      </h1>
      <p className="mt-2.5 text-row leading-[1.45] text-muted-foreground">Your couch is waiting.</p>
      {way.me ? (
        <div className="mt-6 flex flex-col gap-2.5" data-signed-in>
          <p className="type-body ">
            You&rsquo;re signed in as <b>{way.me.name}</b>.
          </p>
          <Btn tone="ink" wide onClick={() => arrive()}>
            Open the app
          </Btn>
          <Btn wide onClick={() => logOutTo(paths.signin(next ?? undefined))}>
            Sign in as someone else
          </Btn>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-2.5">
          {way.google && (
            <>
              <GoogleButton callbackURL={to ?? "/"} newUserCallbackURL={forNew(to)} errorCallbackURL={`${paths.signin(next ?? undefined)}${next ? "&" : "?"}error=google`} />
              <OrLine>or with your username</OrLine>
            </>
          )}
          <form
            className="flex flex-col gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              setBusy(true);
              setProblem(null);
              try {
                const r = await signInWithIdentifier(identifier.trim(), password);
                if (r.error) {
                  const no = /^INVALID_|USERNAME_TOO/.test((r.error as { code?: string }).code ?? "");
                  // Never which of the two it was.
                  setProblem(no ? `That ${isEmailTyped(identifier) ? "email" : "username"} or password isn’t right.` : r.error.status === 429 ? "That’s a few in a row. Try again in a minute." : authError(r.error, "Couldn't sign in. Try again."));
                  setRefused(no);
                  setBusy(false);
                  return;
                }
                await arrive();
              } catch {
                setProblem("Couldn't reach the server. Try again.");
                setBusy(false);
              }
            }}
          >
            <Field
              id="signin-identifier"
              label="Username or email"
              value={identifier}
              onChange={(e) => (setIdentifier(e.target.value), setRefused(false), setProblem(null))}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              {...invalid}
            />
            <PasswordField
              id="signin-password"
              label="Password"
              busy={busy}
              value={password}
              onChange={(e) => (setPassword(e.target.value), setRefused(false), setProblem(null))}
              autoComplete="current-password"
              required
              {...invalid}
              aside={
                <button type="button" data-forgot onClick={() => setForgot(true)} className="text-detail font-semibold text-muted-foreground underline-offset-2 hover:underline">
                  Forgot password?
                </button>
              }
            />
            {problem && (
              <div data-refused={refused || undefined}>
                <p id="signin-error" role="alert" className="type-body font-semibold text-live">
                  {problem}
                </p>
                {refused && <p className="mt-1 type-body text-muted-foreground">Tap Show to check what you typed.</p>}
              </div>
            )}
            {refused && (
              <Btn tone="must" wide data-new-one className="h-14 text-body" onClick={() => setForgot(true)}>
                Get a new password
              </Btn>
            )}
            <Btn type="submit" tone={refused || (way.google && !(identifier && password)) ? "optional" : "must"} wide className="type-caption mt-1 h-14 text-[20px]" disabled={busy}>
              {busy ? "Signing in…" : refused ? "Try again" : "Sign in"}
            </Btn>
          </form>
          <p className="mt-1 text-center text-detail leading-normal text-muted-foreground">
            New here?{" "}
            <NavLink href={paths.start(1)} className="font-bold text-foreground underline underline-offset-[3px]">
              Start free
            </NavLink>
          </p>
          <PrivacyLink />
        </div>
      )}
      <ForgotSheet open={forgot} onOpenChange={setForgot} reset={way.reset} typed={isEmailTyped(identifier) ? identifier.trim() : null} />
    </div>
  );
}

/** Forgot password: an emailed link, when this server can send one (password.tsx AskForLink); otherwise, plainly, who can help. */
function ForgotSheet({ open, onOpenChange, reset, typed }: { typed: string | null; open: boolean; onOpenChange: (o: boolean) => void; reset: WayIn["reset"] }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Forgot your password?" subtitle={reset === "off" ? "By email, once it’s set up" : "We’ll email you a link to set a new one"}>
      <div className="flex flex-col gap-3" data-forgot-sheet={reset}>
        <AskForLink key={typed ?? ""} reset={reset} typed={typed} />
        <p className="text-detail leading-snug text-muted-foreground">Made your account with only a username? There’s no email to send to: ask the site admin for a temporary password.</p>
      </div>
    </Sheet>
  );
}
