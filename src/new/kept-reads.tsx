"use client";

import { Component, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { dehydrate, hydrate, useQueryClient, type Query, type QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { HOME_READS, KEEP_GROUPS, MAX_READ, PAGE_READS, pageRead, trueUntil, usable, type KeptRead } from "@/lib/kept-pages";
import { SIGNED_OUT } from "@/lib/auth-client";
import { airedAt } from "./clock";
import { sheetSeen, type GameQuestions, type GameView, type Home } from "./data";
import { away, useAway } from "./kept-app/away";
import { drawTapped } from "./kept-app/tapped";
import { NoSignalLine } from "./kept-app/line";
import { keepHidden } from "./kept-app/me";
import { forgetReads, keepRead, keptAll, keptOf } from "./kept-store";
import { readOnlyNow } from "./read-only";
import { noteBallots } from "./show/ballot/open";
import { noteStories } from "./show/story/open";
import { markBotSeats } from "./ui/bot-seats";
import { toast } from "./ui/toast";

// The app's reads kept on this phone between visits. Home's (the hub's speed pass, 2026-12-13; the user: "a long loading time and
// unloaded sections"): put back before the first paint, so Home shows at once as it was, and every read asks again behind it (their
// staleTime has long passed), the page updating in place. And a show's pages (docs/PLAN-speed.md step 2, 2026-12-22): Tonight, Games,
// Episodes, the cast and a game's page, the last few shows', read back as the app opens, so a tap on a show opens it as it last was.
// Home's are in localStorage (read before the paint), a show's in IndexedDB (kept-store.ts: 0.4 MB a season).
//
// What's kept is only what this phone already showed this person: nothing new, no spoiler. And it's shown only while that still holds
// (lib/kept-pages.ts usable):
//   - Only this account's (`who`); signing out forgets everything (lib/auth-client.ts), and so does another person's coming in.
//   - Only while nothing has been hidden from them again since (`hidden`, migrations 0493 and 0496: a mark moved back, scores held, a game started
//     behind where they'd got to, on any device). The signed-in layout says the number with the page itself, before anything kept shows;
//     the home read says it again, and a number that's moved on forgets everything, here and in the store.
//   - Only until a moment it names has come (an airing, a lock): past it the page waits for the server, as one never kept does.
//   - Only in a shape this build draws: each read's number (PAGE_READS, HOME_READS), and past that the boundary below, which drops what
//     was kept and draws again when a page fails on it.
//
// Until the server has answered, what's on screen is what was kept (`updating`): a line of light along the top says so, a failure says so
// in words with Try again, a change sent meanwhile waits for the answer (and isn't sent if what was tapped is gone), and when the answer
// lands nothing moves under a thumb (`settle`).

const STORE = "gys.kept-reads";
const VERSION = 1;
const MAX_AGE_MS = 3 * 86_400_000;
const MAX_CHARS = 2_000_000;
const isHome = (q: Query) => q.queryKey[0] === "new-design" && String(q.queryKey[1]) in HOME_READS && q.state.status === "success";

/** Forget what this phone kept (another person, something hidden again). */
export function forgetKeptReads() {
  try {
    localStorage.removeItem(STORE);
  } catch {
    // storage off: nothing kept
  }
  void forgetReads();
}

// ---- what's on screen from the phone, not yet the server's ----

/** The reads put back from the phone that the server hasn't answered since, by hash, with when they were kept. */
const kept = new Map<string, number>();
const useUpdating = create<{ on: boolean }>(() => ({ on: false }));
/** Those of them something on screen is waiting to have again. */
const waitingFor = (qc: QueryClient) =>
  [...kept.keys()].map((h) => qc.getQueryCache().get(h)).filter((q): q is Query => !!q && q.getObserversCount() > 0 && q.state.fetchStatus === "fetching");

let client: QueryClient | null = null;
/** How many times something had been hidden from them again (0493), as last heard: the layout's, then the home read's. What's kept is kept
 *  under it, and shown only under the same; hearing it late only ever forgets more. */
let hiddenNow: number | null = null;
const updating = () => !!client && waitingFor(client).length > 0;

/** Once what's on screen is the server's and drawn (or it has said no, or 8 s have gone: the write then goes as it always has), or the
 *  app is put away: a tap just before it's closed still counts. */
async function answered(): Promise<void> {
  const away = () => document.visibilityState === "hidden";
  await new Promise<void>((resolve) => {
    const from = Date.now();
    const look = () => {
      if (updating() && !away() && Date.now() - from <= 8000) return void setTimeout(look, 40);
      document.removeEventListener("visibilitychange", look);
      resolve();
    };
    document.addEventListener("visibilitychange", look);
    look();
  });
  // Two frames, so the answer is drawn; a page put away draws none.
  if (!away()) await new Promise<void>((resolve) => (requestAnimationFrame(() => requestAnimationFrame(() => resolve())), setTimeout(resolve, 250)));
}

/** The last thing tapped while the page was still what was kept, and whether the server's answer took it away. */
let tapped: { el: Element; at: number; gone: boolean } | null = null;
export const CHANGED = "That's changed since you were last here. Take another look.";

// A change made on a page that's still what was kept waits for the server's answer to it, and isn't sent when that answer took what was
// tapped off the page (a pick already made on another phone, one that's closed). Installed once, as read-only.tsx's is.
if (typeof window !== "undefined" && !(window as { __gysKept?: boolean }).__gysKept) {
  (window as { __gysKept?: boolean }).__gysKept = true;
  const base = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    if (method === "GET" || method === "HEAD" || !updating()) return base(input, init);
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith("/api/") || url.pathname.startsWith("/api/auth/")) return base(input, init);
    // One that has to outlive the page (where you've got to, leaving a watch along) goes at once: it says what you've seen, whatever's changed.
    if (init?.keepalive) return base(input, init);
    const by = tapped && Date.now() - tapped.at < 1000 ? tapped : null;
    const done = by ? heard(by.el) : () => {};
    try {
      await answered();
      if (by?.gone) throw new Error(CHANGED);
      return await base(input, init);
    } finally {
      done();
    }
  };
}

/** What was tapped says it was heard while its change waits: the band of light a waited write's button wears (new.css nd-busy-band),
 *  unless it's wearing its own. Many of the page's quieter buttons have none: with the server slow they'd look dead for seconds. */
function heard(el: Element): () => void {
  const t = setTimeout(() => {
    if (!(el instanceof HTMLElement) || el.closest("[data-busy]")) return;
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    el.dataset.heard = "";
  }, 150);
  return () => {
    clearTimeout(t);
    if (el instanceof HTMLElement) delete el.dataset.heard;
  };
}

/** The page just before an answer was drawn, and when that was (none yet: Infinity). One for each answer, for a moment after it: a page's answers
 *  land over a second or more, and a tap is held against the page as it was a moment before it, never as it first came up (BACKLOG 881: a link the
 *  first answer had moved did nothing till the last had landed, two taps in three). */
type Layout = { /** How far down the page was then. */ y: number; of: Map<Element, { r: DOMRect; /** On screen, with nothing over it. */ seen: boolean }>; drawn: number };
let layouts: Layout[] = [];
const JUST_MS = 350;
const CONTROLS = "button, a, [role=button], input, label";

function layoutNow(): Layout {
  const of: Layout["of"] = new Map();
  for (const el of document.querySelectorAll(CONTROLS)) {
    const r = el.getBoundingClientRect();
    if (!r.height) continue;
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    of.set(el, { r, seen: x > 0 && y > 0 && x < window.innerWidth && y < window.innerHeight && el.contains(document.elementFromPoint(x, y)) });
  }
  return { y: window.scrollY, of, drawn: Infinity };
}

/** An answer for a page that was the kept one has landed and is about to be drawn: what's under a thumb stays there. */
function settle() {
  if (typeof document === "undefined") return;
  const at = performance.now();
  layouts = layouts.filter((l) => at - l.drawn < JUST_MS);
  // Those that land together are drawn together.
  let layout = layouts.at(-1);
  if (layout?.drawn !== Infinity) layouts.push((layout = layoutNow()));
  const of = layout;
  const was = tapped && !tapped.gone && tapped.el.isConnected ? tapped : null;
  // Scrolled into the page, what's being read holds its place: browsers do it themselves (overflow-anchor), Safari doesn't.
  const anchor = window.scrollY > 80 && !CSS.supports("overflow-anchor", "auto") ? (document.elementFromPoint(window.innerWidth / 2, window.innerHeight * 0.4)?.closest("[data-tab] *") ?? null) : null;
  const top = anchor?.getBoundingClientRect().top ?? 0;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      of.drawn = performance.now();
      if (was && !was.el.isConnected) was.gone = true;
      if (anchor?.isConnected) {
        const moved = anchor.getBoundingClientRect().top - top;
        if (Math.abs(moved) > 1) window.scrollBy(0, moved);
      }
    })
  );
}

/** When the finger last went down, and when one last scrolled. */
let downAt = 0;
let movedAt = 0;
const onDown = (e: Event) => (downAt = e.timeStamp);
const onMove = (e: Event) => (movedAt = e.timeStamp);

const linkOf = (el: Element) => (el instanceof HTMLAnchorElement ? el.href : null);
/** The same control, drawn again. */
const same = (a: Element, b: Element) => a === b || (a.tagName === b.tagName && (linkOf(a) ? linkOf(a) === linkOf(b) : (a.getAttribute("aria-label") ?? a.textContent) === (b.getAttribute("aria-label") ?? b.textContent)));

/** A tap aimed before an answer was drawn, landing on something that has just moved in under it, isn't that thing's. A link it was aimed at that's
 *  still on the page opens (a tap that does nothing reads as broken); anything else does nothing. */
function onTap(e: MouseEvent) {
  const el = (e.target as Element | null)?.closest?.(CONTROLS);
  if (!el) return;
  // (A key pressed on a control was aimed at nothing on screen: `detail` 0.)
  const at = Math.min(downAt || e.timeStamp, e.timeStamp);
  const was = e.isTrusted && e.detail ? layouts.find((l) => at - l.drawn < JUST_MS) : undefined;
  // Scrolled by hand since: aimed since.
  if (was && !(movedAt > was.drawn && movedAt < at)) {
    const before = was.of.get(el)?.r;
    const top = el.getBoundingClientRect().top;
    // Moved by the answer, not by a thumb: scrolled to, it's where it was on the page; pinned, where it was on the screen.
    if (!before || (Math.abs(top - before.top) > 12 && Math.abs(top + window.scrollY - before.top - was.y) > 12)) {
      const on = (r: DOMRect) => e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      const size = (r: DOMRect) => r.width * r.height;
      // What was there: the innermost. Nothing was, or this was: the tap is this one's.
      const under = [...was.of].filter(([, c]) => c.seen && on(c.r)).sort((a, b) => size(a[1].r) - size(b[1].r))[0]?.[0];
      const scrolled = Math.abs(window.scrollY - was.y) > 1;
      if (scrolled || (under && !same(under, el))) {
        e.preventDefault();
        e.stopPropagation();
        if (!scrolled && under && linkOf(under) && under.isConnected) (under as HTMLElement).click();
        return;
      }
    }
  }
  tapped = updating() ? { el, at: Date.now(), gone: false } : null;
}

// ---- putting back ----

/** Put a kept read into the cache, unless the page has a newer answer. It stays for the visit (a show opened an hour in opens at once). Whatever
 *  shows it asks again, however lately it was kept: a part of a page that's drawn after this (what's under an episode, another tab) would take a
 *  minute-old answer for the latest, and opened again a moment later it would never ask. */
function putBack(qc: QueryClient, r: KeptRead) {
  const q = qc.getQueryCache().build(qc, { queryKey: r.key, gcTime: Infinity });
  if (q.state.data !== undefined) return;
  const data = JSON.parse(r.json) as unknown;
  if (r.name === "games") {
    const games = (data as { games?: GameView[] }).games ?? [];
    markBotSeats(games.flatMap((g) => (g.table ?? []).filter((x) => x.bot).map((x) => x.playerId)));
    noteStories(games);
    noteBallots(games);
  }
  if (r.name === "answers") sheetSeen(String(r.key[3]), data as GameQuestions);
  kept.set(q.queryHash, r.at);
  q.setData(data, { updatedAt: r.at, manual: true });
  q.invalidate();
}

/** Everything kept, gone from this visit's cache too: only what the server has said since stays. */
function dropKept(qc: QueryClient) {
  for (const h of kept.keys()) {
    const q = qc.getQueryCache().get(h);
    if (q) void qc.resetQueries({ queryKey: q.queryKey, exact: true });
  }
  const any = kept.size > 0;
  kept.clear();
  return any;
}

/** `who`: whose reads these are (null: nobody's to keep, an admin's hour as someone). `hidden`: the layout's (0493), null when it
 *  couldn't be read: nothing kept is shown then. */
export function KeptReads({ who, hidden, children }: { who: string | null; hidden: number | null; children: ReactNode }) {
  const qc = useQueryClient();
  // The kept app (kept-app/app.tsx) has nothing else to draw from: its pages wait for all of what's kept, a moment, so none's drawn as if it weren't here.
  const { app } = useAway();
  const [back, setBack] = useState(false);
  // Home's, put back before the first paint (a layout effect, so the server's render and the first client one agree).
  useLayoutEffect(() => {
    client = qc;
    hiddenNow = hidden;
    if (!who || hidden == null) return;
    try {
      const raw = localStorage.getItem(STORE);
      if (!raw) return;
      const was = JSON.parse(raw) as { v: number; who: string; at: number; hidden?: number; shapes?: Record<string, number>; state: { mutations: unknown[]; queries: { queryKey: unknown[]; queryHash: string }[] } };
      // (One kept before the number was: only while it's still none.)
      if (was.v !== VERSION || was.who !== who || (was.hidden ?? 0) !== hidden || Date.now() - was.at > MAX_AGE_MS) return forgetKeptReads();
      const queries = was.state.queries.filter((q) => HOME_READS[String(q.queryKey[1])] === (was.shapes?.[String(q.queryKey[1])] ?? 1));
      hydrate(qc, { ...was.state, queries } as unknown as Parameters<typeof hydrate>[1]);
      // (Asked again whatever its age, as a show's are: opened again within the minute after "I've seen it", Home was as it stood before it.)
      for (const q of queries) {
        kept.set(q.queryHash, was.at);
        qc.getQueryCache().get(q.queryHash)?.invalidate();
      }
    } catch {
      forgetKeptReads();
    }
  }, [qc, who, hidden]);

  // A show's: the one this page is on first, then the rest once the page has settled.
  useEffect(() => {
    if (!who || hidden == null) return;
    let off = false;
    const show = (rows: KeptRead[]) => {
      if (off || !rows.length || hiddenNow == null) return;
      const { show: use, forget } = usable(rows, { who, hidden: hiddenNow }, Date.now());
      if (forget) return forgetKeptReads();
      const ro = readOnlyNow()?.seasonId;
      for (const r of use) if (r.group !== ro) putBack(qc, r);
    };
    // (The couch's Chat is a couch's: keptOf brings those whatever it's asked for.)
    const here = /^\/show\/([^/]+)/.exec(window.location.pathname)?.[1] ?? (window.location.pathname === "/chat" ? "chat" : undefined);
    void (async () => {
      if (away().app) {
        show(await keptAll());
        if (off) return;
        drawTapped(qc);
        return setBack(true);
      }
      if (here) show(await keptOf(here));
      await new Promise((r) => setTimeout(r, here ? 1200 : 300));
      if (!off) show(await keptAll(KEEP_GROUPS));
    })();
    return () => {
      off = true;
    };
  }, [qc, who, hidden]);

  // Kept again as they come in.
  useEffect(() => {
    if (!who || hidden == null) return;
    let homeTimer: ReturnType<typeof setTimeout> | null = null;
    let out = false;
    const signedOut = () => ((out = true), due.clear());
    window.addEventListener(SIGNED_OUT, signedOut);
    const saveHome = () => {
      homeTimer = null;
      if (out) return;
      try {
        const raw = JSON.stringify({ v: VERSION, who, at: Date.now(), hidden: hiddenNow, shapes: HOME_READS, state: dehydrate(qc, { shouldDehydrateQuery: isHome }) });
        if (raw.length <= MAX_CHARS) localStorage.setItem(STORE, raw);
      } catch {
        // full or off: the next visit reads as before
      }
    };
    // A page's reads, one at a time while the phone has nothing else to do: each is copied into the store on its own.
    const due = new Map<string, Query>();
    const saved = new Map<string, { data: unknown; at: number }>();
    let pageTimer: ReturnType<typeof setTimeout> | null = null;
    const idle = (fn: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 50));
    const saveNext = () => {
      pageTimer = null;
      if (out) return due.clear();
      const [hash, q] = due.entries().next().value ?? [];
      if (!hash || !q) return;
      due.delete(hash);
      const read = pageRead(q.queryKey);
      const data = read?.name === "archive" ? firstPage(q.state.data) : q.state.data;
      const was = saved.get(hash);
      if (read && data !== undefined && q.state.status === "success" && !(was && was.data === q.state.data && q.state.dataUpdatedAt - was.at < 600_000)) {
        const json = JSON.stringify(data);
        if (json.length <= MAX_READ) {
          saved.set(hash, { data: q.state.data, at: q.state.dataUpdatedAt });
          void keepRead({ who, group: read.group, name: read.name, shape: PAGE_READS[read.name], key: [...q.queryKey], json, at: q.state.dataUpdatedAt, until: trueUntil(data, Date.now()), hidden: hiddenNow ?? hidden });
        }
      }
      if (due.size) pageTimer = setTimeout(() => idle(saveNext), 30);
    };
    let told = false;
    // (With no signal at all it's the line at the foot that says so, for as long as there's none: kept-app/line.tsx.)
    const said = (q: Query) => {
      if (told || away().lost || !kept.has(q.queryHash) || q.getObserversCount() === 0) return;
      told = true;
      const from = airedAt(kept.get(q.queryHash)!);
      toast(`Couldn't update. This is from ${from}.`, {
        quiet: true,
        label: "Try again",
        ms: 10_000,
        undo: () => {
          told = false;
          for (const h of kept.keys()) {
            const w = qc.getQueryCache().get(h);
            if (w && w.getObserversCount() > 0) void qc.refetchQueries({ queryKey: w.queryKey, exact: true });
          }
        },
      });
    };
    let line: ReturnType<typeof setTimeout> | null = null;
    const off = qc.getQueryCache().subscribe((e) => {
      if (e.type === "observerAdded" || e.type === "updated") {
        // The line of light, a beat after the page: an answer that's quick never shows it.
        if (updating() && !line) line = setTimeout(() => useUpdating.setState({ on: updating() }), 400);
        else if (!updating()) {
          if (line) clearTimeout(line);
          line = null;
          if (useUpdating.getState().on) useUpdating.setState({ on: false });
        }
      }
      if (e.type !== "updated") return;
      const q = e.query as Query;
      const a = e.action as { type: string; manual?: boolean };
      if (a.type === "failed" || a.type === "error") {
        const status = (q.state.error ?? q.state.fetchFailureReason) as { status?: number } | null;
        // The server says it's not yours to see any more (you left the game, the show went): what was kept of it goes.
        if (a.type === "error" && kept.has(q.queryHash) && [401, 403, 404, 410].includes(status?.status ?? 0)) {
          kept.delete(q.queryHash);
          void forgetReads(pageRead(q.queryKey)?.group);
          q.setState({ ...q.state, data: undefined, dataUpdatedAt: 0 });
          return;
        }
        return said(q);
      }
      if (a.type !== "success" || a.manual) return;
      if (kept.delete(q.queryHash)) {
        told = false;
        if (q.getObserversCount() > 0) settle();
      }
      if (isHome(q)) homeTimer ??= setTimeout(saveHome, 1500);
      const read = pageRead(q.queryKey);
      if (read && readOnlyNow()?.seasonId !== read.group) {
        due.set(q.queryHash, q);
        pageTimer ??= setTimeout(() => idle(saveNext), 1500);
      }
      // Something was hidden from you again (0493), on this phone or another: everything read before this home read goes, kept or not.
      if (q.queryKey[1] === "home" && q.queryKey.length === 2) {
        const heard = (q.state.data as Home).user.hidden ?? hiddenNow;
        if (heard === hiddenNow) return;
        hiddenNow = heard;
        keepHidden(who, heard);
        due.clear();
        saved.clear();
        dropKept(qc);
        forgetKeptReads();
        const before = q.state.dataUpdatedAt - 3000;
        const old = (x: Query) => x.queryKey[0] === "new-design" && x.queryHash !== q.queryHash && x.state.fetchStatus === "idle" && x.state.dataUpdatedAt < before;
        qc.removeQueries({ type: "inactive", predicate: old });
        void qc.invalidateQueries({ predicate: old });
      }
    });
    const put = () => {
      if (document.visibilityState !== "hidden") return;
      saveHome();
      while (due.size) {
        if (pageTimer) clearTimeout(pageTimer);
        saveNext();
      }
    };
    document.addEventListener("visibilitychange", put);
    document.addEventListener("pointerdown", onDown, true);
    for (const k of ["touchmove", "wheel"]) document.addEventListener(k, onMove, { capture: true, passive: true });
    document.addEventListener("click", onTap, true);
    return () => {
      off();
      window.removeEventListener(SIGNED_OUT, signedOut);
      document.removeEventListener("visibilitychange", put);
      document.removeEventListener("pointerdown", onDown, true);
      for (const k of ["touchmove", "wheel"]) document.removeEventListener(k, onMove, true);
      document.removeEventListener("click", onTap, true);
      if (homeTimer) clearTimeout(homeTimer);
      if (pageTimer) clearTimeout(pageTimer);
      if (line) clearTimeout(line);
    };
  }, [qc, who, hidden]);
  return (
    <>
      <Updating />
      <NoSignalLine />
      {(!app || back || !who || hidden == null) && <KeptBoundary drop={() => dropKept(qc)}>{children}</KeptBoundary>}
    </>
  );
}

const firstPage = (d: unknown) => {
  const p = d as { pages: unknown[]; pageParams: unknown[] } | undefined;
  return p && { pages: p.pages.slice(0, 1), pageParams: p.pageParams.slice(0, 1) };
};

/** While the page on screen is what was kept: a line of light along the very top. It moves nothing, and takes no tap. */
function Updating() {
  const on = useUpdating((s) => s.on);
  return (
    <div role="status" className={`nd-fixed-x nd-updating pointer-events-none fixed top-[env(safe-area-inset-top,0px)] z-[95] h-[3px] overflow-hidden ${on ? "" : "invisible"}`} data-updating={on || undefined}>
      {on && <span className="sr-only">Updating</span>}
    </div>
  );
}

/** A page that fails while any of it is what was kept (a shape an earlier release left): all of that is dropped, quietly, and the page is
 *  drawn again as it loads. Failing on the server's own answers is the page's own error, as it always was. */
class KeptBoundary extends Component<{ drop: () => boolean; children: ReactNode }, { error: unknown; own: boolean }> {
  state = { error: null as unknown, own: false };
  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error("render"), own: false };
  }
  componentDidCatch(error: unknown) {
    if (!this.props.drop()) return this.setState({ own: true });
    console.warn("[kept] dropped what this phone kept: a page couldn't draw it", error);
    // (The kept app can be a release behind the page that kept them: what it can't draw, the next real page may.)
    if (!away().app) forgetKeptReads();
    this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    if (this.state.own) throw this.state.error;
    return null;
  }
}
