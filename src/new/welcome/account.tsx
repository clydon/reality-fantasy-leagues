"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { signIn } from "@/lib/auth-client";
import { Btn } from "../ui/parts";

// The parts of making an account and signing in (the form itself: you.tsx, sign-in.tsx): Continue with Google when its OAuth app is set up (no
// keys, no button: way-in.ts googleOn), a field, and Better Auth's words in ours. Apple needs a paid developer
// account, so it isn't offered.

const GOOGLE = (
  <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 7.2-10.4 7.2-17.6z" />
    <path fill="#FBBC05" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-8-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z" />
  </svg>
);

/** Continue with Google: off to Google and back to `callbackURL` signed in (`newUser` for an account it just made). */
export function GoogleButton({ callbackURL, newUserCallbackURL, errorCallbackURL }: { callbackURL: string; newUserCallbackURL?: string; errorCallbackURL: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Btn
      wide
      className="!h-auto !min-h-16 !bg-[color-mix(in_oklab,var(--color-foreground)_12%,var(--color-card))]"
      data-google
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const r = await signIn.social({ provider: "google", callbackURL, newUserCallbackURL: newUserCallbackURL ?? callbackURL, errorCallbackURL }).catch(() => null);
        if (!r || r.error) setBusy(false);
      }}
    >
      {GOOGLE}
      {busy ? "Opening Google…" : "Continue with Google"}
    </Btn>
  );
}

/** What's kept about whoever's about to make an account or sign in, small and under the buttons. A new tab, so what they've typed is still here when they're done reading. */
export const PrivacyLink = () => (
  <p className="text-center">
    <a href="/privacy" target="_blank" data-privacy-link className="inline-flex min-h-11 items-center px-3 type-small text-muted-foreground underline underline-offset-[3px]">
      Privacy
    </a>
  </p>
);

/** "or use email" between the provider and the form. */
export function OrLine({ children = "or use email" }: { children?: ReactNode }) {
  return (
    <div className="my-1 flex items-center gap-2.5 text-detail text-muted-foreground" aria-hidden>
      <i className="h-px flex-1 bg-border" />
      {children}
      <i className="h-px flex-1 bg-border" />
    </div>
  );
}

/** A form field: its label (and something on its right), the input at 16px so a phone doesn't zoom. `end`: a button inside it, at its right. `says`: what's wrong with it, under it. */
export function Field({ label, aside, hint, id, end, says, ...input }: ComponentProps<"input"> & { label: string; aside?: ReactNode; hint?: ReactNode; end?: ReactNode; says?: ReactNode; id: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-body-small font-semibold">
          {label}
          {hint && <span className="ml-1.5 font-normal text-muted-foreground">{hint}</span>}
        </label>
        {aside}
      </div>
      <div className="relative">
        <input
          id={id}
          aria-invalid={says ? true : undefined}
          aria-describedby={says ? `${id}-says` : undefined}
          {...input}
          className={`h-[52px] w-full rounded-[3px] bg-background pl-3.5 ${end ? "pr-[74px]" : "pr-3.5"} text-body outline-1 -outline-offset-1 outline-input placeholder:text-muted-foreground/70 focus:outline-2 focus:outline-chyron-line aria-[invalid=true]:outline-live`}
        />
        {end && <div className="absolute inset-y-0 right-0">{end}</div>}
      </div>
      {says && (
        <p id={`${id}-says`} role="alert" data-field-says={id} className="type-body font-semibold text-live">
          {says}
        </p>
      )}
    </div>
  );
}

/** Better Auth's words for what went wrong, in ours. */
export function authError(e: { code?: string; message?: string } | null | undefined, fallback: string): string {
  switch (e?.code) {
    case "USERNAME_IS_ALREADY_TAKEN":
      return "Somebody has that. Try another.";
    case "USERNAME_TOO_SHORT":
    case "USERNAME_TOO_LONG":
    case "INVALID_USERNAME":
      return "A username is 3 to 30 letters, numbers, underscores or dots.";
    case "PASSWORD_TOO_SHORT":
      return "Make the password at least 8 characters.";
    case "INVALID_EMAIL":
      return "That email doesn't look right.";
    case "INVALID_USERNAME_OR_PASSWORD":
    case "INVALID_EMAIL_OR_PASSWORD":
      return "That username or password isn't right.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "There's an account with that email already. Sign in, or ask for a new password.";
    default:
      return e?.message || fallback;
  }
}

