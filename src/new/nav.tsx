"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, ViewTransition, type ComponentProps, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { APP_PAGES } from "@/lib/kept-app";
import { navKind, type NavKind } from "./routes";
import { hearLeaving } from "./ui/page";
import { hearSteps, leaveThroughSheets, navigating, sheetsAbove } from "./ui/sheet-history";
import { startTuneIn } from "./tune-in";
import { useTouchAhead } from "./ahead";
import { away } from "./kept-app/away";

// Motion that grounds navigation (docs/PLAN-new-design.md step 0c; the mock's nav.js): every move says where you
// went. The rules are in routes.ts (navKind); the animations are CSS in src/app/(new)/new.css, keyed on
// <html data-nav="push|pop|left|right|channel|fade|calm">, set here just before each navigation.
//
// The screen that moves is the whole page as you see it (the view transition's root snapshot), because pages
// scroll the document: naming a page's own element would morph it from wherever it was scrolled to. Named on
// top of it: the show bar and tab bar during a tab move (they hold still), the tab marker (it slides), and a
// show's art on a channel change: the card you tapped grows into the show bar (named here at the tap; the show
// bar's art by new.css while data-nav is "channel"), and coming back, the show bar shrinks into that show's card
// on the hub (named when the hub commits). The hub shows a show in several places, so it's by hand, not React's
// <ViewTransition name>, which allows one element per name. Since 2026-10-30 the Tune in bumper (tune-in.tsx) does a
// channel change wherever it can run, and the page swaps under it ("tune"); the art morph stays for when it can't.
//
// Going somewhere (a NavLink, nav.push): React runs the transition. It only starts one when a <ViewTransition>
// boundary changes, so <NavMotion> keeps a tiny boundary keyed on the path; React also waits for the new page
// before it starts, so a slow page never freezes the screen.
//
// Going back (nav.back, the in-app Back buttons): the browser's back, so the history stays the trail you took.
// React applies a back to a page it still has synchronously, inside the popstate (so the browser can restore the
// scroll), and a synchronous update never animates. So nav.back runs its own view transition around it, naming
// the show's art by hand for a channel change. The browser's own back (a gesture, Android's back) isn't animated
// here, as Next's guide says: iOS animates its swipe itself.

// Each mark has a number, so clearing an old one never clears a newer navigation's.
let navSeq = 0;

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Marks the next view transition's kind. Cleared once it has played, or soon after if none comes (a click that
 *  goes nowhere, a browser without View Transitions). */
export function markNav(kind: NavKind): number {
  const seq = ++navSeq;
  // (The Tune in's bumper has its own reduced-motion version; its mark only stops a view transition, NavMotion.)
  document.documentElement.dataset.nav = reducedMotion() && kind !== "tune" ? "calm" : kind;
  setTimeout(() => clearNav(seq), 4000);
  return seq;
}

/** Your picture carries the move to your page and back (docs/design-round/settings-one-door.md): the one marked `data-me-face` on each
 *  side is one picture, growing from the corner into the page's head (new.css nd-me). Only between a Home and your page; never with less
 *  motion asked for. */
function markFace(from: string, to: string) {
  const you = (p: string) => p.split("?")[0] === "/settings";
  const home = (p: string) => p.split("?")[0] === "/home";
  if (!reducedMotion() && ((home(from) && you(to)) || (you(from) && home(to)))) document.documentElement.dataset.navMe = "";
}

/** Clears a mark (the Tune in's, once its bumper has gone). */
export function clearNav(seq: number) {
  if (seq !== navSeq) return;
  delete document.documentElement.dataset.navMe;
  delete document.documentElement.dataset.nav;
  document.querySelectorAll<HTMLElement>("[data-art]").forEach(unnameArt);
}

/** Unmarks once every animation of the running view transition has finished. The animations are the CSS keyed on
 *  data-nav, so clearing it any earlier would stop them mid-move. */
function clearAfterTransition() {
  const seq = navSeq;
  const running = document.documentElement
    .getAnimations({ subtree: true })
    .filter((a) => (a.effect as KeyframeEffect | null)?.pseudoElement?.startsWith("::view-transition"));
  // Two frames on, once the transition itself is over: cleared in the frame its animations end, the page behind faded over the new one for a
  // quarter of a second more (the browser's own crossfade, which these names replace).
  Promise.allSettled(running.map((a) => a.finished)).then(() => requestAnimationFrame(() => requestAnimationFrame(() => clearNav(seq))));
}

function isPlainClick(e: MouseEvent) {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

// The page before this one in the history of this visit (NavMotion keeps it), so a Back button can be the
// browser's back when that's where it leads, and the history doesn't grow a loop of pages you've already left.
// A replace (a show's tabs) changes the page without adding an entry, so it leaves this alone. Where the browser has
// the Navigation API (stepsBack), the history's own entries say it instead, as far back as it goes.
let previousPath: string | null = null;
let replacing = false;
// nav.back marks its own kind; the popstate it causes shouldn't mark another.
let backing = false;
// Called once the next navigation has committed (NavMotion's layout effect), before the browser paints it.
let onCommit: (() => void)[] = [];

/** A page of Castaways' own is drawn by the tabs' frame from the address (show/every/page.tsx), so the router finds nothing of its route to
 *  scroll to and leaves you as far down as you were: up to its top as it commits, never before (the page you're leaving would jump). */
function toTop(href: string) {
  if (!/^\/show\/[^/]+\/cast\/[^?#]/.test(href)) return;
  if (href.split("?")[0] === window.location.pathname) window.scrollTo(0, 0);
  else onCommit.push(() => window.scrollTo(0, 0));
}

/**
 * Going somewhere in the kept app (kept-app/app.tsx), which draws a page from its address: the address changes and that's all of it, as `open` below does inside a tab. With a signal again the next
 * page is the server's own, a whole load of it, and so is any page this one isn't for (signing in): the kept app is only ever for when there's no other.
 */
export function goByItself(href: string, replace: boolean) {
  const to = new URL(href, window.location.href);
  const ours = to.origin === window.location.origin && (APP_PAGES as readonly string[]).includes(to.pathname.split("/")[1]);
  const samePage = to.pathname === window.location.pathname;
  if (!ours || (!samePage && !away().lost)) return void (replace ? window.location.replace(to.href) : window.location.assign(to.href));
  if (!samePage) onCommit.push(() => window.scrollTo(0, 0));
  window.history[replace ? "replaceState" : "pushState"](null, "", to.href);
}

/** The router's push or replace, or the kept app's own: for what's round the whole app (the shell's), which the kept app's router (kept-app/app.tsx) isn't round. */
export function goTo(router: ReturnType<typeof useRouter>, href: string, replace = false) {
  if (away().app) goByItself(href, replace);
  else if (replace) router.replace(href);
  else router.push(href);
}

/** A Link that moves the screen the right way. `channel`: a show card whose art grows into the show's header (the
 *  link's own art, or that of the card around it marked data-art-scope). Its page is fetched as a finger goes down on it, never for
 *  being in view (ahead.tsx). */
export function NavLink({ channel, onClick, onPointerDown, onPointerCancel, ...props }: ComponentProps<typeof Link> & { channel?: boolean }) {
  const pathname = usePathname();
  const ahead = useTouchAhead(props.href);
  return (
    <Link
      prefetch={false}
      {...props}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        ahead.down(e);
      }}
      onPointerCancel={(e) => {
        onPointerCancel?.(e);
        ahead.cancel();
      }}
      onClick={(e) => {
        ahead.cancel();
        onClick?.(e);
        if (e.defaultPrevented || !isPlainClick(e) || typeof props.href !== "string") return;
        const href = props.href;
        // Into a show from its card: the Tune in bumper (tune-in.tsx), which goes there itself once it covers the screen.
        if (channel && startTuneIn(href, e.currentTarget.closest<HTMLElement>("[data-art-scope]") ?? e.currentTarget)) {
          replacing = false;
          e.preventDefault();
          return;
        }
        // A replace to the page right behind (the tab you jumped over from, a finished page's way out): back to it, so
        // the history never has a page twice in a row (a dead press of back).
        // The whole address must match: the Schedule tab is never "the page behind" when that was a team's schedule (?team=),
        // or the tab would open on the team (docs/PLAN-sports-polish.md step 4, BACKLOG 286).
        const behind = props.replace && !href.includes("?") ? stepsBack((p) => p === href, undefined, true) : null;
        if (behind) {
          replacing = false;
          e.preventDefault();
          historyBack(navKind(pathname, href), behind.steps);
          return;
        }
        markNav(navKind(pathname, href, { channel }));
        markFace(pathname, href);
        navigating();
        replacing = !!props.replace;
        toTop(href);
        // The art that grows: the link's own, or its card's (data-art-scope) when the art sits beside the link.
        const card = e.currentTarget.closest<HTMLElement>("[data-art-scope]") ?? e.currentTarget;
        if (channel) nameArt(card.querySelector<HTMLElement>("[data-art]"));
        if (away().app) {
          e.preventDefault();
          goByItself(href, !!props.replace);
        }
      }}
    />
  );
}

/** The one piece of art that carries a channel change (new.css's nd-art). */
function nameArt(el: HTMLElement | null) {
  el?.style.setProperty("view-transition-name", "nd-art");
}
function unnameArt(el: HTMLElement | null) {
  el?.style.removeProperty("view-transition-name");
}
function onScreen(el: Element) {
  const r = el.getBoundingClientRect();
  return r.bottom > 40 && r.top < window.innerHeight - 40 && r.width > 20;
}
/** Back on the hub from a show: that show's art on screen, the first if there are several. */
function nameReturnArt(fromPath: string) {
  const seasonId = fromPath.split("/")[2];
  const art = [...document.querySelectorAll<HTMLElement>(`[data-art="${seasonId}"]`)].find(onScreen);
  nameArt(art ?? null);
}

type Entries = EventTarget & { currentEntry: { index: number } | null; entries(): { url: string | null; key: string }[] };

/**
 * How far back (in entries) the nearest page `match` takes is, and its path: passing over this page's own entries (a
 * gone sheet's, a closed pushed page's) and the pages `through` lets by (Home from a show passes over the show's own),
 * stopping at any other. Null when it isn't there. Without the browser's Navigation API: the page before only.
 */
function stepsBack(match: (path: string) => boolean, through?: (path: string) => boolean, whole = false): { steps: number; path: string } | null {
  const nav = (window as unknown as { navigation?: Entries }).navigation;
  // `whole`: match the entry's path with its query ("/league/x/schedule?team=1" isn't "/league/x/schedule").
  if (!nav?.currentEntry) return !whole && previousPath && match(previousPath) ? { steps: 1, path: previousPath } : null;
  const entries = nav.entries();
  const here = window.location.pathname;
  // The page's own entry, under the open sheets' (sheet-history.ts).
  const page = nav.currentEntry.index - sheetsAbove();
  for (let i = page - 1; i >= 0; i--) {
    const url = entries[i]?.url;
    if (!url) return null;
    const u = new URL(url);
    const path = u.pathname;
    if (match(whole ? path + u.search : path)) return { steps: page - i, path };
    if (path !== here && !through?.(path)) return null;
  }
  return null;
}

/** The address of the entry right under this page's own (where a page pushed over it was opened from: the page itself, or
 *  another a link jumped from), else null; null too where the browser can't say (no Navigation API). */
function cameFrom(): string | null {
  const nav = (window as unknown as { navigation?: Entries }).navigation;
  const url = nav?.currentEntry ? nav.entries()[nav.currentEntry.index - sheetsAbove() - 1]?.url : null;
  return url ? new URL(url).pathname + new URL(url).search : null;
}

/** The history's own mark for the page you're on, under any sheet's entries (they hold its address too), or null where the browser can't say.
 *  The same when you come back to it; another when the same link is opened again. */
export function pageEntry(): string | null {
  if (typeof window === "undefined") return null;
  const nav = (window as unknown as { navigation?: Entries }).navigation;
  if (!nav?.currentEntry) return null;
  const all = nav.entries();
  let i = nav.currentEntry.index;
  while (i > 0 && all[i - 1]?.url && all[i - 1].url === all[i]?.url) i--;
  return all[i]?.key ?? null;
}

const onEntry = (f: () => void) => {
  const nav = (window as unknown as { navigation?: Entries }).navigation;
  // A beat later: Next puts its entry on from an insertion effect, where React takes no updates.
  const later = () => queueMicrotask(f);
  nav?.addEventListener("currententrychange", later);
  return () => nav?.removeEventListener("currententrychange", later);
};

/** cameFrom, kept current: Next renders a page before it puts its entry on the history, so a render alone would read
 *  the entry before. */
export function useCameFrom(): string | null {
  return useCameFromAddress()?.split("?")[0] ?? null;
}
/** The same with what it was asked ("/home?page=numbers": the page pushed over the hub). */
export function useCameFromAddress(): string | null {
  return useSyncExternalStore(onEntry, cameFrom, () => null);
}
/** pageEntry, kept current (as useCameFrom is). */
export const usePageEntry = (): string | null => useSyncExternalStore(onEntry, pageEntry, () => null);

/** The browser's back, `steps` pages, moving the screen as `kind` says (see the top of this file). From an open sheet (a
 *  desk page's Delete, held down), past the sheet's entry too. */
function historyBack(kind: NavKind, steps = 1) {
  const seq = markNav(kind);
  backing = true;
  const by = -steps - leaveThroughSheets();
  // The Tune in's reverse moves the screen itself (see NavMotion).
  if (!document.startViewTransition || kind === "tune") {
    window.history.go(by);
    return;
  }
  let skipped = false;
  // The art for a channel change is named the same way as React's transitions name it (NavMotion, new.css).
  const t = document.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        // A page it has to fetch first: React starts its own transition (skipping this one) when it's there.
        const timer = setTimeout(resolve, 1500);
        onCommit.push(() => {
          clearTimeout(timer);
          resolve();
        });
        window.history.go(by);
      })
  );
  t.ready.catch(() => (skipped = true));
  t.finished.finally(() => {
    if (!skipped) clearNav(seq);
  });
}

/** Programmatic navigation with the same motion. */
export function useNav() {
  const router = useRouter();
  const pathname = usePathname();
  return {
    push(href: string, opts?: { channel?: boolean }) {
      markNav(navKind(pathname, href, opts));
      navigating();
      toTop(href);
      goTo(router, href);
    },
    /**
     * Another page of the tab you're on, all of it already on the phone (a stat, a person: show/every/page.tsx, which reads the
     * address itself): there at once, with nothing asked of the server. Its own entry, so Back works as ever; opened from a link
     * or reloaded, the address is a route like any other.
     */
    open(href: string) {
      markNav(navKind(pathname, href));
      navigating();
      toTop(href);
      window.history.pushState(null, "", href);
    },
    /** Another in this one's place (a stat for another on its own page): back never finds the one you left. */
    replace(href: string) {
      markNav(navKind(pathname, href));
      navigating();
      replacing = true;
      toTop(href);
      goTo(router, href, true);
    },
    /**
     * Up to `parent`: the browser's back when the page you came from is it (or is one `accepts`, e.g. any tab of the
     * show), else a navigation there that takes this page's place (a page opened from a link, a notification or a reload
     * has nothing of this visit to go back to), so the phone's back never returns to the page you just left.
     * `kind`: how it moves, when something else does the moving (the Tune in's reverse: "tune"). `through`: pages on the
     * way back that belong to where you're leaving (Home from a show: the show's tabs you jumped between), passed over.
     */
    back(parent: string, accepts?: (prev: string) => boolean, kind?: NavKind, through?: (path: string) => boolean) {
      const behind = stepsBack((p) => p === parent || !!accepts?.(p), through);
      if (behind) {
        markFace(pathname, behind.path);
        historyBack(kind ?? navKind(pathname, behind.path), behind.steps);
      } else {
        markNav(kind ?? navKind(pathname, parent));
        navigating();
        replacing = true;
        goTo(router, parent, true);
      }
    },
  };
}

/** Mounted once, in the new design's layout: the popstate side of the motion, and the boundary that starts it. */
export function NavMotion() {
  const pathname = usePathname();
  const last = useRef(pathname);
  // The boundary's key: a new one starts React's view transition (it starts one whenever a boundary enters, whatever
  // its class). Under the Tune in it keeps the old one, so none starts: the bumper moves the screen itself, a snapshot
  // would freeze it mid-move and then blend the frozen copy over the live one, and React would hold the screen still
  // while the show's pictures load.
  const [mark, setMark] = useState(pathname);
  if (mark !== pathname && !(typeof document !== "undefined" && document.documentElement.dataset.nav === "tune")) setMark(pathname);
  useLayoutEffect(() => {
    if (last.current === pathname) return;
    // After the Tune in's move (which kept the old key), the key catches up outside the transition: no view transition.
    setMark(pathname);
    if (!replacing) previousPath = last.current;
    replacing = false;
    // A channel change back to the hub: the art it shrinks into (inside the transition, before the new screen is
    // captured).
    if (document.documentElement.dataset.nav === "channel" && last.current.startsWith("/show/")) nameReturnArt(last.current);
    last.current = pathname;
    const waiting = onCommit;
    onCommit = [];
    waiting.forEach((f) => f());
  }, [pathname]);
  useEffect(() => {
    // Runs before the router renders the page it's going back (or forward) to. The same path with another query
    // (closing a pushed page, ui/page.tsx) isn't a move.
    const onPop = () => {
      if (backing) backing = false;
      else if (window.location.pathname !== last.current) markNav(navKind(last.current, window.location.pathname));
    };
    window.addEventListener("popstate", onPop);
    // And the sheets', now: before Next's router adds its own, or it hears what's theirs first (ui/sheet-history.ts).
    hearLeaving();
    hearSteps();
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return (
    <ViewTransition
      key={mark}
      enter="nd-mark"
      exit="nd-mark"
      default="none"
      // Called once the transition's animations are running.
      onEnter={clearAfterTransition}
    >
      <i className="nd-mark" aria-hidden />
    </ViewTransition>
  );
}
