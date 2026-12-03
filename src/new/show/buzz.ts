"use client";

import { useSyncExternalStore } from "react";

// The watch along's buzz (the user, 2026-12-02: "when calls are opened, new chats, or new scoring events are added in the watch
// along can we send a vibration?"): someone else's call reaching you, their result reaching you, a line in the chat. Only while the
// page is in front (a phone in a pocket gets notifications instead), never for your own, and one buzz for a moment however much
// lands in it: the strongest wins. On by default; Settings › Notifications turns it off on this phone. Android's browsers vibrate;
// an iPhone's doesn't, so there the switch isn't shown and nothing happens.

export type BuzzKind = "call" | "result" | "chat";

/** Two firm pulses for a call (it asks for you), one for a result, a tick for the chat. */
const PATTERNS: Record<BuzzKind, number[]> = { call: [80, 60, 80], result: [45], chat: [15] };
const RANK: Record<BuzzKind, number> = { call: 3, result: 2, chat: 1 };
/** What lands together is one buzz; a buzz at most this often. */
const GATHER_MS = 250;
const GAP_MS = 1500;

const KEY = "gys-watch-buzz";
const listeners = new Set<() => void>();

/** Whether this phone can vibrate for a web page. */
export const canBuzz = () => typeof navigator !== "undefined" && typeof navigator.vibrate === "function";

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}

/** On or off on this phone (Settings › Notifications). */
export function setBuzzOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {}
  listeners.forEach((f) => f());
}

export function useBuzzOn(): boolean {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    read,
    () => true
  );
}

let pending: BuzzKind | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let last = 0;

/** Buzz for something that just reached you (gathered with whatever else lands in the same moment). */
export function buzz(kind: BuzzKind) {
  if (!canBuzz() || !read() || document.visibilityState !== "visible") return;
  if (!pending || RANK[kind] > RANK[pending]) pending = kind;
  if (timer) return;
  timer = setTimeout(() => {
    const k = pending;
    pending = null;
    timer = null;
    const t = Date.now();
    if (!k || t - last < GAP_MS) return;
    last = t;
    try {
      navigator.vibrate(PATTERNS[k]);
    } catch {}
  }, GATHER_MS);
}
