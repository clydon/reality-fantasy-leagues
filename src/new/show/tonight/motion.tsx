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
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { m, MotionConfig, motionLoaded, useInView, useReducedMotion } from "@/components/motion";
import { decideLook, type LastLook, type Look } from "./look";

export type { Look } from "./look";

/** The signature curve (80% of the motion): fast out, a long soft landing, no overshoot. */
export const EASE = [0.16, 1, 0.3, 1] as const;
/** On-screen change (the drain, the bloom): smooth both ends. */
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;
/** Three durations (mobile, the skill's 0.8x already applied), and the one slow beat for the news. */
export const T = { quick: 0.16, standard: 0.28, slow: 0.48, news: 0.6 } as const;
/** The ambient settle under a news look (the art, the cover photo): the slowest thing on screen, and still a short one. */
export const AMBIENT = 0.8;
/** Stagger: the skill's standard cascade less 30% for a phone; a micro cascade for ticks and rows. */
export const STEP = { standard: 0.06, micro: 0.03 } as const;

interface LookState {
  look: Look;
  /** Only the couch moved since you last looked (your mark and the stage didn't): their faces ride, everything else is settled. */
  ride: boolean;
  /** Inside a page the motion belongs to (A 2.0, the lab's A and C): the pager's swipe motion plays whatever the first paint did. */
  active: boolean;
  /** The viewer asked for less motion. */
  reduced: boolean;
  /** Something still covers the page (the Tune in bumper, the reveal closing), or a section isn't in view yet (Waits): everything
   *  that arrives stays at its first frame until it's gone, so the news never plays where nobody sees it. */
  hold: boolean;
  /** Counts the times the page had news to play: what plays is keyed on it, so it mounts again and plays. */
  play: number;
  /** Your mark the last time you looked (the answer line rolls from it); null on a first look. */
  priorMark: number | null;
  /** Each couch member's mark the last time you looked (their faces ride from it). */
  priorPeople: Record<string, number | null>;
}

const LookContext = createContext<LookState>({ look: "settled", ride: false, active: false, reduced: false, hold: false, play: 0, priorMark: null, priorPeople: {} });
export const useLook = () => useContext(LookContext);

const storeKey = (id: string) => `gys-tonight-look:${id}`;
function lastLook(id: string): LastLook | null {
  try {
    return JSON.parse(localStorage.getItem(storeKey(id)) ?? "null");
  } catch {
    return null;
  }
}
/** `?replay=1` and `?look=settled`: the recordings' and the checks', never on the real site. */
const asked = (name: string) => (process.env.NODE_ENV === "production" ? null : new URLSearchParams(location.search).get(name));

type Decided = ReturnType<typeof decideLook> & { mark: number; stage: string; play: number; reduced: boolean; seen: boolean; shown: boolean };

/**
 * Decides the look from what you saw last time (look.ts; kept on the device, by who's looking and the season: a per-viewer
 * convenience, never needed for the page to read right). The whole package plays only when your own mark or the stage moved (the
 * critique: a busy couch moving on an episode night would otherwise replay it on most opens); when only the couch moved, only their
 * faces ride.
 *
 * It wraps the show's frame on every tab, so it's one provider that never mounts its children again: `ready` once Tonight's data is
 * in (the look is decided in that render, before anything that plays mounts), `shown` while Tonight is on screen with nothing over
 * it. Your last look is kept only while shown; a reveal closing back onto Tonight with your mark moved plays the news then (`play`
 * counts up, and what plays is keyed on it); leaving Tonight settles it, so coming back from Games never plays it twice.
 */
export function LookProvider({ id, ready = true, shown = true, mark, stage, people, children }: { id: string; ready?: boolean; shown?: boolean; mark: number; stage: string; people: Record<string, number | null>; children: ReactNode }) {
  const hook = useReducedMotion();
  const [state, setState] = useState<Decided | null>(null);
  const decide = (play: number): Decided => {
    // Read straight from the media query: the hook can answer null on the first render, and the look is decided there.
    const reduced = !!hook || matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The animation package loads on its own: until it has, nothing waits at a first frame it could never leave.
    const d = decideLook({ mark, stage, people }, lastLook(id), { reduced, settled: asked("look") === "settled" || !motionLoaded(), replay: asked("replay") === "1" && play === 0 });
    return { ...d, mark, stage, play, reduced, seen: shown, shown };
  };
  // Decided while rendering (React's own pattern for state that follows a prop), so nothing paints one way and then the other.
  let now = state;
  if (ready && typeof window !== "undefined") {
    if (!state) now = decide(0);
    else if (!shown && state.shown) now = { ...state, shown: false, look: "settled", ride: false };
    else if (shown && !state.seen && state.mark === mark && state.stage === stage) now = { ...state, seen: true, shown: true };
    else if (shown && (!state.shown || state.mark !== mark)) {
      const d = decide(state.play + 1);
      now = d.look === "settled" ? { ...d, play: state.play } : d;
    }
  }
  if (now !== state) setState(now);
  // The news waits for the page to be uncovered; a pushed page (the reveal) fades out over it first.
  const [open, setOpen] = useState(shown);
  if (!shown && open) setOpen(false);
  useEffect(() => {
    if (!shown || open) return;
    const t = setTimeout(() => setOpen(true), 180);
    return () => clearTimeout(t);
  }, [shown, open]);
  useEffect(() => {
    if (!ready || !shown) return;
    try {
      localStorage.setItem(storeKey(id), JSON.stringify({ mark, stage, people } satisfies LastLook));
    } catch {
      // Private window or blocked storage: the next look plays again, which is all that's lost.
    }
  }, [id, ready, shown, mark, stage, people]);
  const value = useMemo<LookState>(
    () => ({ look: now?.look ?? "settled", ride: now?.ride ?? false, active: ready, reduced: now?.reduced ?? !!hook, hold: !open, play: now?.play ?? 0, priorMark: now?.priorMark ?? null, priorPeople: now?.priorPeople ?? {} }),
    [now, ready, hook, open]
  );
  return (
    <LookContext.Provider value={value}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LookContext.Provider>
  );
}

/** A section below the first view whose news is one choreography (the final order's crowning): it waits at its first frame until the
 *  section is in view, then plays once. Settled, it's simply there. */
export function Waits({ children, className, ...data }: { children: ReactNode; className?: string } & { [k: `data-${string}`]: unknown }) {
  const look = useLook();
  const el = useRef<HTMLElement>(null);
  const inView = useInView(el, { once: true, amount: 0.15 });
  const value = useMemo(() => ({ ...look, hold: look.hold || !inView }), [look, inView]);
  return (
    <LookContext.Provider value={value}>
      <section ref={el} className={className} {...data}>
        {children}
      </section>
    </LookContext.Provider>
  );
}

/** Arrives from a small offset on the signature curve (a lower third's entrance); reduced: a fade; settled: in place. */
export function Enter({ children, delay = 0, x = 0, y = 0, duration = T.standard, className, style, as = "div" }: { children: ReactNode; delay?: number; x?: number; y?: number; duration?: number; className?: string; style?: React.CSSProperties; as?: "div" | "span" | "li" }) {
  const { look, hold } = useLook();
  const M = m[as];
  // Settled says where it ends, not nothing: news covered partway (a recap opened over it) settles, and what had only half arrived stayed
  // half there, or invisible, for good.
  if (look === "settled")
    return (
      <M className={className} style={style} initial={false} animate={{ opacity: 1, x: 0, y: 0 }} transition={{ duration: 0 }}>
        {children}
      </M>
    );
  if (look === "reduced")
    return (
      <M className={className} style={style} initial={{ opacity: 0 }} animate={hold ? undefined : { opacity: 1 }} transition={{ duration: T.quick, delay: Math.min(delay, 0.12) / 2 }}>
        {children}
      </M>
    );
  return (
    <M className={className} style={style} initial={{ opacity: 0, x, y }} animate={hold ? undefined : { opacity: 1, x: 0, y: 0 }} transition={{ duration, delay, ease: EASE }}>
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
  const { look, hold } = useLook();
  if (look === "settled") return <span className={`block ${className}`}>{children}</span>;
  return (
    <span className={`-mb-[.12em] -mr-[.2em] block overflow-hidden pb-[.12em] pr-[.2em] ${className}`}>
      {look === "reduced" ? (
        <m.span className="block" initial={{ opacity: 0 }} animate={hold ? undefined : { opacity: 1 }} transition={{ duration: T.quick }}>
          {children}
        </m.span>
      ) : (
        <m.span className="block" initial={{ y: "108%" }} animate={hold ? undefined : { y: 0 }} transition={{ duration, delay, ease: EASE }}>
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
  const { look, hold } = useLook();
  if (look !== "news" || from == null || from >= to) return <>{to}</>;
  const steps = Array.from({ length: Math.min(6, to - from) + 1 }, (_, i) => to - Math.min(6, to - from) + i);
  return (
    <span className="relative inline-block overflow-hidden align-bottom" style={{ height: `${lh}em`, lineHeight: `${lh}em` }}>
      {/* Read as the number it is; the column is what rolls. */}
      <span className="sr-only">{to}</span>
      <m.span aria-hidden className="flex flex-col" initial={{ y: 0 }} animate={hold ? undefined : { y: `-${((steps.length - 1) / steps.length) * 100}%` }} transition={{ duration: T.standard + 0.06 * (steps.length - 1), delay, ease: EASE }}>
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
export function ColourShift({ src, mode, delay = 0, className = "", imgClassName = "", greyClassName = "", to, play = true, inView = false }: { src: string; mode: "drain" | "bloom"; delay?: number; className?: string; imgClassName?: string; greyClassName?: string; to?: number; play?: boolean; inView?: boolean }) {
  const { look, hold } = useLook();
  const end = to ?? (mode === "drain" ? 0.22 : 1);
  const start = mode === "drain" ? 1 : 0;
  const top = `absolute inset-0 size-full object-cover ${imgClassName}`;
  return (
    <span className={`block ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the cast's own photos */}
      <img src={src} alt="" className={`absolute inset-0 size-full object-cover grayscale ${imgClassName} ${greyClassName}`} />
      {look === "news" && play ? (
        // `inView`: plays the first time it's scrolled into view (a section below the first view), not on the first paint.
        <m.img src={src} alt="" className={top} initial={{ opacity: start }} {...(inView ? { whileInView: { opacity: end }, viewport: { once: true, amount: 0.8 } } : { animate: hold ? undefined : { opacity: end } })} transition={{ duration: T.news, delay, ease: EASE_IN_OUT }} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- the cast's own photos
        <img src={src} alt="" className={top} style={{ opacity: end }} />
      )}
    </span>
  );
}

/** A rule drawn out from its left end (a tribe's foot, the red of a departure, the next episode's lit edge). */
export function Draw({ className = "", delay = 0, style, origin = "left", play = true }: { className?: string; delay?: number; style?: React.CSSProperties; origin?: "left" | "bottom"; play?: boolean }) {
  const { look, hold } = useLook();
  const axis = origin === "left" ? "scaleX" : "scaleY";
  return (
    <m.i
      aria-hidden
      className={className}
      style={{ ...style, transformOrigin: origin === "left" ? "0% 50%" : "50% 100%" }}
      initial={look === "news" && play ? { [axis]: 0 } : false}
      animate={hold && look === "news" && play ? undefined : { [axis]: 1 }}
      transition={{ duration: T.standard, delay, ease: EASE }}
    />
  );
}

/** The art behind a first view settling into place: the ambient layer, slower than everything on it, and never a loop. */
export function Settle({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { look, hold } = useLook();
  return (
    <m.div className={className} initial={look === "news" ? { scale: 1.06, opacity: 0.4 } : look === "reduced" ? { opacity: 0.4 } : false} animate={hold && look !== "settled" ? undefined : { scale: 1, opacity: 1 }} transition={{ scale: { duration: AMBIENT, ease: EASE }, opacity: { duration: look === "reduced" ? T.quick : T.slow, ease: EASE } }}>
      {children}
    </m.div>
  );
}
