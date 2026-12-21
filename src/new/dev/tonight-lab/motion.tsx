"use client";

// Tonight in motion (the motion-design pass on the Tonight lab, 2026-12-21; notes in docs/design-round/tonight-motion/): the motion the
// couch (A) and the cover (C) share, on the app's own animation package (motion/react's `m`, under the root's LazyMotion).
//
// One personality, a broadcast package's: the motion-design skill's Energetic archetype (bold, an event, snaps from the edge) held to
// the house's no bounce (DESIGN.md, Motion): graphics wipe in on the forward lean, decelerate hard and land dead still. Its three
// constants: the signature curve (the house ease-out, the skill's ease-out-expo family), three durations and the rise out of a mask.
//
// When it plays: only when Tonight has news for you since you last looked (a new mark, a new stage, someone on the couch moved); the
// 100th look paints settled, as DESIGN.md's "nothing plays on first paint" asks of every ordinary paint. Under reduced motion, nothing
// moves: one short fade, end states shown. Nothing here waits on a tap: every control is in place and live from the first frame.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { m, useReducedMotion } from "@/components/motion";

/** The signature curve (80% of the motion): fast out, a long soft landing, no overshoot. */
export const EASE = [0.16, 1, 0.3, 1] as const;
/** On-screen change (the drain, the bloom): smooth both ends. */
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;
/** Three durations (mobile, the skill's 0.8x already applied), and the one slow beat for the news. */
export const T = { quick: 0.16, standard: 0.28, slow: 0.48, news: 0.9 } as const;
/** Stagger: the skill's standard cascade less 30% for a phone; a micro cascade for ticks and rows. */
export const STEP = { standard: 0.06, micro: 0.03 } as const;

/** How Tonight paints this time: "news" (the choreography), "settled" (no motion: nothing changed), "reduced" (a fade only). */
export type Look = "news" | "settled" | "reduced";

interface LookState {
  look: Look;
  /** Inside a direction the motion pass chose (A, C): the pager's swipe motion plays whatever the first paint did. */
  active: boolean;
  /** The viewer asked for less motion. */
  reduced: boolean;
  /** Your mark the last time you looked (the answer line rolls from it); null on a first look. */
  priorMark: number | null;
  /** Each couch member's mark the last time you looked (their faces ride from it). */
  priorPeople: Record<string, number | null>;
}

const LookContext = createContext<LookState>({ look: "settled", active: false, reduced: false, priorMark: null, priorPeople: {} });
export const useLook = () => useContext(LookContext);

/**
 * Decides the look from what you saw last time (kept on the device: a per-viewer convenience, never needed for the page to read
 * right). `?replay=1` plays it as if you'd last looked one episode ago (the recordings), `?look=settled` paints it settled.
 */
export function LookProvider({ id, mark, stage, people, children }: { id: string; mark: number; stage: string; people: Record<string, number | null>; children: ReactNode }) {
  const reduced = useReducedMotion();
  const [state, setState] = useState<LookState | null>(null);
  const latest = useRef(people);
  useLayoutEffect(() => {
    latest.current = people;
  });
  // Decided once a look (your mark and the stage), before the first paint, so a settled look never flashes a hidden frame; the couch's
  // marks arriving a moment later don't decide it again.
  useLayoutEffect(() => {
    const people = latest.current;
    const q = new URLSearchParams(location.search);
    const key = `gys-lab-look:${id}`;
    let prior: { mark: number; stage: string; people: Record<string, number | null> } | null = null;
    try {
      prior = JSON.parse(localStorage.getItem(key) ?? "null");
    } catch {
      prior = null;
    }
    if (q.get("replay") === "1") {
      const back = (n: number | null) => (n == null ? null : Math.max(0, n - 1));
      prior = { mark: stage === "pre" ? mark : back(mark)!, stage: "", people: Object.fromEntries(Object.entries(people).map(([k, v]) => [k, back(v)])) };
    }
    const changed = !prior || prior.mark !== mark || prior.stage !== stage || Object.entries(people).some(([k, v]) => prior!.people?.[k] !== v);
    const look: Look = q.get("look") === "settled" || !changed ? "settled" : reduced ? "reduced" : "news";
    setState({ look, active: true, reduced: !!reduced, priorMark: prior?.mark ?? null, priorPeople: prior?.people ?? {} });
  }, [id, mark, stage, reduced]);
  useEffect(() => {
    if (!state) return;
    try {
      localStorage.setItem(`gys-lab-look:${id}`, JSON.stringify({ mark, stage, people }));
    } catch {
      // Private window or blocked storage: the next look plays again, which is all that's lost.
    }
  }, [state, id, mark, stage, people]);
  if (!state) return null;
  return <LookContext.Provider value={state}>{children}</LookContext.Provider>;
}

/** Arrives from a small offset on the signature curve (a lower third's entrance); reduced: a fade; settled: in place. */
export function Enter({ children, delay = 0, x = 0, y = 0, duration = T.standard, className, style, as = "div" }: { children: ReactNode; delay?: number; x?: number; y?: number; duration?: number; className?: string; style?: React.CSSProperties; as?: "div" | "span" | "li" }) {
  const { look } = useLook();
  const M = m[as];
  if (look === "settled")
    return (
      <M className={className} style={style}>
        {children}
      </M>
    );
  if (look === "reduced")
    return (
      <M className={className} style={style} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: T.quick, delay: Math.min(delay, 0.12) / 2 }}>
        {children}
      </M>
    );
  return (
    <M className={className} style={style} initial={{ opacity: 0, x, y }} animate={{ opacity: 1, x: 0, y: 0 }} transition={{ duration, delay, ease: EASE }}>
      {children}
    </M>
  );
}

/**
 * A line of display type rising out of its own baseline (the broadcast title's reveal): the line is masked at its box, so the type
 * travels only its own height (the 1/3 rule) and never crosses what's above it. The mask's padding keeps the italic's lean and the
 * caps' shoulders whole.
 */
export function Rise({ children, delay = 0, className = "", duration = T.slow }: { children: ReactNode; delay?: number; className?: string; duration?: number }) {
  const { look } = useLook();
  if (look === "settled") return <span className={`block ${className}`}>{children}</span>;
  return (
    <span className={`-mb-[.12em] -mr-[.2em] block overflow-hidden pb-[.12em] pr-[.2em] ${className}`}>
      {look === "reduced" ? (
        <m.span className="block" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: T.quick }}>
          {children}
        </m.span>
      ) : (
        <m.span className="block" initial={{ y: "108%" }} animate={{ y: 0 }} transition={{ duration, delay, ease: EASE }}>
          {children}
        </m.span>
      )}
    </span>
  );
}

/**
 * A number rolling up from what it was to what it is (the house's count-roll, one step a beat): "You've watched Episode 7" turning to
 * 8 says you moved, not only where you are. Only on news; at most six steps (a long gap starts six back).
 */
export function Roll({ from, to, delay = 0, lh = 1.3 }: { from: number | null; to: number; delay?: number; lh?: number }) {
  const { look } = useLook();
  if (look !== "news" || from == null || from >= to) return <>{to}</>;
  const steps = Array.from({ length: Math.min(6, to - from) + 1 }, (_, i) => to - Math.min(6, to - from) + i);
  return (
    <span className="relative inline-block overflow-hidden align-bottom" style={{ height: `${lh}em`, lineHeight: `${lh}em` }}>
      {/* Read as the number it is; the column is what rolls. */}
      <span className="sr-only">{to}</span>
      <m.span aria-hidden className="flex flex-col" initial={{ y: 0 }} animate={{ y: `-${((steps.length - 1) / steps.length) * 100}%` }} transition={{ duration: T.standard + 0.06 * (steps.length - 1), delay, ease: EASE }}>
        {steps.map((k) => (
          <span key={k} style={{ height: `${lh}em` }}>
            {k}
          </span>
        ))}
      </m.span>
    </span>
  );
}

/** A value that changes while you look (the countdown's minutes): the new one rolls up over the old. Never on the first paint. */
export function Ticker({ value, className = "" }: { value: string; className?: string }) {
  const { look } = useLook();
  // The value it painted with doesn't roll in; every later one does.
  const [painted] = useState(value);
  return (
    <span className={`relative inline-block overflow-hidden align-bottom ${className}`}>
      <m.span key={value} className="block" initial={value === painted || look !== "news" ? false : { y: "70%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: T.standard, ease: EASE }}>
        {value}
      </m.span>
    </span>
  );
}

/**
 * A photo whose colour drains (who left: the weight of a departure, slow and smooth) or blooms (the winner: colour arriving). Two
 * layers, the greyed photo under the full one, and only the top layer's opacity moves. `to` is where the colour settles.
 */
export function ColourShift({ src, mode, delay = 0, className = "", imgClassName = "", greyClassName = "", to }: { src: string; mode: "drain" | "bloom"; delay?: number; className?: string; imgClassName?: string; greyClassName?: string; to?: number }) {
  const { look } = useLook();
  const end = to ?? (mode === "drain" ? 0.22 : 1);
  const start = mode === "drain" ? 1 : 0;
  return (
    <span className={`block ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the cast's own photos */}
      <img src={src} alt="" className={`absolute inset-0 size-full object-cover grayscale ${imgClassName} ${greyClassName}`} />
      <m.img
        src={src}
        alt=""
        className={`absolute inset-0 size-full object-cover ${imgClassName}`}
        initial={look === "settled" ? false : { opacity: start }}
        animate={{ opacity: end }}
        transition={look === "reduced" ? { duration: 0 } : { duration: T.news, delay, ease: EASE_IN_OUT }}
      />
    </span>
  );
}

/** A rule drawn out from its left end (a tribe's foot, the red of a departure, the next episode's lit edge). */
export function Draw({ className = "", delay = 0, style, origin = "left", "aria-label": label }: { className?: string; delay?: number; style?: React.CSSProperties; origin?: "left" | "bottom"; "aria-label"?: string }) {
  const { look } = useLook();
  const axis = origin === "left" ? "scaleX" : "scaleY";
  return (
    <m.i
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={className}
      style={{ ...style, transformOrigin: origin === "left" ? "0% 50%" : "50% 100%" }}
      initial={look === "news" ? { [axis]: 0 } : false}
      animate={{ [axis]: 1 }}
      transition={{ duration: T.standard, delay, ease: EASE }}
    />
  );
}

/** The art behind a first view settling into place: the ambient layer, slower than everything on it, and never a loop. */
export function Settle({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { look } = useLook();
  return (
    <m.div className={className} initial={look === "news" ? { scale: 1.06, opacity: 0.4 } : look === "reduced" ? { opacity: 0.4 } : false} animate={{ scale: 1, opacity: 1 }} transition={{ scale: { duration: 1.4, ease: EASE }, opacity: { duration: T.slow, ease: EASE } }}>
      {children}
    </m.div>
  );
}
