"use client";

import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { api } from "@/lib/api";
import { logOutTo, signInWithIdentifier } from "@/lib/auth-client";
import type { WayIn } from "@/lib/server/way-in";
import { NavLink, useNav } from "../nav";
import { paths, safeNext, START_STEPS } from "../routes";
import { Wordmark } from "../ui/bars";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { authError, Field, GoogleButton, OrLine } from "./account";
import { AskForLink } from "./password";

// Signing in (/signin, docs/PLAN-new-design.md step 9 part 2; the mock's landing.js signinRoute): Continue with Google
// when it's set up, else a username or email and a password (Better Auth; auth-client.ts picks the endpoint), Forgot
// password (Better Auth's reset email when the server can send one, resetBy()), and Start free. Then on to `next`, or to
// the design the account opens on (GET /api/me says which, and sets this device's cookie for it).

export function SignInScreen({ way, next, error, forgot: asking = false }: { way: WayIn; next: string | null; error: string | null; forgot?: boolean }) {
  const nav = useNav();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(error ? "Couldn't sign in with Google. Try again, or use your username." : null);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(asking && !way.me);
  const to = safeNext(next);
  const invalid = problem ? { "aria-invalid": true, "aria-describedby": "signin-error" } : {};

  async function arrive() {
    // Which design this account opens on, and whether it's been let in yet (early access).
    const me = await api.me().catch(() => null);
    const dest = to ?? (me && !me.user.approved ? paths.start(START_STEPS) : me?.user.ui === "new" ? paths.home : "/");
    // A full load: each design reads who's signed in for itself.
    window.location.assign(dest);
  }

  return (
    <div className="flex min-h-dvh flex-col px-4 pb-10" data-signin>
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
              <GoogleButton callbackURL={to ?? "/"} newUserCallbackURL={paths.start(1)} errorCallbackURL={`${paths.signin(next ?? undefined)}${next ? "&" : "?"}error=google`} />
              <OrLine>or</OrLine>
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
                  setProblem(authError(r.error, "Couldn't sign in. Try again."));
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
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              {...invalid}
            />
            <Field
              id="signin-password"
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
              <p id="signin-error" role="alert" className="text-body-small font-semibold text-live">
                {problem}
              </p>
            )}
            <Btn type="submit" tone="must" wide className="type-caption mt-1 h-14 text-[20px]" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </Btn>
          </form>
          <p className="mt-1 text-center text-detail leading-normal text-muted-foreground">
            New here?{" "}
            <NavLink href={paths.start(1)} className="font-bold text-foreground underline underline-offset-[3px]">
              Start free
            </NavLink>
          </p>
        </div>
      )}
      <ForgotSheet open={forgot} onOpenChange={setForgot} reset={way.reset} />
    </div>
  );
}

/** Forgot password: an emailed link, when this server can send one (password.tsx AskForLink); otherwise, plainly, who can help. */
function ForgotSheet({ open, onOpenChange, reset }: { open: boolean; onOpenChange: (o: boolean) => void; reset: WayIn["reset"] }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Forgot your password?" subtitle={reset === "off" ? "By email, once it’s set up" : "We’ll email you a link to set a new one"}>
      <div className="flex flex-col gap-3" data-forgot-sheet={reset}>
        <AskForLink reset={reset} />
        <p className="text-detail leading-snug text-muted-foreground">Made your account with only a username? There’s no email to send to: ask the site admin for a temporary password.</p>
      </div>
    </Sheet>
  );
}
