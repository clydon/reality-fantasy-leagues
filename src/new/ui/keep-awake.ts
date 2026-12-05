"use client";

import { useEffect, useSyncExternalStore } from "react";

// The screen kept on (the Screen Wake Lock API) while someone watches something go: our AI building a game, a lookup's progress, a
// working toast, the watch along. A phone that dims mid-wait puts the page in the background, and a long request can die with it
// (2026-12-05: Describe your game's 3-minute wait ended "Failed to fetch" on the user's phone). The user's rule, the same day: any
// visual loading keeps the screen on. One lock for the whole page, held while anything asks for it, taken again when the tab
// comes back (the browser lets it go whenever the tab is hidden). A browser without the API, or that refuses it (a battery
// saver), just sleeps as usual: nothing here throws.

/** A wait's hold lets go after this long whatever happens, so a stuck job never keeps a phone lit (the AI waits run to 5 minutes). */
export const WAIT_HOLD_MS = 10 * 60_000;

let holds = 0;
let sentinel: WakeLockSentinel | null = null;
let asking = false;
let listening = false;
const subscribers = new Set<() => void>();
const notify = () => subscribers.forEach((f) => f());

const supported = () => typeof navigator !== "undefined" && "wakeLock" in navigator && typeof document !== "undefined";

async function take() {
  if (!holds || sentinel || asking || !supported() || document.visibilityState !== "visible") return;
  asking = true;
  try {
    const s = await navigator.wakeLock.request("screen");
    if (!holds) {
      void s.release().catch(() => {});
      return;
    }
    sentinel = s;
    s.addEventListener("release", () => {
      if (sentinel === s) sentinel = null;
      notify();
    });
    notify();
  } catch {
    /* refused (a battery saver, a tab that just hid): the screen sleeps as usual */
  } finally {
    asking = false;
  }
}

function drop() {
  const s = sentinel;
  sentinel = null;
  if (s && !s.released) void s.release().catch(() => {});
  notify();
}

/**
 * Keeps the screen on until the returned function is called; `lingerMs` there keeps it on that much longer (a result landing as
 * the lock goes would otherwise go dark at once on a phone left to wait). `maxMs`: let go by then whatever happens (a wait's:
 * WAIT_HOLD_MS; Infinity for the watch along). Safe to call anywhere, on the server too.
 */
export function keepAwake({ maxMs = WAIT_HOLD_MS }: { maxMs?: number } = {}): (lingerMs?: number) => void {
  if (!supported()) return () => {};
  holds++;
  if (!listening) {
    listening = true;
    document.addEventListener("visibilitychange", () => void take());
  }
  void take();
  let gone = false;
  let cap: ReturnType<typeof setTimeout> | undefined;
  const letGo = () => {
    if (gone) return;
    gone = true;
    clearTimeout(cap);
    holds--;
    if (!holds) drop();
  };
  if (Number.isFinite(maxMs)) cap = setTimeout(letGo, maxMs);
  return (lingerMs = 0) => {
    if (gone) return;
    if (lingerMs > 0) {
      clearTimeout(cap);
      setTimeout(letGo, lingerMs);
    } else letGo();
  };
}

/** Whether the screen is being kept on right now. */
export const screenKeptOn = () => !!sentinel && !sentinel.released;

function subscribe(f: () => void) {
  subscribers.add(f);
  return () => {
    subscribers.delete(f);
  };
}

/** Keeps the screen on while `on` (a wait's hold by default: see keepAwake's maxMs). Says whether it's held. */
export function useWakeLock(on: boolean, { maxMs = WAIT_HOLD_MS }: { maxMs?: number } = {}): boolean {
  const held = useSyncExternalStore(subscribe, screenKeptOn, () => false);
  useEffect(() => {
    if (!on) return;
    return keepAwake({ maxMs });
  }, [on, maxMs]);
  return on && held;
}
