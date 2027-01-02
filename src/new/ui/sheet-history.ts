"use client";

import { useEffect, useRef } from "react";
import { floor, FLOOR, PLACE, putEntry, SHEET, unmarked } from "@/lib/history-entries";
import { pageLocked } from "./busy";

// Back closes a bottom sheet (the user, 2026-10-29): the phone's back, the browser's back, takes the sheet down instead
// of leaving the page, as classic's More sheet does (mobile-nav.tsx). Every new-design sheet (./sheet.tsx) gets it here.
//
// How: an open sheet puts one entry on the history, at the page's address and with the page's own state (so Next's
// router, which owns the entry under it, finds what it wrote if it ever lands on it), marked with the sheet's id.
// A back lands on the entry under it: the sheets above that entry close, the top one only for one back. A sheet closed
// any other way (its button, a tap outside, a swipe, Escape, its page closing it) takes its entry back out with a
// history.back() of its own, so the next back isn't a dead press. Those pops are the sheets' own business: Next's
// router never sees them (it would restore the page it already shows and could undo a navigation that's under way),
// and a push Next makes while one is in flight waits for it to land. One sheet for another in the same tap (Add a
// run, then its time) swaps the entry.
//
// Never sees them, so long as the sheets hear a pop before it does: hearSteps, which has to stay where it is.
//
// A navigation from a sheet to another page takes the sheet's entry rather than going above it, so back from there
// comes to the page under the sheet; so does one in the tap that closes the sheet. A push on the same page with the
// sheet still up (a page pushed over it) goes above it, and back comes to the sheet. An entry left behind by a sheet
// that's gone (one closed under a push, a reload) is passed over, the way the history was going. One the page was loaded
// again on goes to the first sheet up after (the reveal, back on the card it was on): put above it, as it was, that left two
// entries for one page, and a Back between them did nothing. nav.tsx's back leaves the page through the open sheets' entries
// (leaveThroughSheets).
//
// The installed app's floor (new/app/phone-back.tsx) stays under the page: a sheet opening while "Press back again
// to exit" is up puts the page back above the floor first. scripts/dev-test/check-sheet-back.js checks it in a browser.

/** `close`: what Back does to it (its own arrow, where it has one). `shut`: it goes, its page being left. `from`: the address its entry went up
 *  over, where a pop of the sheet's own lands. */
type Open = { id: string; close: () => void; shut: () => void; leaving: boolean; put: boolean; from?: string; reput?: boolean };

/** Open sheets, oldest first. */
const stack: Open[] = [];
// Ids differ from one page load to the next: an entry kept through a reload never passes for a sheet of this one.
const LOAD = Math.random().toString(36).slice(2, 8);
let count = 0;
let wrapped: { push: History["pushState"]; replace: History["replaceState"] } | null = null;
/** The sheets' own pops not yet landed, the entry the last one left and the address under it, and what Next did meanwhile. */
let pendingPops = 0;
let leftEntry: string | null = null;
let leftFrom: string | undefined;
let held: (() => void)[] = [];
let holdTimer: ReturnType<typeof setTimeout> | undefined;
/** The address and place in the history on screen as of the last change. A sheet's own pop keeps the address (a page
 *  that rewrote it while the sheet was up, a desk filter, keeps it once the sheet is down); the place says which way
 *  the history went. */
let screenHref = "";
let screenIndex = -1;
/** A navigation nav.tsx has started and Next hasn't put on the history yet (its start time), and the entry of a sheet
 *  that closed in the same tap: a back now would lose the navigation, so the navigation takes that entry instead. */
let navFrom = 0;
let dangling: string | null = null;
let danglingTimer: ReturnType<typeof setTimeout> | undefined;

const navIndex = () => (window as unknown as { navigation?: { currentEntry: { index: number } | null } }).navigation?.currentEntry?.index ?? -1;
function onScreen() {
  screenHref = window.location.href;
  screenIndex = navIndex();
}

/** The sheet whose entry this is, if it's one. */
function sheetOf(state: unknown): string | null {
  if (typeof state !== "object" || state === null) return null;
  const id = (state as Record<string, unknown>)[SHEET];
  return typeof id === "string" ? id : null;
}
const openOn = (state: unknown) => {
  const id = sheetOf(state);
  return id == null ? null : (stack.find((s) => s.id === id) ?? null);
};

function flush() {
  clearTimeout(holdTimer);
  const calls = held;
  held = [];
  pendingPops = 0;
  leftEntry = null;
  for (const call of calls) call();
}

/** A pop of the sheets' own: back (to `from`, where the sheet is known), or forward past a gone sheet's entry. */
function step(forward = false, from?: string) {
  pendingPops++;
  leftEntry = sheetOf(window.history.state);
  leftFrom = from;
  clearTimeout(holdTimer);
  // A pop that never lands mustn't hold Next's pushes for ever; one that's only slow (a busy phone) still lands first.
  let waited = 0;
  const wait = () => {
    holdTimer = setTimeout(() => {
      if (leftEntry != null && sheetOf(window.history.state) === leftEntry && (waited += 500) < 5000) wait();
      else flush();
    }, 500);
  };
  wait();
  if (forward) window.history.forward();
  else window.history.back();
}

function onPop(e: PopStateEvent) {
  const ours = pendingPops > 0;
  dangling = null;
  if (ours) pendingPops--;
  const left = screenHref;
  const forward = screenIndex >= 0 && navIndex() > screenIndex;
  onScreen();
  const landed = sheetOf(e.state);
  const at = landed == null ? -1 : stack.findIndex((s) => s.id === landed);
  if (landed != null && at < 0) {
    // A gone sheet's entry: on past it, the same way. Next sees this one, which may be the way back from another page.
    // Forward with nothing further: it's just the page's entry now.
    if (forward && !(window as unknown as { navigation?: { canGoForward: boolean } }).navigation?.canGoForward) putEntry(false, withoutSheet(e.state));
    else step(forward);
    if (pendingPops === 0) flush();
    return;
  }
  // Those with an entry above this one. A sheet with none yet is only waiting for this pop to land (put), and stays: on a phone that's slow with it
  // the next sheet is already up by then, and a friend's, opened from the couch's, went straight back.
  const above = forward ? [] : stack.filter((s, i) => i > at && s.put);
  for (const s of above) stack.splice(stack.indexOf(s), 1);
  // The page right under a sheet: the sheets' own business. Another page (Chrome's back passed over a sheet's entry put
  // up with no tap) is Next's, and so is another address of this one: a page in it gone back out of with a sheet still up
  // over it (ui/page.tsx), which only Next can close.
  const under = above.length ? above[0].from : ours ? leftFrom : undefined;
  const own = new URL(left || window.location.href).pathname === window.location.pathname && (under == null || under === window.location.href);
  if ((above.length || ours) && own) {
    e.stopImmediatePropagation();
    if (left && left !== window.location.href) {
      putEntry(false, window.history.state, left);
      onScreen();
    }
  }
  for (const s of above.reverse()) (own ? s.close : s.shut)();
  if (pendingPops === 0) flush();
}

let hearing = false;
/**
 * The sheets' ear for a pop, put on with the app's own first effects (nav.tsx NavMotion), and so before Next's router puts on its own: a page's
 * effects run before the router's, which is round it all. **It has to be there first.** Chrome calls a window's popstate listeners in the order
 * they were added, a capturing one no sooner than the rest (tried in Chromium, 2026-12-25). Added at the first sheet, as it was, it heard every
 * pop after Next had. Mostly nothing showed. But a page that closes by taking itself off the address (ui/page.tsx) with a sheet up over it leaves
 * its old address on the entry underneath till onPop puts that right, and Next, there first, read it and drew the page again: "Not yet" to an
 * episode's results, asked from Home's I've seen it or from a notification, brought the question straight back, every time
 * (scripts/dev-test/check-sheet-back.js, tests/sheet-history.test.js).
 */
export function hearSteps() {
  if (hearing) return;
  hearing = true;
  // Nothing of the sheets' to hear till one has been up. Nor while a write holds the page: Back is PageLock's then (busy.tsx). Its ear and the floor's
  // are there before this one, but in development React runs each effect twice, and theirs go on again after it.
  window.addEventListener("popstate", (e) => wrapped && !pageLocked() && onPop(e), true);
}

function install() {
  if (wrapped && window.history.pushState === wrapped.push && window.history.replaceState === wrapped.replace) return;
  // Next's own wrappers (app-router.js), or the browser's: every navigation Next makes comes through these. Wrapped
  // again if Next ever puts its own back (its router's effect re-running).
  const push = window.history.pushState;
  const replace = window.history.replaceState;
  let taking = false;
  const ourPush = function (this: History, data: unknown, unused: string, url?: string | URL | null) {
    if (pendingPops > 0) {
      held.push(() => window.history.pushState(data, unused, url));
      return;
    }
    const top = openOn(window.history.state);
    const away = url != null && new URL(url, window.location.href).pathname !== window.location.pathname;
    if (away) navFrom = 0;
    if (dangling != null && sheetOf(window.history.state) === dangling) {
      // The navigation from the tap that closed a sheet: it takes the sheet's entry.
      dangling = null;
      clearTimeout(danglingTimer);
      taking = true;
      try {
        replace.call(this, data, unused, url);
      } finally {
        taking = false;
      }
      onScreen();
      return;
    }
    if (!top || (!top.leaving && !away)) {
      push.call(this, data, unused, url);
      onScreen();
      return;
    }
    // From a sheet to another page, or in the tap that closed it: the new page takes the sheet's entry.
    taking = true;
    try {
      replace.call(this, data, unused, url);
    } finally {
      taking = false;
    }
    onScreen();
    // Another page takes every sheet that was up, the ones under it too: a card's Compare, opened over the card, left the card up over the page.
    const gone = stack.splice(away ? 0 : stack.indexOf(top)).reverse();
    // Next pushes from an insertion effect, where React takes no updates. (Shut, not its way back: a row in a friend's sheet opened its page with
    // the couch's sheet, which theirs came from, up over it.)
    queueMicrotask(() => gone.forEach((s) => s.shut()));
  } as History["pushState"];
  const ourReplace = function (this: History, data: unknown, unused: string, url?: string | URL | null) {
    if (pendingPops > 0) {
      // Written where the pop lands, and with that entry's marks: Next builds what it writes from the entry on screen (app-router.js HistoryUpdater), which may be a gone sheet's being passed
      // over. The page under it was marked as that sheet's, so the next Back to it went on past it: out of the show, from the first card of the reveal (2027-01-01).
      held.push(() => window.history.replaceState(markedAs(window.history.state, data), unused, url));
      return;
    }
    const top = openOn(window.history.state);
    const left = dangling != null && sheetOf(window.history.state) === dangling;
    const away = url != null && new URL(url, window.location.href).pathname !== window.location.pathname;
    if (away) navFrom = 0;
    if (away && !taking && (top || left)) {
      // A navigation by replace (a show's tabs) from a sheet's entry: the new page takes it, as a push does.
      dangling = null;
      clearTimeout(danglingTimer);
      replace.call(this, data, unused, url);
      onScreen();
      if (top) {
        const gone = stack.splice(0).reverse();
        queueMicrotask(() => gone.forEach((s) => s.shut()));
      }
      return;
    }
    const mark = top?.id ?? (left ? dangling : null);
    // Next rewrites the entry on screen with its own state (a refresh, a server action): the sheet keeps its mark, and the page its place.
    if (mark != null && !taking && sheetOf(data) == null) data = { ...((data as object | null) ?? {}), [SHEET]: mark };
    const place = placeOn(window.history.state);
    if (place != null && !taking && placeOn(data) == null && (url == null || new URL(url, window.location.href).href === window.location.href)) data = { ...((data as object | null) ?? {}), [PLACE]: place };
    replace.call(this, data, unused, url);
    onScreen();
  } as History["replaceState"];
  window.history.pushState = ourPush;
  window.history.replaceState = ourReplace;
  if (!wrapped) {
    // (Already, wherever the app's own frame is.)
    hearSteps();
    // A sheet's entry kept through a reload: just the page's now.
    if (sheetOf(window.history.state) != null) putEntry(false, withoutSheet(window.history.state));
  }
  wrapped = { push: ourPush, replace: ourReplace };
}

function withoutSheet(state: unknown) {
  const rest = { ...(state as Record<string, unknown>) };
  delete rest[SHEET];
  return rest;
}

/** What Next writes, with the app's marks the entry it's written on has, and no others. */
function markedAs(on: unknown, data: unknown) {
  const next = unmarked(data);
  for (const mark of [FLOOR, SHEET, PLACE]) {
    const was = typeof on === "object" && on !== null ? (on as Record<string, unknown>)[mark] : undefined;
    if (was !== undefined) next[mark] = was;
  }
  return next;
}

const placeOn = (state: unknown): unknown => (typeof state === "object" && state !== null ? (state as Record<string, unknown>)[PLACE] : undefined);

/** Where this page is, said on the entry on screen: what it gives back is read by `keptPlace` when the page is loaded again. */
export function keepPlace(place: object) {
  if (pendingPops > 0) {
    held.push(() => keepPlace(place));
    return;
  }
  install();
  putEntry(false, { ...((window.history.state as object | null) ?? {}), [PLACE]: place });
}
/** What the entry on screen says of where its page was. */
export const keptPlace = <T extends object>(): T | null => (typeof window === "undefined" ? null : ((placeOn(window.history.state) as T | undefined) ?? null));

/** A sheet's entry, once a sheet's own pop in flight has landed (a couch sheet opens 30 ms after the last one closed). */
function put(s: Open) {
  if (pendingPops > 0) {
    held.push(() => put(s));
    return;
  }
  // Closed meanwhile.
  if (!stack.includes(s)) return;
  // The page was loaded again on a sheet's entry: it's this one's now, with the page's own still under it. (Read before install, which
  // makes it just the page's.)
  const left = !wrapped && sheetOf(window.history.state) != null;
  install();
  floor.lift();
  const state = withoutSheet(window.history.state ?? {});
  delete state[FLOOR];
  s.from = window.location.href;
  putEntry(!left, { ...state, [SHEET]: s.id });
  s.put = true;
  onScreen();
}

function leave(s: Open) {
  const at = stack.indexOf(s);
  // Closed by a back, or its entry went to a navigation.
  if (at < 0) return;
  stack.splice(at, 1);
  if (!s.put || sheetOf(window.history.state) !== s.id) return;
  if (!navStarting()) return step(false, s.from);
  // Closed in the tap that goes somewhere: the navigation takes the entry. If none comes (it went nowhere), the entry
  // comes out once it's clearly not coming.
  dangling = s.id;
  clearTimeout(danglingTimer);
  const check = () => {
    danglingTimer = setTimeout(() => {
      if (dangling !== s.id) return;
      if (navStarting()) return check();
      dangling = null;
      if (sheetOf(window.history.state) === s.id) step(false, s.from);
    }, 1000);
  };
  check();
}

/** nav.tsx: a navigation is starting (a NavLink's tap, nav.push). */
export function navigating() {
  // Installed now if no sheet has been up yet, so the navigation is seen landing.
  install();
  navFrom = Date.now();
}

/** A navigation nav.tsx started and hasn't landed, as far as a sheet closing now goes: one that hasn't landed in 15 s
 *  (it went nowhere, or failed) no longer counts. */
const navStarting = () => navFrom > 0 && Date.now() - navFrom < 15000;

/** How many entries the open sheets have above the page (nav.tsx counts back from the page's own). */
export function sheetsAbove(): number {
  return stack.filter((s) => s.put).length;
}

/** How many entries are up over the page pushed at this address (page.tsx): closing it goes back past them too. They go as that lands. */
export function sheetsOnPage(): number {
  let n = 0;
  while (n < stack.length && stack[stack.length - 1 - n].put && stack[stack.length - 1 - n].from === window.location.href) n++;
  return n;
}

// An entry put back after a Back has had no tap since, and Chrome's own Back skips what's under it: the second Back in a row left the page. Until
// the next tap a close watcher takes a phone's Back and makes it the page's own, as app/phone-back.tsx does for the installed app.
type Watcher = { onclose: (() => void) | null; destroy(): void };
let watcher: Watcher | null = null;
function unguard() {
  watcher?.destroy();
  watcher = null;
  window.removeEventListener("pointerup", unguard, true);
}
function guard() {
  const CloseWatcher = (window as unknown as { CloseWatcher?: new () => Watcher }).CloseWatcher;
  if (!CloseWatcher || !window.matchMedia("(pointer: coarse)").matches) return;
  unguard();
  const w = new CloseWatcher();
  w.onclose = () => {
    if (watcher === w) watcher = null;
    window.history.back();
  };
  watcher = w;
  window.addEventListener("pointerup", unguard, true);
}

/** How many entries the open sheets have above the page: a back that leaves the page goes past them (nav.tsx). They
 *  close with the page. */
export function leaveThroughSheets(): number {
  const n = stack.filter((s) => s.put).length;
  stack.length = 0;
  return n;
}

/** A sheet's entry while it's open; a back closes it through `close`. */
export function useSheetHistory(open: boolean, close: () => void, back?: () => void) {
  const closeRef = useRef(close);
  // `back`: the sheet's own back arrow (a step inside it, or the sheet it came from). The phone's back does what the arrow does
  // (docs/PLAN-sports-polish.md step 3; BACKLOG 282, 285): one back, one level. A sheet still up after it (a step back inside
  // it) puts its entry back, so the next back works the same way; one that went (back to the sheet it came from) is gone.
  const backRef = useRef(back);
  useEffect(() => {
    closeRef.current = close;
    backRef.current = back;
  });
  const entry = useRef<Open | null>(null);
  useEffect(() => {
    if (!open) return;
    let s = entry.current;
    if (s?.leaving) {
      // Strict Mode's second run: the entry stays.
      s.leaving = false;
    } else {
      const made: Open = {
        id: `${LOAD}.${++count}`,
        close: () => {
          const step = backRef.current;
          if (!step) return closeRef.current();
          // Whether the sheet stays up is known once React has drawn the step: the effect below puts its entry back then.
          made.reput = true;
          step();
        },
        shut: () => closeRef.current(),
        leaving: false,
        put: false,
      };
      s = made;
      entry.current = s;
      const top = stack.at(-1);
      if (top?.leaving && top.put && pendingPops === 0 && sheetOf(window.history.state) === top.id) {
        // One sheet for another in the same tap: the new one takes its entry.
        stack.pop();
        putEntry(false, { ...window.history.state, [SHEET]: s.id });
        s.put = true;
        s.from = top.from;
        stack.push(s);
      } else {
        stack.push(s);
        put(s);
      }
    }
    const mine = s;
    return () => {
      mine.reput = false;
      mine.leaving = true;
      queueMicrotask(() => {
        if (!mine.leaving) return;
        if (entry.current === mine) entry.current = null;
        leave(mine);
      });
    };
  }, [open]);
  // A back that stepped inside the sheet (it's still up, drawn after the step): its entry back on the history.
  useEffect(() => {
    const s = entry.current;
    if (!open || !s?.reput || s.leaving || stack.includes(s)) return;
    s.reput = false;
    s.put = false;
    stack.push(s);
    put(s);
    guard();
  });
}
