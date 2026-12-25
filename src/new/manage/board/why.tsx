"use client";

// The small question mark (docs/design-round/game-board-shape.md): one for whatever's open, beside its name, and none on anything shut. A tap says what the choice it's on does, right there; tapped
// again it's gone. The words are lib/game/game-why.ts's: words only, never a control in them.
import type { ReactNode } from "react";

/** 18 px to see, 44 to touch. */
export const Ask = ({ about, on, onClick }: { about: string; on: boolean; onClick: () => void }) => (
  <button type="button" data-why aria-expanded={on} aria-label={`What does ${about} mean?`} onClick={(e) => (e.stopPropagation(), onClick())} className="nd-press -my-3 -ml-1 inline-grid size-11 flex-none place-items-center align-middle">
    <span className={`grid size-[18px] place-items-center rounded-full text-badge font-bold leading-none ${on ? "bg-foreground text-background" : "bg-foreground/[.14] text-muted-foreground"}`}>?</span>
  </button>
);
export const Said = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <p data-said aria-live="polite" className={`board-in text-pretty text-body-small font-medium leading-snug text-foreground/80 ${className}`}>{children}</p>
);
