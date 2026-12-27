"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Field } from "./account";

/**
 * A password, and the word that shows or hides it. `making` one, it shows as it's typed: nobody can check what they can't see, and a slip here locks them out later (it did somebody, 2026-12-27).
 * Signing in with one, it's hidden till they ask. A phone that's put down and picked up again never shows one that was typed before. `busy`: it's on its way, and hidden again
 * while it is, since that's what a phone's password keeper looks for when it offers to keep one.
 */
export function PasswordField({ making = false, busy = false, value, ...field }: Omit<ComponentProps<"input">, "type" | "value"> & { id: string; label: string; hint?: ReactNode; aside?: ReactNode; says?: ReactNode; making?: boolean; busy?: boolean; value: string }) {
  /** Null till the page has come alive: it's a password box first, so the phone knows it for one, and shown a moment after. */
  const [asked, setAsked] = useState<boolean | null>(null);
  const shown = asked ?? making;
  const box = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const typed = !!value;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- after the first drawing, on purpose (above)
    setAsked((a) => a ?? making);
  }, [making]);
  useEffect(() => {
    if (!typed) return;
    const away = () => document.visibilityState === "hidden" && setAsked(false);
    document.addEventListener("visibilitychange", away);
    window.addEventListener("pagehide", away);
    return () => {
      document.removeEventListener("visibilitychange", away);
      window.removeEventListener("pagehide", away);
    };
  }, [typed]);
  // Where they were in it: a box that changes its kind sends the caret to one end.
  useLayoutEffect(() => {
    if (caret.current !== null && document.activeElement === box.current) box.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [asked]);
  return (
    <Field
      {...field}
      ref={box}
      value={value}
      type={asked && !busy ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      end={
        <button
          type="button"
          data-see-password={shown ? "shown" : "hidden"}
          aria-label={shown ? "Hide the password" : "Show the password"}
          // The keyboard stays up, and the box keeps its place.
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => {
            caret.current = box.current?.selectionStart ?? null;
            setAsked(!shown);
          }}
          className="h-full rounded-[3px] px-3.5 text-body-small font-bold underline underline-offset-[3px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
        >
          {shown ? "Hide" : "Show"}
        </button>
      }
    />
  );
}
