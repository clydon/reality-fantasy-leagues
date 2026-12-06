"use client";

import { useId, useState, type ReactNode } from "react";
import { FOCUS } from "./parts";

// A question Describe's words left open, folded to its answer (the user's pick, 2026-12-06: "Lets do mix then", from the comparison
// of every control open, every one folded, or a mix). Since D4b's rounds a question's control can be tall (the team about 450 px,
// the draft about 400), so those two are folded: the ask and the usual we picked, said in the control's own sentence, with Change
// to open the control in place and Done to fold it again. A small question's control (a few chips, a stepper) stays open: folding
// it saves no room and costs a tap. Measured on the stock-market answer: its game's own screen starts 743 px in, not 1,687.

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
