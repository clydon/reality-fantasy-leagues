"use client";

import { useEffect, useState, type ReactNode } from "react";
import { emailSlip, isEmail } from "@/lib/email-slip";
import { LIT } from "../start/lit";
import { Btn } from "../ui/parts";
import { Field } from "./account";

// An email, asked about where it looks like a slip ("gmial.com"): one tap takes what they meant, another keeps what they typed. `stop` is asked before it's
// used: true where there's something for them to see first. It asks once and never refuses one that has an address's shape.

export function useEmail(start = "") {
  const [value, setValue] = useState(start);
  /** The one they've said is right, or have gone on past. */
  const [kept, setKept] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  /** The one they were stopped at. */
  const [stopped, setStopped] = useState<string | null>(null);
  const [says, setSays] = useState<ReactNode>(null);
  const email = value.trim();
  const slip = email && email !== kept ? emailSlip(email) : null;
  // Once they've stopped typing: "gmail.co" is on its way to being right.
  useEffect(() => {
    if (!slip || asking) return;
    const t = setTimeout(() => setAsking(true), 900);
    return () => clearTimeout(t);
  }, [slip, asking, email]);
  const set = (v: string) => {
    setValue(v);
    setAsking(false);
    setSays(null);
  };
  /** Whether to wait: an address with a slip in it is asked about, the once (going on a second time says they mean it); one that isn't an address is said. Nothing typed is nothing to ask. */
  const stop = (id: string): boolean => {
    if (!email) return false;
    if (slip && stopped !== email) {
      setAsking(true);
      setStopped(email);
    } else if (isEmail(email)) return false;
    else setSays("That email doesn’t look right.");
    document.getElementById(id)?.focus();
    return true;
  };
  return { email, set, says, setSays, stop, value, ask: asking ? slip : null, keep: () => setKept(email) };
}

export function EmailField({ of, id, label, hint, autoFocus }: { of: ReturnType<typeof useEmail>; id: string; label: string; hint?: ReactNode; autoFocus?: boolean }) {
  return (
    <div>
      <Field id={id} label={label} hint={hint} says={of.says} type="email" value={of.value} onChange={(e) => of.set(e.target.value)} autoComplete="email" placeholder="you@example.com" autoFocus={autoFocus} />
      {of.ask && (
        <div data-email-slip={of.ask} role="alert" className="mt-2.5 rounded-[4px] bg-secondary p-3">
          <p className="type-body [overflow-wrap:anywhere]">
            Did you mean <b className="font-bold">{of.ask}</b>?
          </p>
          <div className="mt-2.5 flex gap-2">
            <Btn className={`flex-1 !outline-0 ${LIT}`} data-slip-yes onClick={() => of.set(of.ask!)}>
              Yes
            </Btn>
            <Btn className="flex-1" data-slip-no onClick={of.keep}>
              No, mine’s right
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
}
