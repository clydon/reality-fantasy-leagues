"use client";

import { useEffect, useSyncExternalStore, type ComponentType } from "react";

// Parts of the app that aren't sent with every page (BACKLOG 883, docs/PLAN-speed.md step 10). Every signed-in page used to bring all of Start a game, a sport's
// live view and the rest before it drew a thing, opened or not. Each comes by itself now once the page is quiet (ahead.tsx), so it's
// there by the time anyone taps, and opens as it always has: nothing is waited for, not even a frame. Tapped before then, its sheet is up at
// once in its own loading look (`Waiting`) and is itself when it lands.
//
// A part names itself where its sheet's opener is, a small file every page has; what's heavy is behind `load`. One that doesn't come (no
// signal) says so with Try again (ui/later-failed.tsx), and is asked for again then. A page left open across a release still finds its parts:
// a release keeps the last one's (scripts/server/deploy.sh).

/** What a part's loading look is told: it didn't come, and how to ask again. */
export interface Wait {
  failed: boolean;
  again: () => Promise<void>;
}
interface State<P> {
  C: ComponentType<P> | null;
  failed: boolean;
}
export interface Part {
  /** (Not `name`: a component is a function, and has one it can't be given.) */
  key: string;
  /** Fetches it, unless it's here or on its way: when it is (or isn't, once that's known). */
  bring: () => Promise<void>;
  here: () => boolean;
}

const parts = new Map<string, Part>();
/** The parts this page has the openers of, those named first, then the rest. */
export const partsFrom = (first: readonly string[]): Part[] => [...parts.values()].sort((a, b) => place(first, a.key) - place(first, b.key));
const place = (first: readonly string[], name: string) => (first.includes(name) ? first.indexOf(name) : first.length);

/** A part of the app as a component: itself once it's here, `Waiting` till then. Drawn only when it's open: drawing it asks for it. */
export function later<P extends object>(name: string, load: () => Promise<ComponentType<P>>, Waiting: ComponentType<P & { wait: Wait }>, o: { /** Never by itself: only once somebody's where it's opened from, which brings it (a game's settings and the whole of what a game can be). */ asked?: boolean } = {}): ComponentType<P> & Part {
  let state: State<P> = { C: null, failed: false };
  let going: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const set = (next: State<P>) => {
    state = next;
    listeners.forEach((l) => l());
  };
  const bring = () => {
    if (state.C) return Promise.resolve();
    if (state.failed) set({ C: null, failed: false });
    return ask();
  };
  // (Asked again from the look that says it didn't come, that look stays till it does: Try again is what's pressed.)
  const ask = () =>
    (going ??= load()
      .then(
        (C) => set({ C, failed: false }),
        // (Fetched for nobody yet, it's only not here: opened, it's asked for once more before anyone's told.)
        () => set({ C: null, failed: listeners.size > 0 })
      )
      .finally(() => (going = null)));
  const listen = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  const now = () => state;
  function Later(p: P) {
    const { C, failed } = useSyncExternalStore(listen, now, now);
    // One the quiet fetch didn't get is asked for once more as it's opened.
    useEffect(() => void bring(), []);
    return C ? <C {...p} /> : <Waiting {...p} wait={{ failed, again: ask }} />;
  }
  const part: Part = { key: name, bring, here: () => !!state.C };
  if (!o.asked) parts.set(name, part);
  return Object.assign(Later, part, { displayName: `Later(${name})` });
}
