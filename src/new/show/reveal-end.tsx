"use client";

import type { ReactNode } from "react";
import { Send } from "lucide-react";
import { Btn } from "../ui/parts";

type Way = { label: ReactNode; go: () => void; busy?: boolean; data?: Record<`data-${string}`, string | number> };

/**
 * A reveal's end (docs/design-round/reveal-and-bets-spec.md §5). One yellow, the next thing to do: a move that's due, and with none due, the
 * next episode to watch. Never the results, and never going back: "Back to Survivor" is plain words, last, and a button only where there's
 * nothing else to go on to. Another episode's results (`reveal`: a sport's week, the rest of a run) are an outline under whichever it is; so is
 * a second move (`also`).
 */
export function RevealEnd({ move, also, watch, reveal, gif, onShare, back }: { move?: Way | null; also?: Way | null; watch?: Way | null; reveal?: Way | null; /** Your GIF's own button (react.tsx). */ gif?: ReactNode; onShare?: (() => void) | null; back?: Way | null }) {
  const on = !!(move || watch || reveal);
  return (
    <>
      {move && (
        <Btn tone="must" wide onClick={move.go} {...move.data}>
          {move.label}
        </Btn>
      )}
      {also && (
        <Btn wide onClick={also.go} {...also.data}>
          {also.label}
        </Btn>
      )}
      {watch && (
        <Btn tone={move ? "optional" : "must"} wide onClick={watch.go} {...watch.data}>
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
      {back &&
        (on ? (
          <button type="button" data-reveal-back onClick={back.go} {...back.data} className="nd-press h-11 text-row font-semibold text-muted-foreground">
            {back.label}
          </button>
        ) : (
          <Btn wide data-reveal-back onClick={back.go} {...back.data}>
            {back.label}
          </Btn>
        ))}
    </>
  );
}
