"use client";

import { useSyncExternalStore } from "react";
import { onlineManager } from "@tanstack/react-query";
import { KEPT_APP_SAYS } from "@/lib/kept-app";
import { outbox } from "../outbox";
import { tellWorker } from "./me";

// Whether there's a signal, as the whole app has it (docs/RELEASE-OFFLINE.md): what the line at the foot says (line.tsx), what a part of a page that isn't here says of itself (globals.css,
// html[data-away]), and whether the kept app (app.tsx) moves between its pages by itself. An ordinary page takes the phone's own word for it, as it always has. The kept app is only ever there because
// a page couldn't be had, so it starts without one and has one again when our server has answered, whatever the phone says of itself: a train's wifi with nothing behind it says it's fine.

interface Away {
  /** No signal. */
  lost: boolean;
  /** This is the kept app, not a page of the server's. */
  app: boolean;
}
let now: Away = { lost: false, app: false };
const SERVER = now;
const ears = new Set<() => void>();
const set = (next: Partial<Away>) => {
  if ((Object.keys(next) as (keyof Away)[]).every((k) => next[k] === now[k])) return;
  now = { ...now, ...next };
  if (typeof document !== "undefined") {
    if (now.lost) document.documentElement.dataset.away = "";
    else {
      delete document.documentElement.dataset.away;
      // The pictures that couldn't be had are asked for again.
      for (const i of document.querySelectorAll<HTMLImageElement>("img[data-no-picture]")) {
        delete i.dataset.noPicture;
        i.src = i.src;
      }
    }
  }
  ears.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};
export const useAway = (): Away => useSyncExternalStore(subscribe, () => now, () => SERVER);
/** The same, asked once. */
export const away = (): Away => now;

const ASK_MS = 6_000;
/** Our server's word on whether phones keep the app, and the time by its clock, which is what a pick made meanwhile is told by (outbox.ts). Null: not reached (a station's own sign-in page isn't it).
 *  A plain ask, in nobody's name: a late pick counts only from somebody the server's heard nothing from since (server/late-pick.ts), and this isn't hearing from them. */
export async function reach(): Promise<{ on: boolean; date: number | null } | null> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ASK_MS);
  try {
    const r = await fetch(KEPT_APP_SAYS, { cache: "no-store", signal: c.signal, credentials: "omit" });
    const said = r.ok ? ((await r.json()) as { on?: unknown }) : null;
    return said && typeof said.on === "boolean" ? { on: said.on, date: Date.parse(r.headers.get("date") ?? "") || null } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** How long between one ask and the next with nothing from the phone to go by. */
const AGAIN_MS = [2_000, 3_000, 5_000, 8_000, 15_000, 30_000];
/** What was tapped goes before anything's read again, so a page never goes back for a moment to what it was before it: this long at the most. */
const FIRST_MS = 5_000;

/** A picture that isn't here leaves its place as it is, never the browser's torn one (globals.css img[data-no-picture]). */
if (typeof document !== "undefined")
  document.addEventListener(
    "error",
    (e) => {
      if (now.lost && e.target instanceof HTMLImageElement) e.target.dataset.noPicture = "";
    },
    true
  );

/** The kept app, started: no signal till our server's answered. Before its first screen is drawn, so nothing's asked for. */
export function startAway() {
  if (now.app) return;
  // React Query takes the phone's word for it; here it's ours to say.
  onlineManager.setEventListener(() => undefined);
  onlineManager.setOnline(false);
  document.documentElement.dataset.keptApp = "";
  set({ lost: true, app: true });
}

/** Asks for our server till it's there, and says so; then again whenever the phone loses it. `off`: phones aren't to keep the app any more. */
export function watchAway(off: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let going = false;
  let n = 0;
  let ended = false;
  const look = async () => {
    clearTimeout(timer);
    if (going || ended || !now.lost) return;
    going = true;
    const said = document.visibilityState === "visible" ? await reach() : null;
    going = false;
    if (ended || !now.lost) return;
    if (!said) return void (timer = setTimeout(look, AGAIN_MS[Math.min(n++, AGAIN_MS.length - 1)]));
    n = 0;
    if (!said.on) return off();
    tellWorker("reached");
    await outbox.reached(said.date, FIRST_MS);
    if (ended) return;
    set({ lost: false });
    onlineManager.setOnline(true);
  };
  const soon = () => {
    n = 0;
    void look();
  };
  const lost = () => {
    onlineManager.setOnline(false);
    set({ lost: true });
    soon();
  };
  const seen = () => document.visibilityState === "visible" && soon();
  window.addEventListener("online", soon);
  window.addEventListener("offline", lost);
  window.addEventListener("pageshow", soon);
  document.addEventListener("visibilitychange", seen);
  void look();
  return () => {
    ended = true;
    clearTimeout(timer);
    window.removeEventListener("online", soon);
    window.removeEventListener("offline", lost);
    window.removeEventListener("pageshow", soon);
    document.removeEventListener("visibilitychange", seen);
  };
}

/** An ordinary page: the phone's word, as React Query and the outbox take it. */
export function watchPhone(): () => void {
  if (now.app) return () => {};
  const lost = () => set({ lost: true });
  const back = () => set({ lost: false });
  if (navigator.onLine === false) lost();
  window.addEventListener("offline", lost);
  window.addEventListener("online", back);
  return () => {
    window.removeEventListener("offline", lost);
    window.removeEventListener("online", back);
  };
}
