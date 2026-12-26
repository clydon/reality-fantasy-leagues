"use client";

// Channels' small parts (docs/design-round/hub-channels.md): a small round face, a line of type set to its width, and what's changed since
// you were last here, which plays once.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { groundOf } from "@/lib/face/draw";
import type { Hub, Person } from "@/lib/hub/channels";
import { inkOn } from "@/lib/people";
import { useLook } from "../../show/people-look";
import { columnOf } from "../../ui/column";
import { faceUri } from "../../ui/face-art";
import type { Phone } from "./shares";

/** Whether the channel this is part of is the one on screen, not one drawn beside it: only that one asks for anything, moves, or is said. */
export const OnScreen = createContext(true);
export const useOnScreen = () => useContext(OnScreen);

/** The house curve. */
export const EASE = "cubic-bezier(.16,1,.3,1)";

// ---------- a face: small and round, whatever it is ----------

export function Face({ p, size = 32, ring, live, className = "" }: { p: Person; size?: number; ring?: "you" | "ground" | "none"; live?: boolean; className?: string }) {
  const look = useLook();
  const pic = look.picture(p.id);
  const [broken, setBroken] = useState<string | null>(null);
  const picture = pic && pic !== broken ? pic : null;
  const known = look.known(p.id);
  const seed = known ? look.face(p.id) : null;
  const edge = ring ?? (p.you ? "you" : "ground");
  return (
    <span className={`relative inline-block flex-none ${className}`} style={{ width: size, height: size }} data-face-of={p.id} data-seed={seed && !picture ? seed : undefined} aria-hidden>
      {live && <i className="ch-breathe absolute -inset-[5px] rounded-full bg-live/70" />}
      <span
        className="type-num relative grid size-full place-items-center overflow-hidden rounded-full"
        style={{
          fontSize: Math.round(size * 0.44),
          // Not known yet: a quiet disc, never a face that guesses (release 1.3).
          background: !known ? "#2a3140" : seed && !picture ? groundOf(look.colour(p.id)) : look.colour(p.id),
          color: inkOn(look.colour(p.id)),
          boxShadow: live ? "0 0 0 2.5px var(--live), 0 3px 10px rgba(0,0,0,.4)" : edge === "you" ? "0 0 0 2.5px #fff, 0 3px 10px rgba(0,0,0,.45)" : edge === "ground" ? "0 0 0 2px rgba(8,10,16,.9), 0 3px 10px rgba(0,0,0,.35)" : undefined,
        }}
      >
        {picture ? (
          // eslint-disable-next-line @next/next/no-img-element -- their own small picture, kept by the browser for good (?v=)
          <img src={picture} alt="" draggable={false} onError={() => setBroken(picture)} className="size-full object-cover" />
        ) : seed ? (
          // eslint-disable-next-line @next/next/no-img-element -- drawn here (a data URL), nothing fetched
          <img src={faceUri(seed, look.colour(p.id), size, true)} alt="" draggable={false} className="absolute inset-0 size-full" />
        ) : known ? (
          look.initial(p.id, p.name)
        ) : null}
      </span>
    </span>
  );
}

export function Faces({ who, size = 28, max = 4, live, count = true }: { who: Person[]; size?: number; max?: number; live?: boolean; /** "+3" after them; off where the words beside them count. */ count?: boolean }) {
  const shown = who.slice(0, who.length > max && count ? max - 1 : max);
  return (
    <span className="flex items-center">
      {shown.map((p, i) => (
        <Face key={p.id} p={p} size={size} live={live} className={i ? "-ml-2" : ""} />
      ))}
      {count && who.length > shown.length && <span className="type-num ml-1.5 text-num-row">+{who.length - shown.length}</span>}
    </span>
  );
}

/** The phone's size with its browser's bars showing, and how much of its top is the phone's own (a notch, the clock) with the page running under it. Asked
 *  once and again when it changes: asking lays the page out, which another show would each time. */
let phone: Phone | null = null;
export function phoneSize(): Phone {
  if (typeof window === "undefined") return { w: 390, h: 844, notch: 0 };
  if (!phone) {
    const el = document.createElement("i");
    el.style.cssText = "position:fixed;visibility:hidden;box-sizing:border-box;height:100svh;padding-top:env(safe-area-inset-top,0px)";
    document.documentElement.append(el);
    phone = { w: columnOf(window.innerWidth), h: el.offsetHeight || window.innerHeight, notch: parseFloat(getComputedStyle(el).paddingTop) || 0 };
    el.remove();
    window.addEventListener("resize", () => (phone = null), { once: true });
  }
  return phone;
}

// ---------- type set to its width ----------

/** Each line's size once it's been measured, by its words and the phone's width: a channel tuned to is drawn at it, with nothing measured. */
const sizes = new Map<string, number>();
const sizeKey = (words: string, max: number) => `${words}|${max}|${phoneSize().w}`;
/** (Set at 100px, to be measured: with the phone's text at twice its size that's 200, and `max` is still what's seen.) */
const sizeIn = (el: HTMLElement, room: number, max: number) => Math.min((max * 100) / (parseFloat(getComputedStyle(el).fontSize) || 100), Math.floor((98 * room) / Math.max(1, el.offsetWidth)));

/** Lines measured before they're wanted, all in one go (the row's names, once the page is quiet): measuring one lays the page out, which
 *  going to it would then wait for. `like`: a line that's up, whose type and room these have. */
export function measureAhead(like: HTMLElement, lines: { words: string; max: number }[]) {
  const room = like.parentElement?.clientWidth ?? 0;
  const left = room ? lines.filter((l) => !sizes.has(sizeKey(l.words, l.max))) : [];
  if (!left.length) return;
  const box = document.createElement("span");
  box.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font-size:100px";
  const spans = left.map((l) => {
    const s = document.createElement("span");
    s.className = "ch-fit";
    s.style.display = "inline-block";
    s.textContent = l.words;
    box.append(s, document.createElement("br"));
    return s;
  });
  like.parentElement!.append(box);
  const found = spans.map((s, i) => sizeIn(s, room, left[i].max));
  box.remove();
  left.forEach((l, i) => sizes.set(sizeKey(l.words, l.max), found[i]));
}

/** One line, as large as its box is wide (never past `max`): a name that owns the screen, whole at any length. */
export function Fit({ children, max }: { children: string; max: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  // Before it's measured: a guess from its letters, close enough not to jump.
  const guess = Math.min(max, (phoneSize().w - 32) / (children.length * 0.47));
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const fit = (again = false) => {
      const key = sizeKey(children, max);
      if (again || !sizes.has(key)) {
        el.style.fontSize = "100px";
        sizes.set(key, sizeIn(el, box.clientWidth, max));
      }
      el.style.fontSize = `${sizes.get(key)}px`;
    };
    fit();
    // The condensed italic can land after everything else is ready.
    const late = () => fit(true);
    document.fonts?.addEventListener("loadingdone", late);
    return () => document.fonts?.removeEventListener("loadingdone", late);
  }, [children, max]);
  return (
    <span ref={ref} data-fit className="ch-fit inline-block whitespace-nowrap" style={{ fontSize: guess }}>
      {children}
    </span>
  );
}

/** A picture's file at another of its host's sizes (TMDB's); any other host's, as it is. */
export const sized = (src: string, w: number) => src.replace(/\/w\d+\//, `/w${w}/`);

// ---------- what changed since you were last here ----------

interface Kept {
  marks: Record<string, number>;
  out: Record<string, number>;
  /** The channels that had a move due: what it was, and when it locks. */
  due: Record<string, [string, number | null]>;
}
export interface Since {
  /** 0 as you left it, 1 as it is now: the page paints the first and moves to the second, once. */
  step: 0 | 1;
  /** Where someone stood then; null when you'd never seen them there. */
  from: (person: string, watch: string) => number | null;
  /** An episode came out since. */
  arrived: (watch: string) => boolean;
  /** The move you made on it since, by its words: it leaves. */
  done: (watch: string) => string | null;
}
const SinceContext = createContext<Since>({ step: 1, from: () => null, arrived: () => false, done: () => null });
export const useSince = () => useContext(SinceContext);

const keyOf = (id: string) => `gys.hub-since:${id}`;
const readKept = (id: string): Kept | null => {
  try {
    const k = JSON.parse(localStorage.getItem(keyOf(id)) ?? "null") as Kept | null;
    return k?.marks && k.out && k.due ? k : null;
  } catch {
    return null;
  }
};

export function SinceProvider({ h, children }: { h: Hub; children: ReactNode }) {
  // As it was when Home opened; read once, before what's here now takes its place.
  const [before] = useState<Kept | null>(() => (typeof window === "undefined" ? null : readKept(h.you.id)));
  const [step, setStep] = useState<0 | 1>(before ? 0 : 1);
  useEffect(() => {
    if (!before) return;
    const t = setTimeout(() => setStep(1), 420);
    return () => clearTimeout(t);
  }, [before]);
  // (Made when what it's of changes, not each time another show draws the page again.)
  const now = useMemo(() => {
    const moves = h.row.flatMap((c) => (c.act?.kind === "move" ? [[c.id, [c.act.title, c.act.at]] as [string, [string, number | null]]] : []));
    return JSON.stringify({
      marks: Object.fromEntries(h.watches.flatMap((w) => w.who.map((x) => [`${x.p.id}|${w.id}`, x.n]))),
      out: Object.fromEntries(h.watches.map((w) => [w.id, w.out])),
      due: Object.fromEntries(moves),
    } satisfies Kept);
  }, [h]);
  useEffect(() => {
    // Once it's been seen: a page passed through on the way to a show leaves its news for next time.
    const t = setTimeout(() => {
      try {
        localStorage.setItem(keyOf(h.you.id), now);
      } catch {
        // storage off: nothing plays next time
      }
    }, 1600);
    return () => clearTimeout(t);
  }, [now, h.you.id]);
  const at = h.now;
  const value = useMemo<Since>(() => {
    const is = JSON.parse(now) as Kept;
    return {
      step,
      from: (p, w) => before?.marks[`${p}|${w}`] ?? null,
      arrived: (w) => before?.out[w] != null && before.out[w] < (is.out[w] ?? 0),
      // Not one that locked meanwhile: gone, never made.
      done: (w) => (before?.due[w] && is.due[w]?.[0] !== before.due[w][0] && (before.due[w][1] ?? Infinity) > at ? before.due[w][0] : null),
    };
  }, [step, before, now, at]);
  return <SinceContext.Provider value={value}>{children}</SinceContext.Provider>;
}

/** A face at its place now, which it steps to from where it was, `dx` px back, once. */
export function Steps({ dx, children }: { dx: number; children: ReactNode }) {
  const { step } = useSince();
  if (!dx) return <span className="block">{children}</span>;
  return (
    <span className="relative block" style={{ "--ch-from": `${dx}px` } as CSSProperties}>
      {step === 1 && <i aria-hidden className="ch-land absolute inset-0 rounded-full border-2 border-white" />}
      <span className={`relative block ${step === 1 ? "ch-step" : "ch-before"}`}>{children}</span>
    </span>
  );
}
