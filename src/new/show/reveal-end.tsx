"use client";

import type { ReactNode } from "react";
import { Send } from "lucide-react";
import { Btn } from "../ui/parts";

type Way = { label: ReactNode; go: () => void; busy?: boolean; data?: Record<`data-${string}`, string | number> };

/**
 * A reveal's end (docs/design-round/reveal-and-bets-spec.md §5). One yellow, what most people do next: back to the show (the user, January 1: an
 * episode told is the end of an evening more often than the start of the next one). A move that's due comes before it, and Back is plain words then,
 * last. The next episode to watch, and another one's results (`reveal`), are outlines under whichever it is, and so is a second move (`also`).
 * `going`: partway through several they asked for, where the next of them is the way on, and Back is plain words.
 */
export function RevealEnd({ move, also, watch, reveal, going = false, gif, onShare, back }: { move?: Way | null; also?: Way | null; watch?: Way | null; reveal?: Way | null; going?: boolean; /** Your GIF's own button (react.tsx). */ gif?: ReactNode; onShare?: (() => void) | null; back?: Way | null }) {
  const [due, second] = move ? [move, also] : [also, null];
  const quiet = !!due || going;
  return (
    <>
      {due && (
        <Btn tone="must" wide onClick={due.go} {...due.data}>
          {due.label}
        </Btn>
      )}
      {back && !quiet && (
        <Btn tone="must" wide data-reveal-back onClick={back.go} {...back.data}>
          {back.label}
        </Btn>
      )}
      {second && (
        <Btn wide onClick={second.go} {...second.data}>
          {second.label}
        </Btn>
      )}
      {watch && (
        <Btn wide onClick={watch.go} {...watch.data}>
          {watch.label}
        </Btn>
      )}
      {reveal && (
        <Btn wide aria-busy={reveal.busy || undefined} onClick={reveal.go} {...reveal.data}>
          {reveal.label}
        </Btn>
      )}
      {(gif || onShare) && (
        <div className={`grid gap-2.5 ${gif && onShare ? "grid-cols-2" : ""}`}>
          {gif}
          {onShare && (
            <Btn wide className="px-2" data-reveal-share onClick={onShare}>
              <Send className="size-[18px] flex-none" aria-hidden />
              Share
            </Btn>
          )}
        </div>
      )}
      {back && quiet && (
        <button type="button" data-reveal-back onClick={back.go} {...back.data} className="nd-press h-11 text-row font-semibold text-muted-foreground">
          {back.label}
        </button>
      )}
    </>
  );
}
