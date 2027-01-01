"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { sheetsOnPage } from "./sheet-history";

// A page pushed over the current screen (the mock's .page): How it works, the couch's pages. It slides in
// from the right over the route you're on, which stays put underneath, and it's in the history (`?page=<key>`),
// so the phone's back gesture closes it. Not a route of its own: the screen under it keeps its state and scroll.
// It renders into <body>, above everything on the screen (a show bar's menu opens one, and the bar is a stacking
// context of its own).

let openedHere: string | null = null;

/** Whether `key`'s page is open, and opening or closing it. `owns`: query params that are the page's own (a stats
 *  page's `?stat=`), set by showWith and dropped with it. */
/** How far back the page `to` is, passing only this pushed page's own entries (`?page=key`); null when it isn't right there or
 *  the browser can't say (no Navigation API). */
function stepsTo(to: string, key: string): number | null {
  const nav = (window as unknown as { navigation?: { currentEntry: { index: number } | null; entries(): { url: string | null }[] } }).navigation;
  if (!nav?.currentEntry) return null;
  const entries = nav.entries();
  for (let i = nav.currentEntry.index - 1; i >= 0; i--) {
    const u = entries[i]?.url;
    if (!u) return null;
    if (u === to) return nav.currentEntry.index - i;
    if (new URL(u).searchParams.get("page") !== key) return null;
  }
  return null;
}

/** Open `key`'s page over the screen you're on, from outside a component (story/open.ts). */
export function pushPage(key: string, owns: string[], extra: Record<string, string>) {
  const url = new URL(window.location.href);
  url.searchParams.set("page", key);
  for (const k of owns) url.searchParams.delete(k);
  for (const [k, v] of Object.entries(extra)) url.searchParams.set(k, v);
  openedHere = key;
  window.history.pushState(null, "", url);
}

export function usePushedPage(key: string, owns: string[] = []) {
  const params = useSearchParams();
  const push = (extra: Record<string, string>) => pushPage(key, owns, extra);
  return {
    open: params.get("page") === key,
    show() {
      push({});
    },
    showWith: push,
    close() {
      const url = new URL(window.location.href);
      url.searchParams.delete("page");
      for (const k of owns) url.searchParams.delete(k);
      // Opened by a tap here: going back is closing it, past any step inside it (the reveal's cards).
      if (openedHere === key) {
        openedHere = null;
        window.history.go(-1 - sheetsOnPage());
        return;
      }
      // Opened by a link from the page under it (Tonight's Start watching): back to that page, past any entries of this one
      // (docs/PLAN-sports-polish.md step 5, BACKLOG 283), so the phone's back from there doesn't open it again.
      const steps = stepsTo(url.href, key);
      if (steps) {
        window.history.go(-steps);
        return;
      }
      // Opened from elsewhere or a reload: just drop it from the URL.
      window.history.replaceState(null, "", url);
    },
  };
}

/** `done` as the pushed page this is in is gone back out of, by the phone's Back or its own close: never as something's opened from it, which Back returns from, and never as the app's
 *  closed. (Its close can only drop it from the address where there's nothing behind it, and that says nothing: whoever closes it says so too.) */
export function useWentBack(done: () => void) {
  const fn = useRef(done);
  useEffect(() => {
    fn.current = done;
  });
  useEffect(() => {
    const here = pageIn();
    if (!here) return;
    hearLeaving();
    const on = () => pageIn() !== here && fn.current();
    leavings.add(on);
    return () => void leavings.delete(on);
  }, []);
}
const pageIn = () => new URL(window.location.href).searchParams.get("page");
const leavings = new Set<() => void>();
let hears = false;
/** Its ear for a pop: put on once, with the app's own first effects (nav.tsx NavMotion), and so ahead of Next's router, which takes the page down inside the popstate. A listener of the page's
 *  own came after that one, and was gone before its turn (ui/sheet-history.ts hearSteps: Chrome calls a window's in the order they were added). */
export function hearLeaving() {
  if (hears) return;
  hears = true;
  window.addEventListener("popstate", () => [...leavings].forEach((on) => on()), true);
}

const noop = () => () => {};

/** `back`: where back returns you, as its label ("Home"). */
/** `end`: one control at the bar's right (the design round's step 7). */
/** `head`: the page's own top, a picture with its title on it (Scoring): Back sits on it, and the bar comes in once it has scrolled off. */
export function PushedPage({ open, onClose, title, back = "Back", end, head, children }: { open: boolean; onClose: () => void; title: ReactNode; back?: string; end?: ReactNode; head?: ReactNode; children: ReactNode }) {
  // Only in the browser: the server has no <body> to portal into.
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [away, setAway] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const over = !!head && !away;
  useEffect(() => {
    const el = top.current;
    if (!open || !el) return;
    // The bar's own height off the top: it comes in as the title goes under it.
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting), { rootMargin: "-56px 0px 0px 0px" });
    io.observe(el);
    return () => io.disconnect();
    // (`mounted`: opened by its own address, there's nothing here to watch till the page is.)
  }, [open, mounted]);
  const heading = useRef<HTMLHeadingElement>(null);
  const named = useId();
  useEffect(() => {
    if (!open) return;
    // Focus goes into the page on its heading (Tab reaches Back next), which shows no ring: on Back, a page opened from a link
    // (with nothing tapped first) painted the focus ring on the way out (settings Round 1's check).
    (top.current?.querySelector<HTMLElement>("h1") ?? heading.current)?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!mounted) return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={named}
      aria-hidden={!open}
      className={`nd-fixed-x fixed inset-y-0 z-[70] overflow-y-auto bg-background [scrollbar-width:none] transition-[transform,visibility] duration-[450ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${
        open ? "visible translate-x-0" : "invisible translate-x-full"
      }`}
    >
      <div data-page-bar={over ? "over" : "on"} className={`sticky top-0 z-[3] flex h-14 items-center gap-1.5 border-b px-2.5 transition-colors duration-200 motion-reduce:transition-none ${head ? "-mb-14" : ""} ${over ? "pointer-events-none border-transparent" : "border-border bg-background/90 backdrop-blur-md"}`}>
        <button type="button" onClick={onClose} className={`pointer-events-auto flex h-11 items-center gap-0.5 rounded-[3px] pl-1 text-row font-semibold hover:bg-card ${over ? "bg-background/70 pr-3" : "pr-2.5"}`}>
          <ChevronLeft className="size-5" aria-hidden />
          {back}
        </button>
        <h3 ref={heading} id={named} tabIndex={-1} aria-hidden={head ? true : undefined} className={`type-caption min-w-0 flex-1 truncate text-[20px] outline-none transition-opacity duration-200 motion-reduce:transition-none ${over ? "opacity-0" : ""}`}>
          {title}
        </h3>
        {open && end}
      </div>
      {open && head && <div ref={top}>{head}</div>}
      {open && children}
    </div>,
    document.body
  );
}
