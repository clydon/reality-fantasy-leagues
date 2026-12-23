"use client";

// SwipePager (swipe-pager.tsx) for pages as long as the screen scrolls: a show's episodes (show/record/page.tsx). What a thumb means is the
// same (page-turn.ts); three things aren't. A page keeps its own element from beside to the middle and out again, so nothing is drawn as it
// lands (an episode is a quarter of a second of a slow phone's work). The window is what scrolls, so a page comes in where it will stand once
// the window has moved: at its top, or where you left it. And what stands over the pages (the header: `over`) holds still, comes in with the
// new page or leaves with the old one, whichever shows nobody a jump.
//
// Nothing here may cost a frame under a thumb, and three whole pages are drawn, so what's written as a turn begins, moves and lands is only
// ever a transform or the like on the few elements that hold them: never a class, a variable or `inert` on a page's own element, which has the
// browser work out every style in it again (measured: scripts/dev-test/episode-swipes.js).
import { createContext, useContext, useEffect, useImperativeHandle, useLayoutEffect, useRef, type CSSProperties, type DOMAttributes, type MouseEvent, type PointerEvent, type ReactNode, type Ref, type RefObject } from "react";
import { flushSync } from "react-dom";
import { comingIn, give, slideMs, turns, wayOf, type Coming } from "./page-turn";
import type { PagerMove } from "./swipe-pager";

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
/** Let go too soon or not far enough: how long it takes to go back. */
const BACK_MS = 300;
/** A swipe that begins this near the side of the screen is the phone's own (its Back). */
const EDGE = 24;
/** How long one that got ahead of the drawing waits for its page, before the page is simply turned to. */
const WAIT_MS = 350;
/** The ground between two pages as one follows the other, as between two photos: their pictures and rows would read as one. */
export const GAP = 16;
/** Where a page `at` pages along from the one on screen stands, and its title over it. */
export const standAt = (at: number): CSSProperties | undefined => (at ? { position: "absolute", insetInline: 0, top: 0, transform: `translate3d(calc(${at} * (100% + ${GAP}px)), 0, 0)` } : undefined);
/** Each page is drawn in a place of its own that's always there, the two either side of it in others: a page put in beside another has the browser
 *  work out the other's styles again. */
const PLACES = [0, 1, 2, 3, 4];

const OnScreen = createContext(true);
/** Whether this page is the one on screen, not one drawn beside it (true outside a pager). */
export const useOnScreen = () => useContext(OnScreen);
/** What only the page on screen may have: anything fixed to the screen, asked for, or said once. */
export const OnlyOnScreen = ({ children }: { children: ReactNode }) => (useOnScreen() ? children : null);

/** What stands over the pages. */
export interface Over {
  el: HTMLElement;
  /** A turn begins, towards page i: what will move is measured, before anything has. Its answer: the furthest the window can scroll with the title
   *  still in view, and how much taller it is over page i. */
  begin: (i: number) => { title: number; grows: number };
  /** Its title goes with the page: stand at page `at` (fractional on the way), in `ms`. */
  place: PagerMove;
  /** The turn is over, or off: everything as it stands over the page on screen. */
  rest: (easing: string) => void;
  /** Out of sight, it's page i's now. */
  become: (i: number) => void;
  /** Take the focus, from a page that's gone. */
  focus: () => void;
}
export interface PagesHandle {
  /** To page i: it slides in when it's drawn beside this one, else it's simply there. `kept`: found where it was left. */
  go: (i: number, kept?: boolean) => void;
  /** Where a swipe may begin: the pages have these, and so may what's over them (its title). */
  on: Required<Pick<DOMAttributes<HTMLElement>, "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onClickCapture">>;
}

interface Drag {
  id: number;
  x: number;
  y: number;
  lock: boolean;
  speed: number;
  lx: number;
  lt: number;
}
/** A turn under way, towards page `to`. `coming`: how it comes in; null when it isn't there to (the first, the last, one not drawn yet). */
interface Turn {
  side: 1 | -1;
  to: number;
  coming: Coming | null;
  /** From one page to the next: a page and the gap. */
  width: number;
  /** Where the window was, how tall the header was, and by how much it grows over the new page. */
  at: number;
  over: number;
  grows: number;
  x: number;
  sliding: boolean;
}

export function SwipePages({
  ref,
  count,
  index,
  onIndex,
  page,
  drawn,
  onWant,
  onTurning,
  over,
  still = false,
}: {
  ref?: Ref<PagesHandle>;
  count: number;
  index: number;
  onIndex: (i: number) => void;
  /** Page i, in an element of its own for as long as it's drawn. */
  page: (i: number) => ReactNode;
  /** Whether page i is drawn, for one that isn't the one on screen. */
  drawn: (i: number) => boolean;
  /** A thumb is on its way to one that isn't. */
  onWant: (i: number) => void;
  /** The page is on its way to i, and the thumb is off it. */
  onTurning?: (i: number) => void;
  over: RefObject<Over | null>;
  /** Less motion: a swipe changes the page, and nothing slides. */
  still?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  // What the gesture and the slides share between renders. `left`: the page just left and how far down it was, if it had been read.
  const live = useRef({ index, count, drag: null as Drag | null, turn: null as Turn | null, timer: 0, wait: 0, soon: 0, moved: false, press: null as (() => void) | null, left: null as { i: number; at: number } | null });

  const panes = () => [...(track.current?.querySelectorAll<HTMLElement>(":scope > * > [data-page]") ?? [])];
  const paneOf = (i: number) => panes().find((x) => x.dataset.page === String(i)) ?? null;
  const stand = (el: HTMLElement | null | undefined, x: number, y: number, ms: number) => {
    if (!el) return;
    el.style.transition = ms ? `transform ${ms}ms ${EASE}` : "none";
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };
  /** Every part back where it stands at rest. */
  const calm = () => {
    const l = live.current;
    for (const el of [over.current?.el, track.current]) if (el) el.style.transition = el.style.transform = "";
    if (track.current) track.current.style.minHeight = "";
    for (const el of panes()) el.style.transform = String(standAt(Number(el.dataset.page) - l.index)?.transform ?? "");
    over.current?.rest(EASE);
  };
  const rest = () => {
    const l = live.current;
    window.clearTimeout(l.timer);
    window.clearTimeout(l.wait);
    window.clearTimeout(l.soon);
    l.wait = 0;
    l.press?.();
    l.press = null;
    if (!l.turn) return;
    l.turn = null;
    calm();
    delete root.current?.dataset.turning;
    document.documentElement.style.overflowAnchor = "";
  };

  /** Off towards the page on that side: where it stands as it comes in, and what the header does about it. Everything's measured first, then written,
   *  and only what changes is: this is the one frame of a swipe with work in it. */
  const aim = (side: 1 | -1, kept: boolean) => {
    const l = live.current;
    const t = track.current!;
    const o = over.current;
    if (l.turn) calm();
    const to = l.index + side;
    const pane = to >= 0 && to < l.count ? paneOf(to) : null;
    const at = Math.max(0, window.scrollY);
    const box = t.getBoundingClientRect();
    const top = box.top + window.scrollY;
    const [tall, view] = [pane?.offsetHeight ?? 0, document.documentElement.clientHeight];
    const foot = (t.closest("main")?.getBoundingClientRect().bottom ?? box.bottom) - box.bottom;
    const { title, grows } = o?.begin(pane ? to : l.index) ?? { title: top, grows: 0 };
    const coming = pane && comingIn({ at, over: top, overNew: top + grows, title, left: kept && l.left?.i === to ? l.left.at : null, tall, foot, view });
    l.turn = { side, to, coming, width: box.width + GAP, at, over: top, grows, x: 0, sliding: false };
    root.current!.dataset.turning = "";
    if (coming?.down) pane!.style.transform = `translate3d(${side * l.turn.width}px, ${coming.down}px, 0)`;
    if (coming?.header === "comes") {
      // The window stays where it is, whether the header grows or shrinks.
      if (grows) document.documentElement.style.overflowAnchor = "none";
      if (grows < 0) t.style.minHeight = `${box.height - grows}px`;
      o?.become(to);
    }
    return l.turn;
  };
  /** The pages `x` px from rest, on the way to the one it's aimed at. */
  const put = (x: number, ms = 0) => {
    const l = live.current;
    const t = l.turn;
    if (!t) return;
    t.x = x;
    const o = over.current;
    const header = t.coming?.header;
    const up = t.coming ? t.at - t.coming.land : 0;
    const far = Math.min(1, Math.abs(x) / t.width);
    // Under a header that stays, the pages come down as it does, and by as much as its title is a line longer over the new one.
    stand(track.current, x, header === "stays" ? far * (up + t.grows) : header === "comes" ? -t.grows : 0, ms);
    if (header === "comes") stand(o?.el, t.side * t.width + x, up, ms);
    else if (header === "leaves") stand(o?.el, x, 0, ms);
    else {
      if (up) stand(o?.el, 0, far * up, ms);
      o?.place(l.index - x / t.width, ms, EASE);
    }
  };
  const slide = (speed = 0) => {
    const l = live.current;
    const t = l.turn;
    if (!t) return;
    t.sliding = true;
    const ms = slideMs(t.width - Math.abs(t.x), t.width, speed);
    put(-t.side * t.width, ms);
    window.clearTimeout(l.timer);
    l.timer = window.setTimeout(land, ms);
    // Once it's on its way (the slide is the phone's own work from here): what it needs to be the page on screen, and what comes after it.
    l.soon = window.setTimeout(() => {
      const pane = paneOf(t.to);
      if (pane) pane.inert = false;
      onTurning?.(t.to);
    }, 40);
  };
  const turnTo = (to: number) => {
    const had = paneOf(live.current.index)?.contains(document.activeElement);
    flushSync(() => onIndex(to));
    if (had) over.current?.focus();
  };
  /** The page that came in is the page now, put under itself with the window where it stood. */
  const land = () => {
    const l = live.current;
    const t = l.turn;
    if (!t?.coming) return rest();
    l.left = t.at >= t.over ? { i: l.index, at: t.at } : null;
    turnTo(t.to);
    rest();
    if (l.index === t.to) window.scrollTo(0, t.coming.land);
  };
  const back = () => {
    const l = live.current;
    if (!l.turn) return;
    put(0, BACK_MS);
    window.clearTimeout(l.timer);
    l.timer = window.setTimeout(rest, BACK_MS);
  };
  /** A finger or a tap on the way: a slide lands now, anything else is back in place. */
  const finish = () => (live.current.turn?.sliding ? land() : rest());
  /** To another page with nothing sliding: at its top, or no further down than you were where the title is still in view. */
  const change = (to: number, fade = false) => {
    finish();
    const l = live.current;
    const r = root.current;
    if (!r || to === l.index || to < 0 || to >= l.count) return;
    const at = window.scrollY;
    const land = track.current!.getBoundingClientRect().top > 0 ? Math.min(at, over.current?.begin(l.index).title ?? at) : 0;
    over.current?.rest(EASE);
    l.left = null;
    turnTo(to);
    if (land !== at) window.scrollTo(0, land);
    if (fade) r.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 160, easing: EASE });
  };
  const go = (to: number, kept = false) => {
    finish();
    const l = live.current;
    if (still || Math.abs(to - l.index) !== 1 || !paneOf(to)) return change(to);
    aim(to > l.index ? 1 : -1, kept);
    put(0);
    void track.current?.offsetWidth;
    slide();
  };

  /** Where the thumb has pulled it: the page follows, or gives a little when there's nothing to come. */
  const follow = (x: number, ms = 0) => {
    const l = live.current;
    const side = x < 0 ? 1 : -1;
    let t = l.turn;
    if (t?.side !== side) {
      t = aim(side, true);
      if (!t.coming && t.to >= 0 && t.to < l.count) onWant(t.to);
    }
    put(t.coming ? Math.max(-t.width, Math.min(t.width, x)) : give(x, t.width), ms);
  };
  const on: PagesHandle["on"] = {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      const l = live.current;
      if (!e.isPrimary) {
        // A second finger isn't a swipe.
        if (l.drag?.lock) back();
        l.drag = null;
        return;
      }
      finish();
      l.moved = false;
      l.drag = begins(e) ? { id: e.pointerId, x: e.clientX, y: e.clientY, lock: false, speed: 0, lx: e.clientX, lt: e.timeStamp } : null;
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const l = live.current;
      const d = l.drag;
      if (!d || e.pointerId !== d.id) return;
      const speed = (e.clientX - d.lx) / Math.max(1, e.timeStamp - d.lt);
      if (!d.lock) {
        // Decided once: a thumb that's reading is let go of for good.
        const way = wayOf(e.clientX - d.x, e.clientY - d.y);
        if (way === "down") l.drag = null;
        if (way !== "across") return;
        d.lock = l.moved = true;
        d.speed = speed;
        l.press = unpressed(e.target as Element);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
        // From here, so the page doesn't jump the few pixels it took to be sure.
        d.x = e.clientX;
      } else d.speed = d.speed * 0.3 + speed * 0.7;
      d.lx = e.clientX;
      d.lt = e.timeStamp;
      if (!still && d.lx !== d.x) follow(d.lx - d.x);
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const l = live.current;
      const d = l.drag;
      l.drag = null;
      if (!d?.lock) return;
      const speed = e.timeStamp - d.lt < 90 ? d.speed : 0;
      const way = turns(e.clientX - d.x, speed, track.current?.clientWidth ?? 1);
      const to = l.index + way;
      const there = way !== 0 && to >= 0 && to < l.count;
      if (still) return there ? change(to, true) : rest();
      const t = l.turn;
      if (!t) return rest();
      if (!there || t.side !== way) back();
      else if (t.coming) slide(Math.abs(speed));
      else l.wait = window.setTimeout(() => change(to), WAIT_MS);
    },
    onPointerCancel() {
      const l = live.current;
      if (l.drag?.lock) back();
      l.drag = null;
    },
    // A swipe isn't a tap on whatever it began on. (A key's press, or a screen reader's, is never one: it has no count of taps.)
    onClickCapture(e: MouseEvent<HTMLElement>) {
      if (!live.current.moved || !e.detail) return;
      live.current.moved = false;
      e.stopPropagation();
      e.preventDefault();
    },
  };
  useImperativeHandle(ref, () => ({ go, on }));

  useLayoutEffect(() => {
    const l = live.current;
    const moved = l.index !== index;
    l.index = index;
    l.count = count;
    // Turned from elsewhere (a link, how far you've got) with a turn under way: that one is off.
    if (moved && l.turn && l.turn.to !== index) rest();
    // The page a swipe is waiting for has been drawn: it comes in from where the thumb is, or let go.
    const t = l.turn;
    if (moved || !t || t.coming || !paneOf(t.to)) return;
    const x = t.x;
    if (l.drag?.lock) {
      aim(t.side, true);
      follow(l.drag.lx - l.drag.x, 120);
    } else if (l.wait) {
      window.clearTimeout(l.wait);
      l.wait = 0;
      aim(t.side, true);
      put(x);
      void track.current?.offsetWidth;
      slide();
    }
  });
  // Only the page on screen can be reached: it at once, one just drawn as it is, and the one just left when the phone has a moment.
  useLayoutEffect(() => {
    const left: HTMLElement[] = [];
    for (const el of panes()) {
      if (Number(el.dataset.page) === index) el.inert = false;
      else if (!el.inert && "met" in el.dataset) left.push(el);
      else el.inert = true;
      el.dataset.met = "";
    }
    if (!left.length) return;
    const timer = window.setTimeout(() => left.forEach((el) => (el.inert = true)), 400);
    return () => window.clearTimeout(timer);
  });
  useEffect(() => {
    const l = live.current;
    // Zoomed in, one finger moves the page about under the glass, both ways: that's the phone's.
    const v = window.visualViewport;
    const el = root.current;
    const zoom = () => void (el && v && (el.style.touchAction = v.scale > 1.01 ? "auto" : ""));
    v?.addEventListener("resize", zoom);
    return () => {
      v?.removeEventListener("resize", zoom);
      for (const t of [l.timer, l.wait, l.soon]) window.clearTimeout(t);
      document.documentElement.style.overflowAnchor = "";
    };
  }, []);

  // Two on either side: the next one that way may be drawn while the page is still sliding there.
  const shown = [index - 2, index - 1, index, index + 1, index + 2].filter((i) => i === index || (i >= 0 && i < count && drawn(i)));
  return (
    <div className="flow-root">
      {/* What isn't on screen is cut off here: at the sides, but as far up as the header goes and down to the page's own foot, since a page on its way in or
          out stands higher or lower than this one. So nothing needs cutting off, or letting out, as a turn begins. */}
      <div ref={root} data-swipe-pages {...on} className="pointer-events-none relative -mb-24 -mt-[480px] touch-pan-y touch-pinch-zoom overflow-clip pb-24 pt-[480px]">
        <div ref={track} className={`relative ${shown.length > 1 ? "will-change-transform" : ""}`}>
          {PLACES.map((place) => {
            const i = shown.find((x) => x % PLACES.length === place);
            return (
              <div key={place}>
                {i !== undefined && (
                  // (As tall as a phone's screen leaves it, so a swipe can begin under a short page's last line.)
                  <div key={i} data-page={i} aria-hidden={i !== index || undefined} style={standAt(i - index)} className="pointer-events-auto flow-root min-h-[calc(100svh-380px)]">
                    <OnScreen.Provider value={i === index}>{page(i)}</OnScreen.Provider>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** What a swipe began on isn't being pressed after all: it's the size it was. Returns how to give it back to a press. */
export function unpressed(on: Element): (() => void) | null {
  const el = on.closest<HTMLElement>(".nd-press");
  if (!el) return null;
  const was = el.style.transform;
  el.style.setProperty("transform", was || "none", "important");
  return () => (el.style.transform = was);
}

/** A swipe may begin here: by a finger, away from the sides of the screen, on nothing that moves sideways itself; never on a sheet over the page
 *  (its touches come through React from outside it), nor with the screen zoomed in. */
export function begins(e: PointerEvent<HTMLElement>): boolean {
  const el = e.target as Element;
  if (e.pointerType === "mouse" || e.clientX < EDGE || e.clientX > window.innerWidth - EDGE || !e.currentTarget.contains(el) || (window.visualViewport?.scale ?? 1) > 1.01) return false;
  for (let x: Element | null = el; x && x !== e.currentTarget; x = x.parentElement)
    if (x.matches("input, textarea, select, [role=slider]") || (x.scrollWidth > x.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(x).overflowX))) return false;
  return true;
}
