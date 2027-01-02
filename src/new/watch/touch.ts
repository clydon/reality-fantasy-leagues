"use client";

// When somebody last touched it (docs/design-round/watch-along-one-spec.md, "Asleep"): a phone lit for twenty minutes with nobody's thumb on it may be one somebody's fallen asleep beside. And how long it was out of sight, for somebody who's just back to it.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AWAY_MS, GONE_MS } from "@/lib/game/watch-saved";

const TOUCHES = ["pointerdown", "keydown", "wheel", "input"] as const;
/** `on`: while there's something to cover. `onIdle`: nobody's touched it since that moment (the wall's), twenty minutes of them. `onBack`: in sight again after two minutes or more away, and when it went. Either's told before anything else
 *  hears the page is back, so nothing's read for somebody who hasn't said where they are; and each says whether it asked them (a stopped clock asks nothing: it's looked at again). `idle`: the phone may go dark. */
export function useTouched({ on, onIdle, onBack }: { on: boolean; onIdle: (since: number) => boolean; onBack: (since: number) => boolean }): { idle: boolean; touch: () => void } {
  const last = useRef(0);
  const [idle, setIdle] = useState(false);
  const calls = useRef({ onIdle, onBack });
  useLayoutEffect(() => {
    calls.current = { onIdle, onBack };
  });
  // (Said only where it changes, and after the touch itself: a letter typed is a touch too, heard here before the box it's typed in hears it, and the page drawn in between took the letter away.)
  const still = useRef(false);
  const touch = useCallback(() => {
    last.current = Date.now();
    if (!still.current) return;
    still.current = false;
    window.setTimeout(() => setIdle(false), 0);
  }, []);
  useEffect(() => {
    if (!on) return;
    last.current = Date.now();
    let hid: number | null = document.visibilityState === "hidden" ? Date.now() : null;
    let told = false;
    const touched = () => {
      touch();
      told = false;
    };
    const look = () => {
      const since = last.current;
      if (told || Date.now() - since < AWAY_MS) return;
      still.current = true;
      setIdle(true);
      told = calls.current.onIdle(since);
    };
    const seen = () => {
      if (document.visibilityState === "hidden") return void (hid ??= Date.now());
      const went = hid;
      hid = null;
      if (went === null || told) return;
      if (Date.now() - went >= GONE_MS) told = calls.current.onBack(went);
      // (Picked up is touched.)
      last.current = Date.now();
    };
    const t = setInterval(() => document.visibilityState === "visible" && look(), 5000);
    TOUCHES.forEach((x) => window.addEventListener(x, touched, { capture: true, passive: true }));
    // (Before the page's own listeners, which are on the document: it goes down through the window first.)
    window.addEventListener("visibilitychange", seen, true);
    window.addEventListener("pageshow", seen, true);
    return () => {
      clearInterval(t);
      TOUCHES.forEach((x) => window.removeEventListener(x, touched, true));
      window.removeEventListener("visibilitychange", seen, true);
      window.removeEventListener("pageshow", seen, true);
      still.current = false;
      setIdle(false);
    };
  }, [on, touch]);
  return { idle, touch };
}
