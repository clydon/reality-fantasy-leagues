"use client";

import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { toast } from "./toast";

// Busy buttons (docs/design-round/busy-buttons-shape.md; the user, 2026-12-20: "an action button should indicate that it's been
// pressed and we are in a "loading" state, additionally more button taps are blocked while we have submitted"). A waited write, a
// tap whose result the person waits to see (a sheet's Save, Place it, Lock in, Join, Create), runs through `useAction`: a ref guard
// (a second tap in the same frame does nothing), pressed at once, Reveal's band of light crossing it after a 150 ms grace (a fast
// write shows only the press), and the page's lock while it's in flight: every other tap, Enter, Escape and Back does nothing and
// pings the busy button instead (PageLock, mounted once in the shell). A failure unlocks and says why in the toast; a write that
// never answers unlocks at 20 seconds and says so. One-tap picks (a row's Yes, a face, a square) stay optimistic with Undo and
// never take this. `Btn action` (parts.tsx) is the control; `BusyBits` gives a raw <button> row the same look.

const GRACE_MS = 150;
const TIMEOUT_MS = 20_000;
export const TIMEOUT_WORDS = "No answer yet · check your connection. It may still have saved.";
const FAIL_WORDS = "Didn't go through · Try again";

const useLock = create<{ owner: number | null; ping: number }>(() => ({ owner: null, ping: 0 }));
let seq = 0;

/** Whether a waited write holds the page now. */
export const pageLocked = () => useLock.getState().owner !== null;
/** A blocked tap: the busy button's ring. */
const ping = () => useLock.setState((s) => ({ ping: s.ping + 1 }));

// The last two taps, for a double tap that crosses from one button to another: a sheet's Yes rises where the button that asked was, and the
// reveal's "Reveal Episode 11" twice in a moment answered its own question (the user, 2026-12-22, of an end's button: "an easy misclick
// waiting to happen").
let taps: { t: number; x: number; y: number }[] = [];
const DOUBLE_MS = 500;
const DOUBLE_PX = 44;
/** Whether the tap being handled is the second of a double one, in the same place: not for what has only just come up there. */
export const secondTap = () => {
  const [a, b] = taps;
  return !!b && b.t - a.t < DOUBLE_MS && Math.hypot(b.x - a.x, b.y - a.y) < DOUBLE_PX;
};

/** What a failed write says: the server's own words when it has them ("Couldn't save (500)" → "Couldn't save · Try again"), a lost
 *  connection said as one, and a machine's message never. */
export function failWords(e: unknown, fallback = FAIL_WORDS): string {
  if (e instanceof TypeError) return "No connection · Try again";
  const m = (e instanceof Error ? e.message : typeof e === "string" ? e : "").trim();
  if (!m) return fallback;
  const coded = /^(.*?)\s*\(\d{3}\)$/.exec(m);
  if (coded) return coded[1] ? `${coded[1]} · Try again` : fallback;
  if (/^[\w-]+ call \d{3}$|JSON|Unexpected token|^[A-Z_]+$|fetch|undefined|null/i.test(m)) return fallback;
  return m;
}

class TimedOut extends Error {}

export type ActionState = "idle" | "pressed" | "busy";
export type ActionOpts = {
  /** Hold the page while it's in flight (true by default). False for a write the page can carry on beside (a chat's send). */
  lock?: boolean;
  /** Words when it fails and the error has none of its own. */
  fail?: string;
  /** Say nothing on failure: the caller says it in place (Reveal's ask). */
  quiet?: boolean;
  timeoutMs?: number;
};

/**
 * A waited write's state and its runner. `run(fn)` resolves true once `fn` has settled well, false when it failed (said in the
 * toast unless `quiet`), timed out (said), or was refused (a second tap, or the page already held by another write: that one pings).
 */
export function useAction() {
  const [state, setState] = useState<ActionState>("idle");
  // This write's hold on the page (its ring answers taps blocked by it).
  const [id, setId] = useState(0);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const run = async (fn: () => unknown, opts: ActionOpts = {}): Promise<boolean> => {
    if (inFlight.current) return false;
    const lock = opts.lock !== false;
    if (lock && pageLocked()) {
      ping();
      return false;
    }
    inFlight.current = true;
    setState("pressed");
    const id = ++seq;
    setId(id);
    if (lock) useLock.setState({ owner: id, ping: 0 });
    const grace = window.setTimeout(() => mounted.current && setState("busy"), GRACE_MS);
    let timer = 0;
    const timeout = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(new TimedOut()), opts.timeoutMs ?? TIMEOUT_MS);
    });
    try {
      await Promise.race([Promise.resolve().then(fn), timeout]);
      return true;
    } catch (e) {
      if (e instanceof TimedOut) toast.quiet(TIMEOUT_WORDS);
      else if (!opts.quiet) toast.quiet(failWords(e, opts.fail));
      return false;
    } finally {
      window.clearTimeout(grace);
      window.clearTimeout(timer);
      inFlight.current = false;
      if (useLock.getState().owner === id) useLock.setState({ owner: null });
      if (mounted.current) setState("idle");
    }
  };
  return { state, run, id };
}

/**
 * The same look and hold for a busy flag kept by its caller (Reveal's ask, whose write runs in a hook above it): the page is held
 * while `on`, and BusyBits takes the state and id it returns. Its double-tap guard is the caller's (a ref beside the flag).
 */
export function useHeld(on: boolean) {
  const [id] = useState(() => ++seq);
  useEffect(() => {
    if (!on) return;
    if (useLock.getState().owner === null) useLock.setState({ owner: id, ping: 0 });
    return () => {
      if (useLock.getState().owner === id) useLock.setState({ owner: null });
    };
  }, [on, id]);
  return { state: (on ? "busy" : "idle") as ActionState, id };
}

/** The busy look's parts inside a button (it needs `relative`): Reveal's band crossing it while busy, and the ring a blocked tap
 *  sends out from it. */
export function BusyBits({ state, id }: { state: ActionState; id: number }) {
  const ping = useLock((s) => (s.owner === id ? s.ping : 0));
  return (
    <>
      {state === "busy" && <span aria-hidden data-busy-band className="nd-busy-band" />}
      {state !== "idle" && ping > 0 && <span aria-hidden key={ping} data-busy-ring className="nd-busy-ring" />}
    </>
  );
}

/**
 * Mounted once (the shell): while a waited write holds the page, a tap anywhere (a link, a tab, a sheet's scrim or X, the toast) does
 * nothing and pings the busy button; Enter, Space and Escape do nothing; Back is stopped ahead of Next's router (its popstate, in the
 * capture phase, as phone-back.tsx stops its floor's) and the entry stepped forward again. Scrolling stays free.
 */
export function PageLock() {
  useEffect(() => {
    // The forward steps still to come back: their popstates aren't Back.
    let forward = 0;
    const block = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const onClick = (e: MouseEvent) => {
      taps = [...taps.slice(-1), { t: e.timeStamp, x: e.clientX, y: e.clientY }];
      if (!pageLocked()) return;
      block(e);
      ping();
    };
    // Stopped, not prevented: a finger that scrolls still scrolls. A sheet's scrim closes on pointerdown (Radix), and a drag starts there.
    const onPointerDown = (e: PointerEvent) => {
      if (pageLocked()) e.stopImmediatePropagation();
    };
    const onKey = (e: KeyboardEvent) => {
      if (!pageLocked() || !["Enter", " ", "Escape"].includes(e.key)) return;
      block(e);
      ping();
    };
    const onSubmit = (e: Event) => {
      if (pageLocked()) block(e);
    };
    const onPop = (e: PopStateEvent) => {
      if (forward > 0) {
        forward--;
        e.stopImmediatePropagation();
        return;
      }
      if (!pageLocked()) return;
      e.stopImmediatePropagation();
      forward++;
      window.history.go(1);
      ping();
    };
    window.addEventListener("click", onClick, true);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("submit", onSubmit, true);
    window.addEventListener("popstate", onPop, true);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("popstate", onPop, true);
    };
  }, []);
  return null;
}
