"use client";

import { ChevronLeft } from "lucide-react";
import { useEffect, useState } from "react";
import type { Wait } from "../later";
import { Layer } from "./live-layer";
import { Btn } from "./parts";

/** How long a part is on its way before that's said. */
const SLOW_MS = 10_000;
/** A Try again that fails at once (no signal) is still seen to have been tried. */
const TRIED_MS = 600;

/**
 * What's in a part's frame till it's here (later.tsx): its block, a line once that's been a while, and Try again once it's known it isn't
 * coming. It tries again by itself when the phone finds its signal. `what`: only where the frame has no title to say what it is.
 */
export function LaterWait({ wait, what = "it", block }: { wait: Wait; what?: string; block: string }) {
  const { failed, again } = wait;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (failed) return;
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, [failed]);
  useEffect(() => {
    if (!failed) return;
    const back = () => void again();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [failed, again]);
  return (
    <div data-later-failed={failed || undefined} className="flex flex-col gap-3">
      {!failed && <div aria-busy className={`animate-pulse ${block}`} />}
      <p role="status" className={`type-body text-muted-foreground ${failed || slow ? "" : "sr-only"}`}>
        {failed ? `Couldn’t load ${what}. Check your connection.` : slow ? "Still loading. Your connection is slow." : "Loading"}
      </p>
      {failed && (
        <Btn wide lock={false} quiet action={() => Promise.all([again(), new Promise((ok) => setTimeout(ok, TRIED_MS))])}>
          Try again
        </Btn>
      )}
    </div>
  );
}

/** A watch along's or a live view's frame till it's here (later.tsx): dark, as its own first read leaves it, with the way back there from the first. */
export function LaterLayer({ label, what, onClose, wait }: { label?: string; what: string; onClose: () => void; wait: Wait }) {
  return (
    <Layer label={label}>
      <button type="button" data-later-back onClick={onClose} className="mt-[env(safe-area-inset-top,0px)] flex h-14 items-center gap-0.5 self-start pl-2.5 pr-4 text-row font-semibold">
        <ChevronLeft className="size-5" aria-hidden />
        Back
      </button>
      <div className="px-4">
        <LaterWait wait={wait} what={what} block="h-40 rounded-[12px] bg-card" />
      </div>
    </Layer>
  );
}
