"use client";

// A thumb along the row of posters (row.tsx; docs/PLAN-hub.md, "The row under a thumb"). The show it's on has its poster first, in line with the words
// over it, and the row only ever rests like that. The user, 2026-12-23, of the row: "it's too easy to swipe way too fast in this area".
//
// Its scrolling is the browser's own, so a slow thumb has the row with it however busy the page is (a change of show is 40 to 80 ms of a slow phone's
// time), and each show it passes is tuned to. A quick thumb isn't left to it. One flick is one show, however hard, as on the picture (turn.ts), and
// that can't be asked of the browser: `snap-stop: always` counts from where the row is once a fling has run on for a few frames, which on a phone
// took a hard flick four or five shows on (Chrome 156). So as soon as the thumb is quick the row is held (it can't be scrolled, so there's no fling
// for its own glide to fight) and goes one on by itself. Kept down, the thumb takes it along a show at a time, none sooner than the picture has turned.
import { useEffect, useLayoutEffect, useState, type TouchEvent } from "react";
import { wayOf } from "../../ui/page-turn";

/** How long the picture takes to turn for a thumb on the row (turn.ts), and so the least there is between two shows of a quick one. */
export const ROW_MS = 240;
/** As quick as this, px a ms, it's a flick; slower, the row is under it. */
const QUICK = 0.5;
/** Slower than this it has stopped before letting go. */
const STILL = 0.05;
/** How far ahead letting go is taken for. */
const HEADING_MS = 60;
/** It's at rest this long after it last moved. */
const REST_MS = 180;
/** A fling that a held row gave nothing to is over by now. */
const FLING_MS = 100;
/** Heard of within this of one another, the thumb and the row are the one movement. */
const MOMENT_MS = 120;
/** With no move for as long as this the browser has the thumb down as stopped. */
const STOPPED_MS = 40;

const tilesOf = (row: HTMLElement) => [...row.querySelectorAll<HTMLElement>('[data-tile]:not([data-tile="finished"])')];
/** How far along the row stands for each show. Measured, never counted: what only the others watch stands a little apart. */
export const placesOf = (row: HTMLElement) => tilesOf(row).map((t, _, all) => t.offsetLeft - all[0].offsetLeft);

/** The show whose place is the nearest to `x`. */
export const nearest = (places: number[], x: number) => places.reduce((k, p, i) => (Math.abs(p - x) < Math.abs(places[k] - x) ? i : k), 0);

/** Where it stands part of the way from one show to the next (1.5: half way from the second to the third). */
export function along(places: number[], at: number): number {
  const i = Math.max(0, Math.min(places.length - 1, at));
  const k = Math.floor(i);
  return places[k] + ((places[k + 1] ?? places[k]) - places[k]) * (i - k);
}

/** How fast the thumb is going, px a ms, by where it was ([x, when], the latest last): over its last moment, since two moves a millisecond apart can
 *  say anything, or since the move before that, however long ago (a busy page hears of a whole flick at once). */
export function speedOf(went: [number, number][]): number {
  const [x, at] = went[went.length - 1];
  const from = went.find((w) => at - w[1] <= STOPPED_MS && at - w[1] >= 8) ?? went.findLast((w) => at - w[1] > STOPPED_MS);
  return from ? (x - from[0]) / (at - from[1]) : 0;
}

/** Let go by a slow thumb with the row at `x`, going `speed`: the show it was coming to, by how far it's been pulled. */
export const restsOn = (places: number[], x: number, speed: number) => nearest(places, x + speed * HEADING_MS);

/** Where a quick thumb has the row: caught at `from`, it went on to `to` by itself, and is there till the thumb has come as far too, or turns back.
 *  `x`: where it would be had it only ever gone with the thumb. */
export const asks = (from: number, to: number, x: number) => (to > from ? Math.max(x, to + Math.min(0, x - from)) : Math.min(x, to + Math.max(0, x - from)));

/** `ms` since it last went one on by itself: the show it's on now, under a quick thumb that has the row at `x`. One at a time, and each has its turn on
 *  the picture first. */
export function ticks(places: number[], on: number, x: number, ms: number): number {
  return ms < ROW_MS ? on : on + Math.sign(nearest(places, x) - on);
}

interface Finger {
  x: number;
  y: number;
  way: "across" | "down" | null;
  went: [number, number][];
  /** Where the row stood as it came down. */
  from: number;
  /** Quick: where it had the row when it was caught, and where the row went (`asks`). */
  caught: [number, number];
  /** It came down on a row that couldn't be scrolled yet. */
  stuck: boolean;
}
interface Given {
  row: HTMLElement | null;
  ids: string[];
  /** The one React is on. */
  i: number;
  onThumb: () => void;
  onShow: (id: string) => void;
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** What the row does: one for as long as it's up, outside React, which only tells it which show the page is on (`drew`). */
function engine() {
  let latest: Given = { row: null, ids: [], i: 0, onThumb: () => {}, onShow: () => {} };
  const l = {
    /** The show it's on or on its way to, and the last React said: React hears of a glide a moment after it. */
    on: 0,
    heard: -1,
    places: [] as number[],
    finger: null as Finger | null,
    /** Under a thumb or a wheel, until it's at rest. */
    busy: false,
    wheel: false,
    /** It's gliding by itself: where it is on the way says nothing of where a thumb is. */
    glides: false,
    held: false,
    /** When it last went one on by itself. */
    since: 0,
    /** When a slide last brought it to a show, and the one it was on a moment before that. */
    came: 0,
    was: 0,
    /** The shows it may be left on, where that isn't any of them. */
    open: "",
    tapped: false,
    /** React has been told of a show it may still be drawing. */
    told: false,
    rest: 0,
    tick: 0,
    free: 0,
    frame: 0,
    tell: 0,
  };

  /** Only these are open for the row to stop on: from the time a thumb lets go the browser has it, till the page has heard, and would go on to whichever
   *  is next. With neither, all of them. */
  const stops = (from?: number, to = from) => {
    const open = from === undefined ? "" : `${from} ${to}`;
    if (open === l.open) return;
    l.open = open;
    tilesOf(latest.row!).forEach((t, k) => (t.style.scrollSnapAlign = from === undefined || (k >= from && k <= to!) ? "" : "none"));
  };
  const glide = (k: number) => {
    const { row } = latest;
    l.glides = true;
    stops();
    if (!still()) return row!.scrollTo({ left: l.places[k], behavior: "smooth" });
    // Asked for less motion it's simply there: once more when it's held, for as far as the thumb took it meanwhile.
    const there = () => row!.scrollTo({ left: l.places[k], behavior: "auto" });
    there();
    requestAnimationFrame(() => window.setTimeout(() => l.on === k && there()));
  };
  const hold = () => {
    l.held = true;
    const { style } = latest.row!;
    style.overflowX = "hidden";
    // (Nor snapped, till it's at rest: that would be a second thing moving it.)
    style.scrollSnapType = "none";
  };
  /** It can be slid again: at once under the next thumb, and once there's no fling left. */
  const slides = () => {
    window.clearTimeout(l.free);
    if (latest.row) latest.row.style.overflowX = "";
  };
  /** On to that one, and React told once the glide's under way: what it draws would hold it up. */
  const goTo = (k: number) => {
    l.on = k;
    l.told = true;
    l.since = performance.now();
    glide(k);
    hush();
    l.frame = requestAnimationFrame(() => (l.tell = window.setTimeout(() => latest.onShow(latest.ids[l.on]))));
  };
  const hush = () => {
    cancelAnimationFrame(l.frame);
    window.clearTimeout(l.tell);
  };
  /** The thumb's kept down on a held row, which goes on after it. */
  const tick = (x: number) => {
    window.clearTimeout(l.tick);
    const to = ticks(l.places, l.on, x, performance.now() - l.since);
    if (to !== l.on) goTo(to);
    if (nearest(l.places, x) !== l.on) l.tick = window.setTimeout(() => tick(x), Math.max(16, ROW_MS - performance.now() + l.since));
  };
  /** A quick thumb: the row's held, and goes one on. Whether it was one. */
  const flicked = (f: Finger, gone = false) => {
    const speed = speedOf(f.went);
    const way = -Math.sign(speed);
    // One it has come to only now is this flick's own: a busy page can hear that the row has moved before it hears from the thumb.
    const to = way + (performance.now() - l.came < MOMENT_MS && Math.sign(l.on - l.was) === way ? l.was : l.on);
    // (Past the first or the last there's nothing to hold it for.)
    if (Math.abs(speed) < QUICK || !latest.ids[to]) return false;
    // It has moved under the thumb first: a browser with nothing of ours to scroll may take the swipe for its own (Back).
    if (!gone && !f.stuck && latest.row!.scrollLeft === f.from) return false;
    hold();
    goTo(to);
    f.caught = [f.from + f.x - f.went[f.went.length - 1][0], l.places[to]];
    return true;
  };
  const settle = () => {
    window.clearTimeout(l.rest);
    l.rest = window.setTimeout(rest, REST_MS);
  };
  /** At rest: the browser's again, and lined up with the show the page is on, whoever changed it meanwhile. */
  const rest = () => {
    const { row, i } = latest;
    if (!row) return;
    if (i !== l.on && l.told) {
      l.told = false;
      return settle();
    }
    slides();
    stops();
    row.style.scrollSnapType = "";
    l.busy = l.wheel = l.glides = l.held = false;
    l.on = i;
    l.places = placesOf(row);
    if (Math.abs(row.scrollLeft - l.places[i]) > 1) glide(i);
  };

  return {
    down(e: TouchEvent) {
      const row = latest.row!;
      for (const t of [l.rest, l.tick]) window.clearTimeout(t);
      l.finger = null;
      l.told = l.tapped = l.wheel = false;
      latest.onThumb();
      l.busy = true;
      const stuck = l.held;
      if (l.held) slides();
      l.held = false;
      l.places = placesOf(row);
      const [t, second] = [e.touches[0], e.touches[1]];
      if (second) return settle();
      const from = row.scrollLeft;
      l.finger = { x: t.clientX, y: t.clientY, way: null, went: [[t.clientX, e.timeStamp]], from, caught: [0, 0], stuck };
      // One either way, for a flick. (Not while it's still on its way somewhere: that might be closed to it, and it would jump.)
      if (Math.abs(from - l.places[l.on]) <= 1) stops(l.on - 1, l.on + 1);
    },
    move(e: TouchEvent) {
      const f = l.finger;
      if (!f) return;
      const { clientX: x, clientY: y } = e.touches[0];
      f.went = [...f.went.slice(-9), [x, e.timeStamp]];
      f.way ??= wayOf(x - f.x, y - f.y);
      if (f.way !== "across") return;
      if (l.held) return tick(asks(...f.caught, f.from + f.x - x));
      // Not one: the row's under the thumb now, wherever it was on its way to.
      if (!flicked(f)) l.glides = false;
    },
    up(e: TouchEvent) {
      const f = l.finger;
      l.finger = null;
      window.clearTimeout(l.tick);
      if (f?.way === "across" && !l.held && e.type === "touchend" && e.timeStamp - f.went[f.went.length - 1][1] < STOPPED_MS && !flicked(f, true)) {
        const speed = speedOf(f.went);
        // Stopped before it let go, or heard of late, the browser has it on its way there (`stops`): with two at it, it goes back and forth.
        if (Math.abs(speed) > STILL && performance.now() - e.timeStamp < STOPPED_MS) {
          const to = restsOn(l.places, latest.row!.scrollLeft, -speed);
          hold();
          if (to === l.on) glide(to);
          else goTo(to);
        }
      }
      if (l.held) l.free = window.setTimeout(slides, FLING_MS);
      settle();
    },
    /** A wheel, or two fingers on a trackpad: it goes as far as it's sent, and through every show on the way. */
    wheel() {
      if (!l.wheel) {
        latest.onThumb();
        l.places = placesOf(latest.row!);
      }
      l.busy = l.wheel = true;
      l.glides = l.told = l.tapped = false;
      if (l.held) slides();
      l.held = false;
      stops();
      settle();
    },
    scrolled() {
      if (!l.busy) return;
      if (!l.finger) settle();
      if (l.glides) return;
      const x = latest.row!.scrollLeft;
      const k = nearest(l.places, x);
      if (l.finger) {
        // (On a slant the browser may have it going across where we'd have said down.)
        l.finger.way = "across";
        if (flicked(l.finger)) return;
        // Where it's to come to rest, were it let go now; and once the thumb has stopped.
        const to = restsOn(l.places, x, -speedOf(l.finger.went));
        stops(to, to);
        window.clearTimeout(l.tick);
        l.tick = window.setTimeout(() => stops(k, k), STOPPED_MS);
      }
      if (k === l.on) return;
      const now = performance.now();
      if (now - l.came > MOMENT_MS) l.was = l.on;
      l.came = now;
      l.on = k;
      l.told = true;
      latest.onShow(latest.ids[k]);
    },
    /** A poster was tapped: the row goes where the page does, though the tap itself was a thumb on it. */
    tapped() {
      hush();
      l.tapped = true;
    },
    /** The show it's on, or on its way to. */
    on: () => latest.ids[l.on],
    // After each thing React draws. Another show, from outside the row (a tap, the fifth line, a key, a swipe of the picture): the row goes with it.
    drew(given: Given) {
      const first = !latest.row;
      latest = given;
      const { row, i } = given;
      if (!row || (i === l.heard && !first)) return;
      l.heard = i;
      // (With a thumb on it, once it's at rest.)
      if (l.busy && !l.tapped) return;
      l.tapped = false;
      l.on = i;
      l.places = placesOf(row);
      if (first) row.scrollLeft = l.places[i] ?? 0;
      else glide(i);
    },
    away() {
      hush();
      for (const t of [l.rest, l.tick, l.free]) window.clearTimeout(t);
    },
  };
}

/** `ids`: the row, in order. `i`: the one the page is on. `onShow`: a thumb has it on another. `onThumb`: one has come down on it. */
export function useSlide({ row, ...given }: Omit<Given, "row"> & { row: { current: HTMLElement | null } }) {
  const [slide] = useState(engine);
  useLayoutEffect(() => slide.drew({ ...given, row: row.current }));
  useEffect(() => slide.away, [slide]);
  return slide;
}
