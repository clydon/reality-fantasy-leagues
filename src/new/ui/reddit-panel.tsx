"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import type { RedditAmount } from "@/lib/talk";
import { useSheetHistory } from "./sheet-history";

// What's behind "Reddit a few" on the talk's edge (docs/PLAN-watch-along-talk.md; the user, 2026-12-22: "we need a way to manually add a
// reddit thread, and optionally silence one thread (for sports teamA vs teamB), or turn it off all together"): how much of it, and its
// threads.

export const AMOUNTS: { k: RedditAmount; word: string }[] = [
  { k: "off", word: "Off" },
  { k: "few", word: "A few" },
  { k: "all", word: "All" },
];

// ---- yours, on this phone ----

const listeners = new Set<() => void>();
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, v: string) => {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* a private window: nothing kept */
  }
  listeners.forEach((l) => l());
};
const useKept = (key: string) =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => read(key),
    () => null
  );
/** How much of Reddit, everywhere you watch: a few unless you've said. */
export function useAmount(): [RedditAmount, (a: RedditAmount) => void] {
  const v = useKept("gys-reddit-amount");
  return [AMOUNTS.find((x) => x.k === v)?.k ?? "few", (a) => write("gys-reddit-amount", a)];
}

/** Over the talk, from its edge. A tap outside closes it, and so does Back. `threads`: its threads. */
export function RedditPanel({ amount, setAmount, threads, onClose }: { amount: RedditAmount; setAmount: (a: RedditAmount) => void; threads: React.ReactNode; onClose: () => void }) {
  useSheetHistory(true, onClose);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    return () => from?.focus?.({ preventScroll: true });
  }, []);
  return (
    <>
      <button type="button" aria-label="Close" onClick={onClose} className="fixed inset-0 z-10 cursor-default" />
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-label="Reddit in your chat"
        data-reddit-panel
        className="absolute inset-x-3 top-1 z-20 flex max-h-[calc(100%-0.5rem)] flex-col overflow-hidden rounded-[6px] bg-card shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-1 -outline-offset-1 outline-border motion-safe:animate-[chat-in_.2s_cubic-bezier(.2,.8,.3,1)_both]"
      >
        <div className="flex h-11 flex-none items-center pl-3">
          <b className="min-w-0 flex-1 text-row font-semibold">
            Reddit in your chat <span className="text-detail font-normal text-muted-foreground">just for you</span>
          </b>
          <button type="button" aria-label="Close" onClick={onClose} className="grid size-11 flex-none place-items-center text-muted-foreground">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="flex flex-none px-3 pb-2">
          <span role="radiogroup" aria-label="How many comments" className="grid h-11 min-w-0 flex-1 grid-cols-3 overflow-hidden rounded-[4px] bg-background">
            {AMOUNTS.map((x) => (
              <button key={x.k} type="button" role="radio" aria-checked={amount === x.k} data-reddit-amount={x.k} onClick={() => setAmount(x.k)} className={`text-body-small font-bold ${amount === x.k ? "chosen" : "text-muted-foreground"}`}>
                {x.word}
              </button>
            ))}
          </span>
        </div>
        <div className="min-h-0 overflow-y-auto px-3">{threads}</div>
      </div>
    </>
  );
}
