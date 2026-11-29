"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { epName } from "@/lib/game/show-words";
import { NavLink } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";

// Tonight as marked chapters (docs/PLAN-tonight-e.md; the mock .impeccable/mocks/tonight-split, frames e-*; decisions.md 2026-11-28
// "Tonight is E"). Each part of the page is headed by the timeline's own mark for it: the episode up next outlined (ringed red while
// it's on), the one you last watched filled, the season so far the timeline's solid run. The order never changes by situation.
// The motion (docs/design-round/tonight-e-motion-pfd.md; its CSS at the end of new.css): transform and opacity only, none under
// reduced motion.

// (A check's motion "off", scripts/dev-test/motion.js, also skips the flight, as it does the Tune in's.)
const still = () => typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches || (window as { __ndMotion?: string }).__ndMotion === "off";

// Arriving on a show's Tonight plays once a visit to the app (a reload plays it again; a tab switch back doesn't).
const arrived = new Set<string>();
/** Whether this mount is the arrival on `key`'s Tonight (the timeline and the card ask together, in one commit, so both get true). */
export function useArrival(key: string | null, on: boolean): boolean {
  // Decided the first render it's asked for (`on`: the card is there; the show's data may come a moment after mount).
  const [asked, setAsked] = useState(false);
  const [first, setFirst] = useState(false);
  if (on && key && !asked) {
    setAsked(true);
    setFirst(!arrived.has(key));
  }
  useEffect(() => {
    if (!first || !key) return;
    const t = window.setTimeout(() => arrived.add(key), 1500);
    return () => window.clearTimeout(t);
  }, [first, key]);
  return first;
}

/**
 * The one authored moment: a copy of the timeline's chip for the card's episode flies down into the card and becomes its mark (the
 * mark lands as the copy ends: `.nd-ep-landing`). Nothing when the timeline's chip isn't on screen, or under reduced motion.
 */
function useFlight(mark: React.RefObject<HTMLSpanElement | null>, arriving: boolean, live: boolean) {
  useEffect(() => {
    const to = mark.current;
    if (!arriving || !to || still() || window.scrollY > 40) return;
    const from = document.querySelector<HTMLElement>('[data-ruler-chip="next"], [data-ruler-chip="live"]');
    if (!from) return;
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const g = document.createElement("span");
    g.className = "nd-ep-ghost type-num text-[25px] font-extrabold leading-none [font-stretch:62%]";
    if (live) g.dataset.live = "";
    g.textContent = to.textContent;
    Object.assign(g.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
    document.body.appendChild(g);
    const fromT = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
    const run = g.animate(
      [
        { transform: fromT, opacity: 0 },
        // A softer start than the page's ease-out, so the trip is seen, not jumped.
        { transform: fromT, opacity: 1, offset: 0.05, easing: "cubic-bezier(.5,0,.15,1)" },
        { transform: "none", opacity: 1, offset: 0.95 },
        { transform: "none", opacity: 0 },
      ],
      { duration: 600, delay: 260, fill: "both" }
    );
    run.finished.then(() => g.remove(), () => g.remove());
    return () => {
      run.cancel();
      g.remove();
    };
  }, [mark, arriving, live]);
}

/** The ring around the episode that's on breathes only while it's on screen. */
function usePaused(ref: React.RefObject<HTMLSpanElement | null>, on: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!on || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => (el.dataset.paused = e.isIntersecting ? "false" : "true"));
    io.observe(el);
    return () => io.disconnect();
  }, [ref, on]);
}

/** A chapter's mark, as the header's timeline draws that episode. `arriving`: the card's mark on arrival (it's flown in). */
export function Mark({ kind, n, live = false, span, arriving = false }: { kind: "next" | "you" | "run"; n?: number; live?: boolean; span?: string; arriving?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useFlight(ref, arriving && kind === "next", live);
  usePaused(ref, live);
  // The season's run fills from 1 to your episode once it's in view.
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (kind !== "run" || !el) return;
    // Under reduced motion the bar is simply full (its CSS only empties it when motion's allowed).
    if (still() || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setFilled(true);
      io.disconnect();
    }, { rootMargin: "0px 0px -10% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [kind]);
  if (kind === "run") {
    return (
      <span ref={ref} data-mark="run" data-filled={filled || undefined} aria-hidden className="relative block w-[46px] flex-none pt-3">
        <svg width="46" height="32" viewBox="0 0 46 32" className="block overflow-visible">
          <line x1="4" x2="42" y1="6" y2="6" className="stroke-input" strokeWidth="2" />
          <line x1="4" x2="42" y1="6" y2="6" className="nd-runbar stroke-foreground" strokeWidth="3" />
          <line x1="4" x2="4" y1="1" y2="11" className="stroke-edge" strokeWidth="1.5" />
          <line x1="42" x2="42" y1="1" y2="11" className="stroke-edge" strokeWidth="1.5" />
          <text x="23" y="28" textAnchor="middle" className="fill-muted-foreground font-extrabold [font-stretch:62%]" fontSize="13">
            {span}
          </text>
        </svg>
      </span>
    );
  }
  return (
    <span
      ref={ref}
      data-mark={kind}
      data-mark-live={live || undefined}
      aria-hidden
      className={`nd-ep-mark type-num relative grid size-[46px] flex-none place-items-center rounded-[7px] text-[25px] font-extrabold leading-none [font-stretch:62%] ${
        kind === "you" ? "bg-foreground text-background" : `border-[2.5px] ${live ? "nd-ep-mark-live border-live" : "border-foreground"} text-foreground`
      } ${arriving && kind === "next" ? "nd-ep-landing" : ""}`}
    >
      {n}
    </span>
  );
}

/** When an episode aired, for a chapter's heading: "aired Wed, Nov 19". */
function airedOn(at: string | null | undefined): string | null {
  if (!at) return null;
  return `aired ${new Date(at).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric" })}`;
}

/**
 * You last watched · Episode N: a darker chapter whose heading pins while you're in it (the filled mark, the episode, when it aired;
 * it opens the episode's page). Everything in it looks back; what you can do lives above it. As the heading pins its mark settles;
 * the chapter's first rows, if below the first view, rise in once as they come into view.
 */
export function PastChapter({ show, n, children }: { show: ShowData; n: number; children: ReactNode }) {
  const seasonId = show.header!.seasonId;
  const e = show.episodes?.episodes.find((x) => x.number === n);
  const aired = airedOn(e?.airAt);
  const section = useRef<HTMLElement>(null);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const top = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nd-top")) || 0;
    const read = () => {
      const r = el.getBoundingClientRect();
      setPinned(r.top <= top() + 0.5 && r.bottom > 140);
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, []);
  useEffect(() => {
    const el = section.current;
    if (!el || still() || typeof IntersectionObserver === "undefined") return;
    // A row rises in only if it has never been in view: what's above it (the card, Before you watch) loads over the first moments
    // and pushes it down, so it's looked at a few times while the page fills in; one that's been seen never blinks out.
    const seen = new Set<Element>();
    const hidden = new Set<HTMLElement>();
    let wave = 0;
    let at = 0;
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((x) => {
          if (!x.isIntersecting) return;
          seen.add(x.target);
          const t = x.target as HTMLElement;
          if (hidden.has(t)) {
            const now = performance.now();
            if (now - at > 200) wave = 0;
            at = now;
            t.classList.add("nd-ep-in");
            t.style.transitionDelay = `${Math.min(wave++, 4) * 50}ms`;
            requestAnimationFrame(() => requestAnimationFrame(() => t.classList.remove("nd-ep-pre")));
          }
          io.unobserve(t);
        }),
      { rootMargin: "0px 0px -6% 0px" }
    );
    const look = () => {
      if (window.scrollY > 40) return;
      for (const x of [...el.querySelectorAll<HTMLElement>(":scope > section, :scope > section > div > *")].slice(0, 8)) {
        if (seen.has(x) || hidden.has(x)) continue;
        if (x.getBoundingClientRect().top > window.innerHeight) {
          hidden.add(x);
          x.classList.add("nd-ep-pre");
        }
        io.observe(x);
      }
    };
    const timers = [0, 400, 900, 1600].map((ms) => window.setTimeout(look, ms));
    return () => {
      timers.forEach((x) => window.clearTimeout(x));
      io.disconnect();
      hidden.forEach((x) => x.classList.remove("nd-ep-pre"));
    };
  }, []);
  return (
    <section ref={section} data-chapter="past" id="tonight-past" className="mt-[34px] bg-panel-menu pb-7 shadow-[inset_0_16px_20px_-16px_rgba(0,0,0,.85)]">
      <NavLink
        href={`${paths.show(seasonId, "episodes")}?page=ep${n}`}
        data-chapter-head={n}
        data-pinned={pinned || undefined}
        className="sticky top-[var(--nd-top,0px)] z-20 flex items-center gap-[13px] border-b border-border bg-panel-menu px-4 pb-3.5 pt-4"
      >
        <Mark kind="you" n={n} />
        <span className="min-w-0">
          <span className="block text-[12.5px] font-bold uppercase tracking-[.08em] text-muted-foreground">You last watched</span>
          <span className="type-caption mt-[5px] block text-[30px] leading-none">{epName({ ...show.words, ep: show.words.episode }, n, "tag")}</span>
        </span>
        {aired && <span className="ml-auto self-end whitespace-nowrap pb-[3px] text-[13px] text-muted-foreground">{aired}</span>}
        <ChevronRight className={`size-4 flex-none text-muted-foreground ${aired ? "" : "ml-auto"}`} aria-hidden />
      </NavLink>
      {children}
    </section>
  );
}
