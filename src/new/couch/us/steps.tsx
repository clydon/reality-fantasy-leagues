"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const ARROW = "nd-press grid size-11 flex-none place-items-center rounded-[3px] disabled:opacity-25 focus-visible:outline-2 focus-visible:outline-foreground";
/** One before, one after, round the one you're on (a week, a night, an episode). `prev`, `next`: what each goes to, for somebody who hears it; none: the
 *  end. */
export function Steps({ label, prev, next, onStep }: { label: ReactNode; prev: string | null; next: string | null; onStep: (to: string) => void }) {
  return (
    <div className="flex items-center justify-between" data-steps>
      <button type="button" aria-label="The one before" data-step="before" disabled={!prev} onClick={() => prev && onStep(prev)} className={ARROW}>
        <ChevronLeft className="size-6" aria-hidden />
      </button>
      <h2 aria-live="polite" className="type-head min-w-0 truncate" data-step-at>
        {label}
      </h2>
      <button type="button" aria-label="The one after" data-step="after" disabled={!next} onClick={() => next && onStep(next)} className={ARROW}>
        <ChevronRight className="size-6" aria-hidden />
      </button>
    </div>
  );
}
