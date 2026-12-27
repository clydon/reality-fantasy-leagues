"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { USERNAME_LONGEST, USERNAME_SHORTEST, usernameFrom } from "@/lib/usernames";
import type { UsernameCheck } from "@/lib/server/free-username";
import { Field } from "./account";

// The one name somebody has: what their friends see, and what they sign in with. There were two, and the one we made out of what they'd typed was never seen, so it wasn't theirs
// when they came to sign in (2026-12-27). What's in the box is what they get. A space or a sign goes as it's typed, so nobody's told a rule; it's said only where there's
// nothing left to do about it: too short, somebody else's, letters that can't be in one.

/** Whether somebody has it, and one nobody has, a moment after they stop typing. `short` ones are only offered another. */
export function useUsername(name: string) {
  const [asked, setAsked] = useState(name);
  useEffect(() => {
    const t = setTimeout(() => setAsked(name), 350);
    return () => clearTimeout(t);
  }, [name]);
  const { data } = useQuery({
    queryKey: ["username", asked.toLowerCase()],
    queryFn: async () => {
      const r = await fetch(`/api/username?name=${encodeURIComponent(asked)}`);
      if (!r.ok) throw new Error();
      return (await r.json()) as UsernameCheck;
    },
    enabled: !!asked,
    staleTime: 60_000,
    // Not told is nothing said: making the account asks again anyway.
    retry: false,
  });
  return asked === name && name ? (data ?? null) : null;
}

export function UsernameField({ value, onValue, check, no, pressed, about = "You sign in with it, too." }: { /** Said under it while there's nothing to put right. */ about?: string; value: string; onValue: (v: string) => void; check: UsernameCheck | null; /** Why it was refused, beside what's in the box. */ no?: string | null; /** They've tried to go on. */ pressed: boolean }) {
  /** What was just typed that can't be in one. */
  const [lost, setLost] = useState<"letters" | "email" | "long" | null>(null);
  const [left, setLeft] = useState(!!value);
  const short = !!value && usernameFrom(value).length < USERNAME_SHORTEST;
  const take = (raw: string, composing: boolean) => {
    const name = usernameFrom(raw);
    const now = /[^@\s]@/.test(raw) ? "email" : /[\p{L}\p{Extended_Pictographic}]/u.test(usernameFrom(raw, Infinity, true)) ? "letters" : usernameFrom(raw, Infinity).length > USERNAME_LONGEST ? "long" : null;
    // (An email's typed on past its @.)
    setLost((was) => now ?? (was === "email" && name ? was : null));
    // A word still being put together by the phone's keyboard is left alone till it's done, or the keyboard types it twice.
    onValue(composing && !/[\s@]/.test(raw) ? raw.slice(0, 30) : name);
  };
  const taken = !!check && !check.free && !short;
  const wrong = !!no || taken || (short && (left || pressed));
  const other = (no || taken || (short && (left || pressed))) && check?.other;
  return (
    <div>
      <Field
        id="you-name"
        label="Username"
        value={value}
        onChange={(e) => take(e.target.value, (e.nativeEvent as InputEvent).isComposing)}
        onCompositionEnd={(e) => take(e.currentTarget.value, false)}
        onFocus={() => setLeft(false)}
        onBlur={() => {
          setLeft(true);
          if (value !== usernameFrom(value)) onValue(usernameFrom(value));
        }}
        autoComplete="username"
        autoCapitalize="words"
        autoCorrect="off"
        spellCheck={false}
        placeholder="What friends call you"
        aria-invalid={wrong || undefined}
        aria-describedby="you-name-hint"
      />
      <div id="you-name-hint" aria-live="polite" data-you-hint={no ? "refused" : taken ? "taken" : wrong ? "short" : (lost ?? "")} className="mt-1.5 flex min-h-[24px] flex-wrap items-center gap-x-2.5 type-body text-muted-foreground">
        {wrong ? <span className="font-semibold text-live">{no ?? (taken ? "Somebody has that." : `${USERNAME_SHORTEST} letters or more.`)}</span> : lost === "email" ? "A name here, not your email." : lost === "letters" ? "Letters A to Z, and numbers." : lost === "long" ? "That’s as long as it can be." : about}
        {other && (
          <button
            type="button"
            data-use-name={other}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              onValue(other);
              setLost(null);
            }}
            className="-my-3 inline-flex min-h-11 items-center font-bold text-foreground underline underline-offset-[3px]"
          >
            Use {other}
          </button>
        )}
      </div>
    </div>
  );
}
