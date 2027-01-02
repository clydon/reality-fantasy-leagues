"use client";

import { useEffect, useState } from "react";
import { steady } from "@/lib/steady";
import { useOutbox } from "../outbox";

// No signal, said quietly (docs/PLAN-lost-signal.md, "What it looks like"): one line in place of who's with you, which the phone
// can't know without one. There's nothing for anybody to do, so nothing asks them to: no colour, no spinner, no button.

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
