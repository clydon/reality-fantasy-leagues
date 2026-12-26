"use client";

import { useEffect, useRef, useState } from "react";
import { EyeOff, Eye } from "lucide-react";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";

// The spoiler shield's parts (docs/design-round/spoiler-shield-journey.md, direction B; the design-system proof of 2026-12-07): a
// league's scores held by default. The shield row says the state and the count, with Show all; a held score wears a still, hatched
// cover you press and hold (briefly) to show that one game; Show all asks first, naming the games. One by one or all: Choose (a
// checklist by day and kickoff window) was dropped (the user, 2026-12-07: "we don't need the choose button, just one by one or show
// all"). Not on any page yet: the proof's stories (shield.stories.tsx) compose them with the real game card.

/** How long a cover is held before its score shows: long enough that a scrolling thumb can't do it, short enough to feel instant. */
export const HOLD_MS = 500;

/** The shield row: one line, held height, in the page's own greys (a state, not a banner). */
export function ShieldRow({ held, showing, onShowAll, onHide }: { held: number; showing?: boolean; onShowAll: () => void; onHide?: () => void }) {
  const btn = "nd-press inline-flex h-10 flex-none items-center gap-1.5 rounded-[4px] px-3 text-body-small font-bold outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground";
  return (
    <div data-shield={showing ? "showing" : "held"} className="flex h-14 items-center gap-2.5 border-b border-border">
      <span aria-hidden className={`grid size-[26px] flex-none place-items-center rounded-[4px] text-muted-foreground outline-1 -outline-offset-1 outline-edge ${showing ? "bg-secondary text-foreground" : "held-hatch"}`}>
        {showing ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <b className="block truncate text-body-small font-bold">{showing ? "Scores showing" : "Scores hidden"}</b>
        <small className="block truncate text-detail text-muted-foreground">{showing ? "Live, as they happen" : held ? `${held} hidden` : "Each one hides as its game starts"}</small>
      </span>
      {showing ? (
        <button type="button" data-shield-hide onClick={onHide} className={btn}>
          <EyeOff className="size-4" aria-hidden /> Hide them
        </button>
      ) : (
        <button type="button" data-shield-all onClick={onShowAll} disabled={!held} className={`${btn} disabled:opacity-50`}>
          <Eye className="size-4" aria-hidden /> Show all
        </button>
      )}
    </div>
  );
}

/**
 * A held score's cover (positioned by its `className`: relative alone, absolute over a card's scores): press and hold it to show that game. A ring fills round it over HOLD_MS; let go early and nothing shows, and
 * a plain tap says "Hold to show" for a moment. A thumb that starts a scroll on it cancels quietly. Keyboard: hold Enter or Space.
 */
export function HeldCover({ name, onShow, className = "relative", say = null }: { name: string; onShow: () => void; className?: string; /** What it does, on it, where there's room for the words. */ say?: string | null }) {
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const fired = useRef(false);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(hintTimer.current);
    },
    []
  );
  const start = () => {
    if (held.current) return;
    held.current = true;
    fired.current = false;
    setHint(false);
    setHolding(true);
    timer.current = setTimeout(() => {
      fired.current = true;
      held.current = false;
      setHolding(false);
      onShow();
    }, HOLD_MS);
  };
  const stop = (tellHow: boolean) => {
    if (!held.current) return;
    held.current = false;
    clearTimeout(timer.current);
    setHolding(false);
    if (tellHow && !fired.current) {
      setHint(true);
      clearTimeout(hintTimer.current);
      hintTimer.current = setTimeout(() => setHint(false), 2000);
    }
  };
  return (
    <button
      type="button"
      data-held-cover
      data-holding={holding || undefined}
      aria-label={`${name}: score hidden. Press and hold to show.`}
      onPointerDown={(e) => {
        e.preventDefault();
        start();
      }}
      onPointerUp={() => stop(true)}
      onPointerLeave={() => stop(false)}
      onPointerCancel={() => stop(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === "Enter" || e.key === " ") stop(true);
      }}
      className={`held-hatch grid touch-manipulation select-none place-items-center rounded-[4px] text-muted-foreground outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground ${className}`}
    >
      {say ? (
        <span className="flex flex-col items-center gap-1.5 px-2 text-center text-body-small font-semibold text-foreground">
          <EyeOff className="size-5 flex-none" aria-hidden /> {say}
        </span>
      ) : (
        <EyeOff className="size-5" aria-hidden />
      )}
      <svg aria-hidden className="pointer-events-none absolute -inset-[5px] size-[calc(100%+10px)] overflow-visible" preserveAspectRatio="none">
        <rect
          x="1.5"
          y="1.5"
          style={{ width: "calc(100% - 3px)", height: "calc(100% - 3px)" }}
          rx="7"
          pathLength={100}
          fill="none"
          stroke="var(--foreground)"
          strokeWidth="3"
          strokeDasharray="100"
          strokeDashoffset={holding ? 0 : 100}
          className={holding ? "transition-[stroke-dashoffset] duration-500 ease-linear motion-reduce:transition-none" : ""}
        />
      </svg>
      {hint && (
        <span role="status" data-hold-hint className="absolute right-[calc(100%+8px)] top-1/2 z-10 -translate-y-1/2 whitespace-nowrap rounded-[4px] bg-foreground px-2.5 py-1.5 text-detail font-bold text-background shadow-plate">
          Hold to show
        </span>
      )}
    </button>
  );
}

/** Show all asks first, naming the games: a spoiler can't be taken back. */
export function ShowAllSheet({ open, onOpenChange, names, onShow }: { open: boolean; onOpenChange: (o: boolean) => void; names: string[]; onShow: () => void }) {
  const n = names.length;
  // (The plate for one just shown sits right where this one's answers are.)
  useEffect(() => {
    if (open) toast.dismiss();
  }, [open]);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={`Show all ${n} hidden ${n === 1 ? "score" : "scores"}?`} subtitle="Records and standings move with them.">
      <div data-show-all-ask className="flex flex-col gap-2.5 pb-1">
        <p className="text-detail leading-snug text-muted-foreground">{names.join(" · ")}</p>
        <Btn
          tone="ink"
          wide
          data-show-all-yes
          onClick={() => {
            onShow();
            onOpenChange(false);
          }}
        >
          Show them
        </Btn>
        <Btn wide data-show-all-no onClick={() => onOpenChange(false)}>
          Keep hiding
        </Btn>
      </div>
    </Sheet>
  );
}
