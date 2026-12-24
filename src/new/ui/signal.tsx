"use client";

import { useEffect, useRef, useState } from "react";
import { steady } from "@/lib/steady";
import { useOutbox } from "../outbox";
import { useSheetHistory } from "./sheet-history";

// No signal, said quietly (docs/PLAN-lost-signal.md, "What it looks like"): one line on the talk's edge, in place of who's here, which the
// phone can't know without one. There's nothing for anybody to do, so nothing asks them to: no colour, no spinner, no button.

const BACK_MS = 4_000;

/** The line, or null with a signal and nothing waiting. */
export function useSignalLine(): string | null {
  const { lost, waiting, sent } = useOutbox();
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => {
    if (sent == null) return;
    const t = window.setTimeout(() => setOver(sent), Math.max(0, sent + BACK_MS - steady()));
    return () => window.clearTimeout(t);
  }, [sent]);
  const n = waiting.length;
  if (lost) return n ? `No signal. ${n} waiting to send` : "No signal. Taps still count";
  if (n) return `${n} waiting to send`;
  return sent != null && sent !== over ? "You’re back, and it’s sent" : null;
}

/** The line, where who's here was; a tap says what still counts. `on`: what's being watched. */
export function Signal({ line, on }: { line: string; on: "show" | "game" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        data-signal
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="nd-press relative z-[6] flex h-10 min-w-0 items-center pr-2 text-detail font-semibold text-muted-foreground before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']"
      >
        <span className="min-w-0 truncate">{line}</span>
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
        className="absolute inset-x-3 top-11 z-20 grid gap-2 rounded-[6px] bg-card px-3 py-3 text-body-small leading-snug shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-1 -outline-offset-1 outline-border motion-safe:animate-[chat-in_.2s_cubic-bezier(.2,.8,.3,1)_both]"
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
