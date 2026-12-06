"use client";

import { useId, useState, type ReactNode } from "react";
import { FOCUS } from "./parts";

// What Describe's words left open, folded (option B of the left-open comparison; the user, 2026-12-05: "I want to see both options
// and I'll pick which is best"). Since D4b's rounds, a question's control can be tall (the team about 450 px, the draft about 400).
// Folded, each question is its ask and its answer (the usual we picked, said in the control's own sentence), with Change to open the
// control in place and Done to fold it again. Option A, today's, shows every control open. Which one stays is the user's pick; the
// other goes (until then this one shows where `localStorage.gys_leftopen` is "folded", so both render from one build:
// scripts/dev-test/check-describe-choice.js --variant=folded sets it).

/** Option B, while the user compares (read once, on the client: the answer only renders there). */
export function useLeftOpenFolded() {
  const [folded] = useState(() => {
    try {
      return window.localStorage.getItem("gys_leftopen") === "folded";
    } catch {
      return false;
    }
  });
  return folded;
}

/** One question, folded to its answer until Change opens its control. */
export function FoldedQuestion({ ask, answer, data, children }: { ask: string; answer: ReactNode; data: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 flex-1 pt-2.5 text-[16px] font-semibold leading-snug">{ask}</p>
        <button
          type="button"
          data-describe-change={data}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((x) => !x)}
          className={`nd-press h-11 flex-none rounded-[3px] bg-card px-3.5 text-[14px] font-semibold outline-1 -outline-offset-1 outline-input ${FOCUS}`}
        >
          {open ? "Done" : "Change"}
        </button>
      </div>
      <div id={id}>{open ? <div className="mt-2.5">{children}</div> : <div data-describe-answer className="mt-1 text-[15px] leading-snug">{answer}</div>}</div>
    </>
  );
}
