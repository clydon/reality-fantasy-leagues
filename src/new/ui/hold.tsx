"use client";

import { useEffect, useId, useRef, useState } from "react";

// Hold to see (docs/PLAN-watch-along-split.md W4 and W5; the user, 2026-12-04: "I like the hold to reveal"): a result shows only
// after a press held for HOLD_MS, a ring filling as you hold; let go early and nothing's shown, since an early tap would spoil it
// and an Undo can't unsee. A finger, a mouse, or Space or Enter held down; one hold does one thing (a second press while it's
// answering is ignored; one that didn't take, `onDone` answering false, can be held again). A hold ends with the finger, a lost
// pointer, or the window losing focus. The ring is feedback your finger drives, so reduced motion keeps it (linear, nothing after).

export const HOLD_MS = 800;

export function HoldToSee({ label, onDone, size = 80, disabled }: { label: string; onDone: () => void | Promise<boolean | void>; size?: number; disabled?: boolean }) {
  const how = useId();
  const [holding, setHolding] = useState(false);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const start = () => {
    if (disabled || done || timer.current) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      setDone(true);
      void Promise.resolve(onDone()).then((ok) => ok === false && setDone(false));
    }, HOLD_MS);
  };
  const stop = () => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  // The window losing focus mid-hold (a call, a notification) ends it, as letting go does.
  useEffect(() => {
    if (!holding) return;
    const lost = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      setHolding(false);
    };
    window.addEventListener("blur", lost);
    return () => window.removeEventListener("blur", lost);
  }, [holding]);
  const r = 45;
  const c = 2 * Math.PI * r;
  return (
    <button
      type="button"
      data-hold
      data-holding={holding ? "1" : undefined}
      aria-label={label}
      aria-describedby={how}
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        start();
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") stop();
      }}
      onContextMenu={(e) => e.preventDefault()}
      className="relative grid flex-none touch-none select-none place-items-center rounded-full [-webkit-touch-callout:none] disabled:opacity-50"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 size-full -rotate-90">
        <circle cx="50" cy="50" r={r} className="fill-none stroke-secondary" strokeWidth={5} />
        <circle
          cx="50"
          cy="50"
          r={r}
          className="fill-none stroke-chyron"
          strokeWidth={5}
          strokeDasharray={c}
          style={{ strokeDashoffset: holding || done ? 0 : c, transition: holding ? `stroke-dashoffset ${HOLD_MS}ms linear` : "stroke-dashoffset 220ms ease-out" }}
        />
      </svg>
      <span
        className={`type-caption grid place-items-center rounded-full bg-chyron text-center leading-none text-chyron-foreground transition-transform duration-150 ${holding ? "scale-[.94]" : ""}`}
        style={{ width: size * 0.78, height: size * 0.78, fontSize: Math.round(size * 0.165) }}
      >
        Hold
        <br />
        to see
      </span>
      <span id={how} className="sr-only">
        Press and hold until the ring fills
      </span>
    </button>
  );
}
