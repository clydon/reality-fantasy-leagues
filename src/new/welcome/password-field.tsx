"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Field } from "./account";

/**
 * A password, and the word that shows or hides it. `making` one, it shows as it's typed: nobody can check what they can't see, and a slip here locks them out later (it did somebody, 2026-12-27).
 * Signing in with one, it's hidden till they ask. A phone that's put down and picked up again never shows one that was typed before. `busy`: it's on its way, and hidden again
 * while it is, since that's what a phone's password keeper looks for when it offers to keep one.
 */
export function PasswordField({ making = false, busy = false, value, onSeen, ...field }: Omit<ComponentProps<"input">, "type" | "value"> & { id: string; label: string; hint?: ReactNode; aside?: ReactNode; says?: ReactNode; making?: boolean; busy?: boolean; value: string; /** They hid it, or showed it. */ onSeen?: (shown: boolean) => void }) {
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
            onSeen?.(!shown);
          }}
          className="h-full rounded-[3px] px-3.5 text-body-small font-bold underline underline-offset-[3px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
        >
          {shown ? "Hide" : "Show"}
        </button>
      }
    />
  );
}

/**
 * A new password: seen as it's typed, so once is enough. Hidden, nobody can check it, so it's typed again in a second box, and one that isn't the same is said as soon as it can't be. (Hidden because the
 * phone was put down, they'd seen it already: nothing more is asked unless they go on typing it unseen.) `stop` is asked before it's used: true where there's something to put right first.
 */
export function useNewPassword(id: string) {
  const [value, setValue] = useState("");
  const [again, setAgain] = useState("");
  const [unseen, setUnseen] = useState(false);
  const [short, setShort] = useState(false);
  const [pressed, setPressed] = useState(false);
  const differs = unseen && !!again && (pressed ? again !== value : !value.startsWith(again));
  const stop = (): boolean => {
    setPressed(true);
    const at = value.length < 8 ? id : unseen && again !== value ? `${id}-again` : null;
    setShort(at === id);
    if (at) document.getElementById(at)?.focus();
    return !!at;
  };
  return {
    id,
    value,
    again,
    unseen,
    stop,
    set: (v: string, seen: boolean) => {
      setValue(v);
      setShort(false);
      setPressed(false);
      if (!seen) setUnseen(true);
    },
    setAgain: (v: string) => (setAgain(v), setPressed(false)),
    seen: (shown: boolean) => (setUnseen(!shown), setAgain(""), setPressed(false)),
    clear: () => (setValue(""), setAgain(""), setUnseen(false), setShort(false), setPressed(false)),
    says: short ? "8 letters or numbers at least." : null,
    differs: differs ? "Not the same as the one above." : pressed && unseen && !again ? "Type it again, or tap Show to check it." : null,
  };
}

export function NewPasswordField({ of, label, hint, busy, autoFocus, says }: { of: ReturnType<typeof useNewPassword>; label: string; hint?: ReactNode; busy: boolean; autoFocus?: boolean; /** What the server made of it. */ says?: ReactNode }) {
  return (
    <div>
      <PasswordField
        id={of.id}
        label={label}
        hint={hint}
        making
        busy={busy}
        value={of.value}
        onChange={(e) => of.set(e.target.value, e.target.type === "text")}
        onSeen={of.seen}
        autoComplete="new-password"
        placeholder={hint ? undefined : "8 characters or more"}
        enterKeyHint="go"
        autoFocus={autoFocus}
        says={of.says ?? says}
      />
      {of.unseen && (
        <div className="nd-unfold mt-3">
          <Field id={`${of.id}-again`} label="Type it again" type="password" autoComplete="new-password" value={of.again} onChange={(e) => of.setAgain(e.target.value)} says={of.differs} />
        </div>
      )}
    </div>
  );
}
