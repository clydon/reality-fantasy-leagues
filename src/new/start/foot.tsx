"use client";

import type { ReactNode } from "react";
import { BusyBits, useHeld } from "../ui/busy";

/** Start it, pinned to the foot: when it starts, and who hears of it, on the button itself. What stops it is said in their place. */
export function StartIt({ does = "Start it", when, hears, off = null, busy, onStart }: { /** What the button says it does. */ does?: string; when: ReactNode; hears?: ReactNode; off?: string | null; busy: boolean; onStart: () => void }) {
  const held = useHeld(busy);
  const no = !!off && !busy;
  return (
    <button type="button" data-start-it data-toast-floor data-busy={busy || undefined} aria-busy={busy || undefined} disabled={no} onClick={() => !busy && onStart()} className={`nd-press relative isolate flex min-h-[58px] w-full items-center gap-3 px-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${no ? "text-muted-foreground" : "text-chyron-foreground"} ${busy ? "nd-held" : ""}`}>
      <span aria-hidden className={`absolute inset-0 -z-10 overflow-hidden [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)] ${no ? "bg-secondary" : "bg-chyron"}`}>
        <BusyBits {...held} />
      </span>
      <b className="type-caption block flex-none whitespace-nowrap leading-none" style={{ fontSize: 25 }}>{busy ? "Starting…" : does}</b>
      <span className="ml-auto mr-4 min-w-0 text-right text-body-small font-bold leading-tight">
        {off ?? when}
        {!off && hears && <small className="mt-0.5 block text-detail font-semibold">{hears}</small>}
      </span>
    </button>
  );
}
