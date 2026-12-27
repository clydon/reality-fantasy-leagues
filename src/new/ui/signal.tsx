"use client";

import { useEffect, useRef, useState } from "react";
import { steady } from "@/lib/steady";
import { useOutbox } from "../outbox";
import { useSheetHistory } from "./sheet-history";

// No signal, said quietly (docs/PLAN-lost-signal.md, "What it looks like"): one line on the talk's edge, in place of who's here, which the
// phone can't know without one. There's nothing for anybody to do, so nothing asks them to: no colour, no spinner, no button.

const BACK_MS = 5_000;

/** The line, or null with a signal and nothing waiting. `missed`: how many calls came up and closed between two times (by the steady clock)
 *  that weren't answered. */
export function useSignalLine(missed?: (from: number, to: number) => number): string | null {
  const { lost, waiting, sent, back } = useOutbox();
  const [over, setOver] = useState<number | null>(null);
  // What it says of being back is said for a moment, from when it was.
  const at = Math.max(sent ?? -Infinity, back?.to ?? -Infinity);
  useEffect(() => {
    if (!Number.isFinite(at)) return;
    const t = window.setTimeout(() => setOver(at), Math.max(0, at + BACK_MS - steady()));
    return () => window.clearTimeout(t);
  }, [at]);
  // (A call answered twice is one thing waiting.)
  const n = new Set(waiting.map((e) => e.slot ?? e.key)).size;
  if (lost) return n ? `No signal. ${n} waiting to send` : "No signal. Taps still count";
  if (n) return `${n} waiting to send`;
  if (!Number.isFinite(at) || at === over) return null;
  if (sent != null && sent >= (back?.to ?? 0)) return "You’re back, and it’s sent";
  const by = back && missed ? missed(back.from, back.to) : 0;
  return by ? `You’re back. ${by === 1 ? "A call" : `${by} calls`} went by, no cost` : null;
}

/** The line, where who's here was; a tap says what still counts. `on`: what's being watched. */
export function Signal({ line, on }: { line: string; on: "show" | "game" }) {
  const [open, setOpen] = useState(false);
  // Its list is about having none: back, it goes, and doesn't come up by itself the next time.
  if (open && !line.startsWith("No signal")) setOpen(false);
  return (
    <>
      <button
        type="button"
        data-signal
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="nd-press relative z-[6] flex h-10 min-w-0 items-center pr-2 text-body-small font-semibold text-foreground before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']"
      >
        <span className="line-clamp-2 min-w-0 text-left leading-[1.2]">{line}</span>
      </button>
      {open && <SignalList on={on} onClose={() => setOpen(false)} />}
    </>
  );
}

function SignalList({ on, onClose }: { on: "show" | "game"; onClose: () => void }) {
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
        aria-label="No signal"
        data-signal-list
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="absolute inset-x-4 top-11 z-20 grid max-h-[calc(100%-3rem)] gap-2 overflow-y-auto overscroll-contain rounded-[6px] bg-card px-3 py-3 text-body-small leading-snug shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-1 -outline-offset-1 outline-border motion-safe:animate-[chat-in_.2s_cubic-bezier(.2,.8,.3,1)_both]"
      >
        <b className="text-row font-semibold">No signal</b>
        <p>{COUNTS}</p>
        <p>{GOES}</p>
        <p className="text-muted-foreground">{on === "show" ? "The clock’s still going." : "The game picks up where it is when you’re back."}</p>
      </div>
    </>
  );
}
const COUNTS = "A call you answer in time counts, up to five minutes after it closes.";
const GOES = "What you type goes when you’re back.";
