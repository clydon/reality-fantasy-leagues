"use client";

// From one channel to the next (docs/PLAN-hub.md, "The swipe"): a thumb across the page above the row takes the show with it, and a tap on a poster
// makes the same journey. Not a slide changing: the cut-outs have depth, so each part goes at its own speed. The name goes with the thumb, the
// person ahead of it, what's behind them hardly at all; the pictures and their light blend; the line, the faces and the bar go with the name, one show's
// giving way to the next's, so a thumb at rest half way still has something to read; the row's lit edge goes along with it.
//
// What a thumb means, and when letting go turns it, is every pager's here (ui/page-turn.ts). This can't be one of those (ui/swipe-pages.tsx): there,
// a page is one thing that moves. It keeps their rule, though: nothing here may cost a frame under a thumb, so what's written on the way is only ever a
// transform or an opacity, on the few elements that hold a part, each already on a layer of its own; never a class, a variable or anything React
// draws. The one either side is drawn before it's wanted (channels.tsx), and React hears of a turn once it has landed.
//
// Everything is a channel's distance from the middle, `u`: 0 on screen, 1 the next one, waiting off to the right, -1 the one before.
import { useEffect, useLayoutEffect, useState, type MouseEvent, type PointerEvent, type RefObject } from "react";
import { give, slideMs, wayOf } from "../../ui/page-turn";
import { begins, unpressed } from "../../ui/swipe-pages";

/** How far each part goes for a page's width: the nearer, the further. */
const NEAR = 1.2;
const FAR = 0.2;
/** How much of the words is left as they go off the page's side: they give way, and are never gone while any of them is on it. */
const FAINT = 0.35;
/** How far ahead a flick is taken for (page-turn.ts turns). */
const HEADING_MS = 400;
const BACK_MS = 320;
/** A tap on a poster, and a thumb along the row, which is on to the next one before a longer one would be over. */
const TAP_MS = 460;
const ROW_MS = 240;

/** The house curve, and where along it a slide is (to be caught there). */
const CURVE = [0.16, 1, 0.3, 1] as const;
const EASE = `cubic-bezier(${CURVE.join(", ")})`;
export function eased(p: number): number {
  const [x1, y1, x2, y2] = CURVE;
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s ** 2 * (1 - s) + s ** 3;
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (at(x1, x2, mid) < p) lo = mid;
    else hi = mid;
  }
  return p <= 0 ? 0 : p >= 1 ? 1 : at(y1, y2, (lo + hi) / 2);
}

type Pose = { transform?: string; opacity?: number };
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const across = (px: number) => `translate3d(${px.toFixed(2)}px, 0, 0)`;

/** Where each part of a channel stands at `u` on a page `w` wide. `over`: it's coming in over the one that was there, which stays whole under it: two
 *  pictures at half would let the dark behind them through. */
export function poseAt(part: Part, u: number, w: number, over: boolean, lit: boolean): Pose {
  const off = Math.min(1, Math.abs(u));
  switch (part) {
    case "far":
      return { transform: across(u * w * FAR), opacity: over ? 1 - off : off >= 1 ? 0 : 1 };
    // One with nothing to stand in front of it doesn't move, only blends (a poster, a team's colours: there's no more of them past the screen's edge).
    case "flat":
      return { opacity: over ? 1 - off : off >= 1 ? 0 : 1 };
    case "near":
      return { transform: across(u * w * NEAR), opacity: off >= 1 ? 0 : 1 };
    case "name":
      return { transform: across(u * w), opacity: off >= 1 ? 0 : 1 };
    case "light":
      return { opacity: 1 - off };
    case "words":
      return { transform: across(u * w), opacity: off >= 1 ? 0 : 1 - (1 - FAINT) * off };
    case "body":
      return { transform: `translate3d(0, ${(-7 * (1 - off)).toFixed(2)}px, 0)` };
    case "edge":
      return { opacity: 1 - off };
    case "dim":
      return { opacity: lit ? 0 : 0.52 * off };
  }
}
const PARTS = ["far", "flat", "near", "name", "light", "words", "body", "edge", "dim"] as const;
export type Part = (typeof PARTS)[number];

/** Letting go at `x` px (under 0: on the way to the next one) with the finger at `speed` px a ms, having gone `went` px since it came down: on to the
 *  next (1), the one before (-1), or back to this one (0). One at most, however fast. `on`: the way it was already sliding when it was caught (-1 to
 *  the next, 1 to the one before, 0 it wasn't): only a second flick the same way goes past the one it was coming to rest on. */
export function letGo(x: number, speed: number, went: number, w: number, on: number): 1 | 0 | -1 {
  const to = x + speed * HEADING_MS;
  // Not far enough, a slip of the thumb, or pulled back at the last moment: it stays.
  if (Math.abs(to) < w / 2 || Math.abs(went) < 12 || Math.sign(to) !== Math.sign(went)) return 0;
  if (x && Math.sign(x) !== Math.sign(to) && Math.sign(to) !== on) return 0;
  return to < 0 ? 1 : -1;
}

interface Drag {
  id: number;
  x: number;
  y: number;
  /** Where the page stood as it came down. */
  from: number;
  lock: boolean;
  speed: number;
  lx: number;
  lt: number;
  went: number;
  /** The way it was sliding when this caught it. */
  on: number;
}
interface Actor {
  id: string;
  /** Its place beside the one in the middle: -1, 0 or 1. */
  slot: -1 | 0 | 1;
  parts: { el: HTMLElement; part: Part }[];
  lit: boolean;
}

export interface Turner {
  on: {
    onPointerDown: (e: PointerEvent<HTMLElement>) => void;
    onPointerMove: (e: PointerEvent<HTMLElement>) => void;
    onPointerUp: (e: PointerEvent<HTMLElement>) => void;
    onPointerCancel: () => void;
    onClickCapture: (e: MouseEvent<HTMLElement>) => void;
  };
  /** The next one leans in and goes back: there's more that way. */
  lean: () => void;
}

interface Given {
  stage: HTMLElement | null;
  ids: string[];
  id: string | undefined;
  quick: () => boolean;
  onTurn: (id: string) => void;
  onHeading: (id: string) => void;
  still: () => boolean;
}

/** What turns the page: one for as long as the page is up, outside React, which only tells it what's been drawn (`drew`). */
function engine() {
  let latest: Given = { stage: null, ids: [], id: undefined, quick: () => false, onTurn: () => {}, onHeading: () => {}, still: () => false };
  const l = {
    base: null as string | null,
    /** Who's beside it, when that isn't who's next in the row (a tap further along). */
    aside: null as { id: string; slot: -1 | 1 } | null,
    x: 0,
    w: 390,
    actors: null as Actor[] | null,
    drag: null as Drag | null,
    /** A slide under way. */
    run: null as { from: number; to: number; at: number; ms: number; anims: Animation[] } | null,
    timer: 0,
    soon: 0,
    moved: false,
    press: null as (() => void) | null,
    /** The middle is another's, by a thumb, and React hasn't heard yet. */
    ours: false,
    /** How far the row scrolls. */
    room: 0,
  };

  const root = () => latest.stage;
  const partsOf = (id: string): Actor["parts"] =>
    [...(root()?.querySelectorAll<HTMLElement>(`[data-of="${CSS.escape(id)}"]`) ?? [])].flatMap((el) => (PARTS.includes(el.dataset.part as Part) ? [{ el, part: el.dataset.part as Part }] : []));
  const drawn = (id: string) => !!root()?.querySelector(`[data-part="words"][data-of="${CSS.escape(id)}"]`);
  const beside = (slot: -1 | 1) => {
    if (l.aside) return l.aside.slot === slot ? l.aside.id : null;
    const all = latest.ids;
    return all[all.indexOf(l.base ?? "") + slot] ?? null;
  };
  const actor = (id: string, slot: Actor["slot"]): Actor => ({ id, slot, parts: partsOf(id), lit: !!root()?.querySelector<HTMLElement>(`[data-tile="${CSS.escape(id)}"][data-lit]`) });
  /** Everyone in it, looked up once a turn. */
  const cast = () =>
    (l.actors ??= ([0, -1, 1] as const).flatMap((slot) => {
      const id = slot ? beside(slot) : l.base;
      return id && drawn(id) ? [actor(id, slot)] : [];
    }));
  const has = (slot: -1 | 1) => cast().some((a) => a.slot === slot);
  /** What each was last given: most parts stand still for most of a turn, and one written again costs as much as one that moved. */
  const given = new WeakMap<HTMLElement, Pose>();
  const write = (el: HTMLElement, p: Pose) => {
    const was = given.get(el);
    if (p.transform !== was?.transform && p.transform !== undefined) el.style.transform = p.transform;
    if (p.opacity !== was?.opacity && p.opacity !== undefined) el.style.opacity = String(p.opacity);
    given.set(el, p);
  };
  const row = () => root()?.querySelector<HTMLElement>("[data-row]") ?? null;
  /** Where the row stands when the middle of the page is `u` along from this one. */
  const rowAt = (x: number) => {
    const el = row();
    const all = latest.ids;
    const i = all.indexOf(l.base ?? "");
    if (!el || i < 0 || all.length < 2 || l.aside) return null;
    return (clamp((i - x / l.w) / (all.length - 1)) * l.room) || 0;
  };
  /** Every part where it stands with the page `x` px from rest. (The row's own scrolling waits for the thumb to let go: moved with it, it cost
   *  every frame a third more; its lit edge goes along.) */
  const put = (x: number) => {
    l.x = x;
    for (const a of cast()) {
      const u = a.slot + x / l.w;
      for (const { el, part } of a.parts) write(el, poseAt(part, u, l.w, a.slot !== 0, a.lit));
    }
  };
  const halt = () => {
    window.clearTimeout(l.timer);
    window.clearTimeout(l.soon);
    for (const a of l.run?.anims ?? []) a.cancel();
    l.run = null;
  };
  /** At rest: the one in the middle whole, any other drawn beside it out of sight and still. */
  const settle = () => {
    halt();
    l.actors = null;
    l.aside = null;
    l.x = 0;
    const r = root();
    if (!r) return;
    for (const el of r.querySelectorAll<HTMLElement>("[data-part][data-of]")) {
      const part = el.dataset.part as Part;
      const mine = el.dataset.of === l.base;
      const lit = part === "dim" && !!el.closest("[data-lit]");
      write(el, poseAt(part, mine ? 0 : 1, l.w, false, lit));
      if (part === "far" || part === "flat") el.parentElement!.style.zIndex = mine ? "1" : "";
    }
    delete r.dataset.turning;
  };
  /** Who comes in stands over who's there. */
  const raise = () => {
    // Everything that's read of the page is read here, once a turn, before anything's written.
    const r = row();
    l.w = root()?.clientWidth || 390;
    l.room = r ? r.scrollWidth - r.clientWidth : 0;
    for (const a of cast()) for (const { el, part } of a.parts) if (part === "far" || part === "flat") el.parentElement!.style.zIndex = a.slot ? "2" : "1";
    if (root()) root()!.dataset.turning = "";
  };
  /** From where it stands to `to` px, by itself; then `done`. */
  const slide = (to: number, ms: number, done: () => void) => {
    const from = l.x;
    halt();
    // (First: asked for once everything's been written, it has the browser lay the page out there and then.)
    const at = rowAt(to);
    if (at != null) row()?.scrollTo({ left: at, behavior: "smooth" });
    const anims: Animation[] = [];
    for (const a of cast()) {
      const [u0, u1] = [a.slot + from / l.w, a.slot + to / l.w];
      if (Math.min(Math.abs(u0), Math.abs(u1)) >= 1 && u0 * u1 > 0) continue;
      for (const { el, part } of a.parts) {
        const [p0, p1] = [u0, u1].map((u) => poseAt(part, u, l.w, a.slot !== 0, a.lit));
        if (p0.transform === p1.transform && p0.opacity === p1.opacity) continue;
        const frames = [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => ({ ...poseAt(part, u0 + (u1 - u0) * k, l.w, a.slot !== 0, a.lit), offset: k }) as Keyframe);
        anims.push(el.animate(frames, { duration: ms, easing: EASE }));
        write(el, p1);
      }
    }
    l.run = { from, to, at: performance.now(), ms, anims };
    l.x = to;
    l.timer = window.setTimeout(done, ms);
  };
  /** On to the one on that side. */
  const on = (slot: -1 | 1, ms: number) => {
    const to = beside(slot)!;
    slide(-slot * l.w, ms, () => land(slot));
    l.soon = window.setTimeout(() => latest.onHeading(to), 60);
  };
  /** Come to rest, and React's told whose it is. */
  const rest = () => {
    settle();
    l.ours = !!l.base && l.base !== latest.id;
    if (l.ours) latest.onTurn(l.base!);
  };
  const land = (slot: -1 | 1) => {
    l.base = beside(slot);
    rest();
  };
  /** Back to its place; caught so late it's there already, it only comes to rest. */
  const back = () => (l.x ? slide(0, BACK_MS, rest) : rest());
  /** A finger on it on the way: it stops where it is. Past half way it's the next one's already, so a second flick goes on from there. Its answer:
   *  the way it was going, or null when nothing was. */
  const caught = () => {
    const r = l.run;
    if (!r) return null;
    const way = Math.sign(r.to - r.from);
    const x = r.from + (r.to - r.from) * eased((performance.now() - r.at) / r.ms);
    halt();
    const slot = x < -l.w / 2 ? 1 : x > l.w / 2 ? -1 : 0;
    if (slot && !l.aside) {
      l.base = beside(slot);
      l.ours = true;
      l.actors = null;
      for (const el of root()!.querySelectorAll<HTMLElement>("[data-part][data-of]")) write(el, poseAt(el.dataset.part as Part, 1, l.w, false, !!el.closest("[data-lit]")));
      raise();
      put(x + slot * l.w);
    } else put(x);
    return way;
  };

  const turner = {
    /** From the one it's on to `to`, wherever that is in the row. */
    travel: (to: string, ms: number) => {
      const all = latest.ids;
      // One still on its way is there: a thumb along the row is on to the next before each has landed.
      if (l.run && Math.abs(l.run.to) > l.w * 0.9) l.base = beside(l.run.to < 0 ? 1 : -1) ?? l.base;
      settle();
      if (l.base === to) return;
      l.aside = { id: to, slot: all.indexOf(to) > all.indexOf(l.base ?? "") ? 1 : -1 };
      raise();
      const slot = l.aside.slot;
      put(0);
      slide(-slot * l.w, ms, () => {
        l.base = to;
        settle();
      });
    },
    lean: () => {
      if (l.run || l.drag || !has(1)) return;
      raise();
      put(0);
      slide(-0.13 * l.w, 520, () => slide(0, 620, settle));
    },
    on: {
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (!e.isPrimary) {
          // A second finger isn't a swipe.
          if (root()?.dataset.turning != null) back();
          l.drag = null;
          return;
        }
        l.moved = false;
        l.drag = null;
        if (latest.ids.length < 2 || !begins(e) || (e.target as Element).closest("[data-row]")) return;
        const held = caught();
        l.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: held == null ? 0 : l.x, lock: false, speed: 0, lx: e.clientX, lt: e.timeStamp, went: 0, on: held ?? 0 };
        // (A tap on the way is a tap on nothing: it was for what's leaving.)
        if (held != null) l.moved = true;
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        const d = l.drag;
        if (!d || e.pointerId !== d.id) return;
        const speed = (e.clientX - d.lx) / Math.max(1, e.timeStamp - d.lt);
        if (!d.lock) {
          const way = wayOf(e.clientX - d.x, e.clientY - d.y);
          if (way === "down") {
            l.drag = null;
            if (l.actors) back();
            return;
          }
          if (way !== "across") return;
          d.lock = l.moved = true;
          d.speed = speed;
          l.press = unpressed(e.target as Element);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
          d.x = e.clientX;
          if (!latest.still() && !l.actors) raise();
        } else d.speed = d.speed * 0.3 + speed * 0.7;
        d.lx = e.clientX;
        d.lt = e.timeStamp;
        d.went = e.clientX - d.x;
        if (latest.still()) return;
        const x = Math.max(-l.w, Math.min(l.w, d.from + d.went));
        // The first and the last give a little.
        put(x && !has(x < 0 ? 1 : -1) ? give(x, l.w) : x);
      },
      onPointerUp(e: PointerEvent<HTMLElement>) {
        const d = l.drag;
        l.drag = null;
        l.press?.();
        l.press = null;
        if (!d) return;
        if (!d.lock) return void (l.actors && (Math.abs(l.x) > l.w / 2 && has(l.x < 0 ? 1 : -1) ? on(l.x < 0 ? 1 : -1, BACK_MS) : back()));
        const speed = e.timeStamp - d.lt < 90 ? d.speed : 0;
        const slot = letGo(latest.still() ? d.went : l.x, speed, d.went, l.w, d.on);
        const to = slot ? beside(slot) : null;
        if (latest.still()) return void (to && latest.onTurn(to));
        if (slot && to && has(slot)) on(slot, slideMs(Math.abs(-slot * l.w - l.x), l.w, Math.abs(speed)));
        else {
          back();
          // One that isn't drawn yet is gone to as a tap goes.
          if (to && !has(slot as 1 | -1)) latest.onTurn(to);
        }
      },
      onPointerCancel() {
        const was = l.drag;
        l.drag = null;
        l.press?.();
        l.press = null;
        if (was && l.actors) back();
      },
      // A swipe isn't a tap on whatever it began on. (A key's press, or a screen reader's, is never one: it has no count of taps.)
      onClickCapture(e: MouseEvent<HTMLElement>) {
        if (!l.moved || !e.detail || (e.target as Element).closest("[data-row]")) return;
        l.moved = false;
        e.stopPropagation();
        e.preventDefault();
      },
    },
  };
  return {
    ...turner,
    // After each thing React draws: a new one beside is put out of sight before it's painted, and one gone to from outside (a poster, the fifth line, a
    // key) makes its journey, as soon as it's there to.
    drew: (given: Given) => {
      latest = given;
      const { ids, id, quick, still } = given;
      if (!id) return;
      if (l.base == null || (l.base !== id && !ids.includes(l.base))) {
        l.base = id;
        return settle();
      }
      if (l.base === id) l.ours = false;
      // A thumb's on it, or it has turned and this is from before React heard.
      if (l.drag || l.ours) return;
      if (l.base === id) {
        // (Left alone while it slides: only what's just been drawn is put away.)
        if (!l.run && !l.x) return settle();
        l.actors = l.run ? l.actors : null;
        for (const el of root()?.querySelectorAll<HTMLElement>("[data-part][data-of]:not([style*='opacity']):not([style*='transform'])") ?? []) if (el.dataset.of !== l.base) write(el, { opacity: 0 });
        return;
      }
      // Its own slide is on its way there: it lands by itself.
      if (l.aside?.id === id) return;
      if (!drawn(id)) return;
      if (still()) {
        l.base = id;
        settle();
        for (const el of root()?.querySelectorAll<HTMLElement>(`[data-of="${CSS.escape(id)}"]:is([data-part=words], [data-part=far], [data-part=flat])`) ?? []) el.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 180, easing: "ease" });
        return;
      }
      turner.travel(id, quick() ? ROW_MS : TAP_MS);
    },
    away: () => {
      window.clearTimeout(l.timer);
      window.clearTimeout(l.soon);
    },
  };
}

/**
 * `ids`: the row, in order. `id`: the one React is on. `onTurn`: it landed on another. `onHeading`: it's on its way to one, off the thumb: what comes
 * after it may be drawn. `quick`: the last change came from a thumb along the row.
 */
export function useTurn({ stage, ...given }: Omit<Given, "stage"> & { stage: RefObject<HTMLElement | null> }): Turner {
  const [turner] = useState(engine);
  useLayoutEffect(() => turner.drew({ ...given, stage: stage.current }));
  useEffect(() => turner.away, [turner]);
  return turner;
}
