"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

// A bar that's dragged to a place on it, with one mark that sticks (docs/design-round/watch-along-one-spec.md, "The slider"). The app's own, for anything from least to most: it says nothing about
// what it's for, so what the number means is its owner's to show, over the bar where a thumb doesn't cover it.
//
// The mark: coming to it, the thumb holds there (one light buzz) until the finger's gone HOLD further, then goes on from the mark and not from where the finger is, so there's no stretch beside it that can't
// be reached. Its words are under it, and a tap on them goes to it. Past it, the bar is drawn white up to the thumb: what's about to be opened.
// A finger slips as it lifts: where it was resting just before is what counts.
// The ends are in from the screen's edges (a phone's back swipe starts there), a drag from it never pulls the sheet it's in, and a drag the phone takes away puts it back.
// Underneath is the browser's own range: arrows a step, Page Up and Down six, Home and End, and a screen reader's own way of moving it, with `say` read out.

/** How much further a finger goes before the thumb lets go of the mark, and how near is at it, in px. */
const HOLD = 10;
const NEAR = 3;
/** The bar's ends, in from its box: with a sheet's own 16 that's 40 from the screen's edge, and the thumb's own edge at 25, out of a back swipe's way. */
const INSET = 24;

interface Drag { id: number; from: number; x: number; was: number; moved: boolean; jump: boolean; /** Where the thumb is, in px along the bar; past an end it can be off it. */ at: number; stuck: boolean; pull: number; armed: boolean; /** What it's last said it's at. */ sent: number; trail: { t: number; x: number; v: number }[] }

/** A finger's moved `dx`: the thumb with it, unless the mark has it. True when it's just come to the mark. */
export function dragBy(d: Pick<Drag, "at" | "stuck" | "pull" | "armed">, dx: number, mark: number | null): boolean {
  if (mark === null) return (d.at += dx), false;
  if (d.stuck) {
    d.pull += dx;
    if (Math.abs(d.pull) <= HOLD) return false;
    d.stuck = d.armed = false;
    d.at = mark + d.pull - Math.sign(d.pull) * HOLD;
    return false;
  }
  const to = d.at + dx, over = (d.at < mark && to >= mark) || (d.at > mark && to <= mark);
  if (over || (d.armed && Math.abs(to - mark) <= NEAR)) {
    d.pull = over ? to - mark : 0;
    d.stuck = Math.abs(d.pull) <= HOLD;
    d.at = d.stuck ? mark : mark + d.pull - Math.sign(d.pull) * HOLD;
    d.armed = false;
    return true;
  }
  d.at = to;
  if (Math.abs(to - mark) > NEAR + 2) d.armed = true;
  return false;
}
/** Where a finger was resting before it slipped, lifting: a quarter of a second ago till a tenth of one, all but still, and a pixel to ten from where it left. A slip's as slow as a tremble as it starts, so it's told by when
 *  and not by how fast. Null: what it shows is where it was. */
export function restedAt(trail: readonly { t: number; x: number; v: number }[], up: number): number | null {
  const last = trail.at(-1), from = trail.findLastIndex((y) => y.t <= up - 250);
  if (!last || from < 0) return null;
  const then = trail.slice(from).filter((y) => y.t <= up - 90), mid = [...then].sort((a, z) => a.x - z.x)[Math.floor(then.length / 2)];
  if (then.filter((y) => Math.abs(y.x - mid.x) > 1.5).length > then.length / 4) return null;
  const off = Math.abs(last.x - mid.x);
  return off >= 1 && off <= 10 ? mid.v : null;
}

export function Slider({ value, min = 0, max, step = 1, onChange, label, say, mark = null }: {
  value: number;
  min?: number;
  max: number;
  /** What it moves by. */
  step?: number;
  onChange: (v: number) => void;
  /** What it sets, for a screen reader, and a place on it in words. */
  label: string;
  say: (v: number) => string;
  /** The one place worth finding again. */
  mark?: { at: number; words: ReactNode } | null;
}) {
  const bar = useRef<HTMLSpanElement>(null);
  const drag = useRef<Drag | null>(null);
  const [held, setHeld] = useState(false);
  const part = (v: number) => (max > min ? Math.min(1, Math.max(0, (v - min) / (max - min))) : 0);
  const on = (v: number) => `calc(${INSET}px + (100% - ${INSET * 2}px) * ${part(v)})`;
  const snap = (v: number) => Math.min(max, Math.max(min, min + Math.round((v - min) / step) * step));
  const put = (v: number) => v !== value && onChange(v);
  // (In a drag, against what was last said and not what's drawn: a finger can lift before its last move's been drawn, and putting that back would look like nothing to do.)
  const send = (d: Drag, v: number) => {
    if (v === d.sent) return;
    d.sent = v;
    onChange(v);
  };

  const wide = () => bar.current?.getBoundingClientRect() ?? new DOMRect(0, 0, 1, 1);
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.pointerType === "mouse" && e.button !== 0) || drag.current) return;
    const r = wide(), at = part(value) * r.width;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.querySelector("input")?.focus({ preventScroll: true });
    drag.current = { id: e.pointerId, from: e.clientX, x: e.clientX, was: value, moved: false, jump: Math.abs(e.clientX - r.left - at) > 26, at, stuck: mark?.at === value, pull: 0, armed: mark?.at !== value, sent: value, trail: [{ t: e.timeStamp, x: e.clientX, v: value }] };
    setHeld(true);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id || (!d.moved && Math.abs(e.clientX - d.from) < 3)) return;
    const r = wide(), m = mark ? part(mark.at) * r.width : null;
    d.moved = true;
    // Begun away from the thumb: it comes to the finger first.
    if (d.jump) Object.assign(d, { jump: false, stuck: false, armed: true, at: d.from - r.left });
    if (dragBy(d, e.clientX - d.x, m))
      try {
        navigator.vibrate?.(8);
      } catch {}
    d.x = e.clientX;
    const v = d.stuck && mark ? mark.at : snap(min + (d.at / Math.max(1, r.width)) * (max - min));
    // (The last one before that is kept as well: a finger that's quite still says nothing.)
    d.trail = [...d.trail.slice(Math.max(0, d.trail.findLastIndex((x) => e.timeStamp - x.t >= 400))), { t: e.timeStamp, x: e.clientX, v }];
    send(d, v);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    setHeld(false);
    if (d.moved) {
      const v = restedAt(d.trail, e.timeStamp);
      if (v !== null) send(d, v);
    } else if (d.jump) {
      const r = wide(), x = e.clientX - r.left;
      put(mark && Math.abs(x - part(mark.at) * r.width) <= 12 ? mark.at : snap(min + (x / Math.max(1, r.width)) * (max - min)));
    }
  };
  const lost = () => {
    const d = drag.current;
    drag.current = null;
    setHeld(false);
    if (d) send(d, d.was);
  };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: step * 6, PageDown: -step * 6 }[e.key];
    if (by === undefined) return;
    e.preventDefault();
    put(Math.min(max, Math.max(min, value + by)));
  };
  const glide = held ? "" : "transition-[left,width] duration-200 ease-out motion-reduce:transition-none";
  const past = mark && value > mark.at ? mark.at : value;
  return (
    <div data-slider={label}>
      {/* (A touch here is the bar's: the sheet it's in never hears it.) */}
      <div data-slider-bar className="relative h-12 cursor-pointer touch-none select-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={lost} onTouchStart={(e) => e.stopPropagation()}>
        <input type="range" min={min} max={max} step={step} value={Math.min(max, min + Math.round((value - min) / step) * step)} aria-label={label} aria-valuetext={say(value)} onChange={(e) => put(Number(e.target.value))} onKeyDown={keys} className="peer pointer-events-none absolute inset-y-0 m-0 opacity-0" style={{ left: INSET, width: `calc(100% - ${INSET * 2}px)` }} />
        <span ref={bar} aria-hidden className="absolute top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-[3px] bg-edge/35" style={{ left: INSET, right: INSET }}>
          <i className={`absolute inset-y-0 left-0 bg-edge ${glide}`} style={{ width: `${part(past) * 100}%` }} />
          {mark && value > mark.at && <i data-slider-past className={`absolute inset-y-0 bg-foreground ${glide}`} style={{ left: `${part(mark.at) * 100}%`, width: `${(part(value) - part(mark.at)) * 100}%` }} />}
        </span>
        {mark && <i aria-hidden className="absolute bottom-0 top-[11px] w-[3px] -translate-x-1/2 rounded-[1px] bg-foreground" style={{ left: on(mark.at) }} />}
        <i data-slider-thumb aria-hidden className={`absolute top-1/2 size-[30px] -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-card bg-foreground shadow-[0_0_0_1.5px_var(--foreground)] peer-focus-visible:shadow-[0_0_0_4px_var(--foreground)] ${glide}`} style={{ left: on(value) }} />
      </div>
      {mark && (
        <div className="relative h-9" style={{ marginInline: INSET }}>
          <button type="button" data-slider-mark onClick={() => put(mark.at)} className="nd-press absolute top-0 flex h-11 items-start rounded-[3px] focus-visible:outline-2 focus-visible:outline-foreground" style={{ left: `${part(mark.at) * 100}%`, transform: `translateX(-${part(mark.at) * 100}%)` }}>
            <span className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[3px] bg-secondary px-2.5 text-body-small font-bold">{mark.words}</span>
          </button>
        </div>
      )}
    </div>
  );
}
