"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { requestPasswordReset } from "@/lib/auth-client";
import type { ResetLink } from "@/lib/server/new-password";
import type { WayIn } from "@/lib/server/way-in";
import { NavLink } from "../nav";
import { paths, START_STEPS } from "../routes";
import { thisEndpoint } from "../settings/api";
import { Wordmark } from "../ui/bars";
import { useAction } from "../ui/busy";
import { Btn, BtnLink } from "../ui/parts";
import { Field } from "./account";

// Setting a new password (docs/design-round/new-password.md): an emailed link opened on a phone. One thing typed, what's wrong said beside it, then
// Home, signed in. A link that's been used or is too old says so before anything's typed, and sends another in one tap where this phone's the one
// that asked. Asking for a link in the first place is the same few lines, on sign-in's sheet (sign-in.tsx).

const ASKED = "gys-reset-email";
const kept = (email?: string | null) => {
  try {
    if (email) localStorage.setItem(ASKED, email);
    else if (email === null) localStorage.removeItem(ASKED);
    return localStorage.getItem(ASKED);
  } catch {
    return null;
  }
};

export function NewPassword({ token, link, reset }: { token: string | null; link: ResetLink | null; reset: WayIn["reset"] }) {
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** The link went while this page was open. */
  const [gone, setGone] = useState(false);
  const { state, run } = useAction();
  const save = async () => {
    setProblem(null);
    if (password.length < 8) return setProblem("Make it 8 characters or more.");
    const res = await fetch("/api/password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, password, here: await thisEndpoint() }) });
    if (res.status === 410) return setGone(true);
    const out = (await res.json().catch(() => ({}))) as { error?: string; in?: boolean };
    if (!res.ok) return setProblem(res.status < 500 && out.error ? out.error : "Couldn’t save it. Try again.");
    kept(null);
    // A full load: the app reads who's signed in for itself, and the link's address isn't what Back goes to.
    if (!out.in) return window.location.replace(paths.signin());
    const me = await api.me().catch(() => null);
    window.location.replace(me && !me.user.approved ? paths.start(START_STEPS) : me && me.user.ui !== "new" ? "/" : paths.home);
    // Held till it's gone.
    await new Promise(() => {});
  };
  const good = link && !gone;
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4 pb-10" data-new-password={good ? "ready" : "gone"}>
      <header className="flex h-14 items-center pt-[env(safe-area-inset-top,0px)]">
        <NavLink href={paths.welcome} aria-label="Game Your Show" className="inline-flex min-h-11 items-center">
          <Wordmark />
        </NavLink>
      </header>
      {good ? (
        <>
          <h1 className="type-title mt-8">New password</h1>
          <p className="mt-3 type-body text-foreground/85">
            Hi, {link.name}. You sign in as <b className="break-all text-foreground">{link.signIn}</b>.
          </p>
          <form
            className="mt-7 flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void run(save, { quiet: true }).then((ok) => !ok && setProblem((p) => p ?? "Couldn’t reach us. Try again."));
            }}
          >
            {/* What a password manager keeps beside the password. */}
            <input type="text" name="username" autoComplete="username" value={link.signIn} readOnly tabIndex={-1} aria-hidden className="sr-only" />
            <div>
              <Field
                id="new-password"
                label="New password"
                hint="8 characters or more"
                type={shown ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setProblem(null);
                }}
                autoComplete="new-password"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="go"
                autoFocus
                aria-invalid={!!problem || undefined}
                aria-describedby={problem ? "new-password-problem" : undefined}
                aside={
                  <button type="button" onClick={() => setShown((s) => !s)} aria-pressed={shown} className="-my-3 flex min-h-11 items-center text-body-small font-semibold text-muted-foreground">
                    {shown ? "Hide it" : "Show it"}
                  </button>
                }
              />
              {problem && (
                <p id="new-password-problem" role="alert" data-problem className="mt-2 text-body-small font-semibold text-live">
                  {problem}
                </p>
              )}
              <p className="mt-2 text-body-small text-muted-foreground">Your other phones will need the new one too.</p>
            </div>
            <Btn type="submit" tone="must" wide className="h-14 text-body" data-save disabled={!password || state !== "idle"} aria-busy={state === "busy" || undefined}>
              {state === "idle" ? "Save it and go in" : "Saving"}
            </Btn>
          </form>
        </>
      ) : (
        <>
          <h1 className="type-title mt-8 text-balance">That link’s finished</h1>
          <p className="mb-7 mt-3 type-body text-foreground/85">Each one works once, and only for an hour.{reset !== "off" && " Want another?"}</p>
          <AskForLink reset={reset} again />
          <BtnLink wide href={paths.signin()} className="mt-2.5">
            Sign in instead
          </BtnLink>
        </>
      )}
    </div>
  );
}

/** A link to set a new password, sent to an email. `again`: another one, in one tap where this phone asked for the last. */
export function AskForLink({ reset, again = false }: { reset: WayIn["reset"]; again?: boolean }) {
  const [email, setEmail] = useState("");
  const [known, setKnown] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { state, run } = useAction();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the phone's own: the address it asked for last
    if (again) setKnown(kept());
  }, [again]);
  if (reset === "off")
    return (
      <p className="type-body" data-reset-off>
        Password resets go by email, and this server can’t send email yet. Ask the site admin for a temporary password.
      </p>
    );
  if (sent)
    return (
      <p className="type-body" role="status" data-reset-sent>
        If an account uses <b className="break-all">{sent}</b>, a link to set a new password is on its way. It can take a minute or two.
        {reset === "console" && <span className="mt-2 block text-detail text-muted-foreground">Local dev, with no email set up: the link is in the server’s console.</span>}
      </p>
    );
  const to = known ?? email.trim();
  const send = async () => {
    setProblem(null);
    // The same answer whether or not the email has an account (Better Auth says nothing either way).
    const r = await requestPasswordReset({ email: to, redirectTo: "/reset-password" });
    if (r.error) return setProblem(r.error.status === 429 ? "That’s a few in a row. Try again in a minute." : r.error.status === 400 ? "That email doesn’t look right." : "Couldn’t send it. Try again.");
    kept(to);
    setSent(to);
  };
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (to) void run(send, { quiet: true }).then((ok) => !ok && setProblem((p) => p ?? "Couldn’t reach us. Try again."));
      }}
    >
      {!known && <Field id="reset-email" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required aria-invalid={!!problem || undefined} />}
      {problem && (
        <p role="alert" className="text-body-small font-semibold text-live">
          {problem}
        </p>
      )}
      <Btn type="submit" tone="must" wide data-send-link className="h-auto min-h-14 break-all py-2 text-body" disabled={!to || state !== "idle"} aria-busy={state === "busy" || undefined}>
        {state !== "idle" ? "Sending" : known ? `Send another to ${known}` : again ? "Send another" : "Send the link"}
      </Btn>
      {known && (
        <button type="button" onClick={() => setKnown(null)} className="min-h-11 text-body-small font-semibold text-muted-foreground">
          Use a different email
        </button>
      )}
    </form>
  );
}
