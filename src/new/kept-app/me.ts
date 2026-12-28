"use client";

import { APP_CACHE, KEPT_ME, readKeptMe, type KeptMe } from "@/lib/kept-app";
import type { Me } from "../session";

// Who's signed in, left on the phone for the kept app (app.tsx), which no server tells. Written by the signed-in layout's keeper (keep.tsx), and by the home read where something's been hidden from
// them again since (new/kept-reads.tsx): what's kept is only ever shown under the last number this phone heard.

export function keptMe(): KeptMe<Me> | null {
  try {
    return readKeptMe<Me>(localStorage.getItem(KEPT_ME));
  } catch {
    return null;
  }
}
export function keepMe(who: string, me: Me, hidden: number | null) {
  try {
    // (Not whether their picks may fill a seat: Settings may have been told no since, and an old yes would undo it: lib/apart.ts sayFills.)
    localStorage.setItem(KEPT_ME, JSON.stringify({ v: 1, who, me: me.face ? { ...me, face: { ...me.face, fills: undefined } } : me, hidden } satisfies KeptMe<Me>));
  } catch {
    // storage off or full: opened with no signal, it's the page that says so
  }
}
export function keepHidden(who: string, hidden: number | null) {
  const was = keptMe();
  if (was?.who === who && was.hidden !== hidden) keepMe(who, was.me, hidden);
}
export function forgetMe() {
  try {
    localStorage.removeItem(KEPT_ME);
  } catch {
    // nothing was kept
  }
}

/** A word to the service worker (public/sw.js). */
export function tellWorker(type: "keep" | "started" | "reached" | "forget" | "pictures", more: { urls?: string[] } = {}) {
  const w = navigator.serviceWorker?.controller;
  if (w) return w.postMessage({ type, ...more });
  void navigator.serviceWorker?.ready.then((r) => r.active?.postMessage({ type, ...more })).catch(() => {});
}
/** The kept app, gone from this phone: by the page itself too, so it doesn't hang on the worker being there. */
export async function dropApp() {
  try {
    await Promise.all((await caches.keys()).filter((k) => k.startsWith(APP_CACHE)).map((k) => caches.delete(k)));
  } catch {
    // no caches here: nothing kept
  }
}
