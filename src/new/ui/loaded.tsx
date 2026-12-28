"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient, type Query, type QueryClient } from "@tanstack/react-query";
import { away } from "../kept-app/away";

// A page shows its loading look once and then its content, never content that comes and goes (the user, 2026-10-29: on
// several pages parts weren't loaded yet, or showed and then went). A page's sections each have their own reads and came
// in one by one, an empty state or a default first ("On no couch yet", "Checking…") and the real thing after, the page
// shifting each time. So the page's content is put up hidden, under its loading look, and shown all at once when it has
// loaded: no read on screen still on its first load and nothing in it still a skeleton ([aria-busy]), for a moment
// running (a read that waits on another starts just after it). Then it stays: a later read is the page's own business.
// Content whose reads are all in already (a page you come back to) shows at once, before anything paints. A read that
// never comes back doesn't hold the page past MAX_MS. A section that measures or scrolls itself into place (Chat opening
// at the newest message) waits for useShown(). scripts/dev-test/check-flashes.js checks it.

const QUIET_MS = 120;
const MAX_MS = 4000;
/** A read made this recently that nothing has subscribed to yet (its section does once it's committed) counts as loading. */
const STARTING_MS = 1000;

// When each read was made, per client: one listener for the app's life, so a page made in the same render as its reads
// (useShow's, in the tab's own render) still sees them.
const made = new WeakMap<QueryClient, WeakMap<Query, number>>();
// The reads something has subscribed to at some time. One made, subscribed to and then left (a hook whose key moved on before it
// was ever asked: a week's leagues once they're known) isn't about to start: it held every page a second from its making, with
// everything already in (the hub's speed pass, 2026-12-13).
const watched = new WeakSet<Query>();
function madeOf(qc: QueryClient) {
  let log = made.get(qc);
  if (!log) {
    const at = new WeakMap<Query, number>();
    log = at;
    made.set(qc, at);
    qc.getQueryCache().subscribe((e) => {
      if (e.type === "added") at.set(e.query, performance.now());
      else if (e.type === "observerAdded") watched.add(e.query);
    });
  }
  return log;
}

/** A read made switched off, waiting for something it's keyed on (your couch, before Home is back), isn't about to start: when that's known it's
 *  another read. A page opened from what the phone kept waited a second for four of them (docs/PLAN-speed.md step 2). */
const off = (q: Query) => (q.options as { enabled?: unknown }).enabled === false;

/** A read on screen still on its first load, or one just made that's about to start. */
function reading(qc: QueryClient) {
  const at = madeOf(qc);
  const now = performance.now();
  return qc
    .getQueryCache()
    .getAll()
    // (With no signal one that hasn't been read isn't coming: the page is what's here, and that part of it says so itself, globals.css html[data-away].)
    .some((q) => q.state.status === "pending" && !(away().lost && q.state.fetchStatus !== "fetching") && (q.getObserversCount() > 0 ? q.state.fetchStatus !== "idle" : !watched.has(q) && !off(q) && now - (at.get(q) ?? -Infinity) < STARTING_MS));
}

const Shown = createContext(true);
/** Whether the content is on screen yet (true outside a Loaded): for a section that measures or scrolls itself into place. */
export const useShown = () => useContext(Shown);

/**
 * `hold`: the content mounts at once, hidden, so its reads start now, but never shows while it's set (Tonight, until your games and the
 * episodes are in: what it shows is chosen from them, and the reads it needs run beside theirs, not after: BACKLOG 522).
 */
export function Loaded({ fallback, children, hold = false }: { fallback: ReactNode; children: ReactNode; hold?: boolean }) {
  const qc = useQueryClient();
  // Before the content renders, so the reads it makes are logged.
  madeOf(qc);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const held = useRef(hold);
  useLayoutEffect(() => {
    held.current = hold;
  }, [hold]);
  const loading = () => (held.current && !away().lost) || reading(qc) || (!away().lost && !!box.current?.querySelector("[aria-busy]:not([aria-busy=false])"));
  /** Nothing to see in the content yet: no words, no picture. */
  const empty = () => {
    const b = box.current;
    return !b || (!b.textContent?.trim() && !b.querySelector("img, svg, canvas, video, input, button"));
  };

  // Everything in already: shown before the first paint.
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- before paint, so the loading look never shows
    if (!loading()) setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it mounts
  }, []);

  useEffect(() => {
    if (ready) return;
    // MAX_MS counts from when a hold lifts: the reads it ran beside get their time after it too, not a part-loaded page at once.
    let start = performance.now();
    let quietFrom: number | null = null;
    let frame = 0;
    const tick = () => {
      const now = performance.now();
      if (held.current) start = now;
      if (loading()) quietFrom = null;
      else quietFrom ??= now;
      // Past MAX_MS the content shows as it is, but never an empty page in place of the loading look (the user, 2026-12-13: "I much
      // rather a loading indicator than ever see a blank screen"): a page with nothing to show yet keeps its loading look.
      if ((quietFrom != null && now - quietFrom >= QUIET_MS) || (now - start >= MAX_MS && !empty())) setReady(true);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loading reads the cache and the box as they are
  }, [ready]);

  return (
    <Shown.Provider value={ready}>
      {!ready && fallback}
      {/* The same element either way, so the content isn't mounted twice. Hidden, it's laid out in the phone's column but
          not seen, read or tapped, and adds nothing to the page's height. */}
      <div
        ref={box}
        data-loaded={ready || undefined}
        aria-hidden={ready ? undefined : true}
        inert={!ready}
        className={ready ? undefined : "nd-fixed-x pointer-events-none invisible fixed top-0 h-0 overflow-hidden"}
      >
        {children}
      </div>
    </Shown.Provider>
  );
}
