"use client";

import { useEffect, useState } from "react";
import { ChevronDown, CircleHelp, Check } from "lucide-react";
import type { CallLineStatus } from "./live-chat";

export { gameMark, markGames } from "./game-mark";

// A card or a call that folds to one line (its mark, one fact, your place, a chevron) unless it's waiting on you or just changed: one that has says so on its line (a light
// sweeps it, the points count up, "+5" floats off, its chip pops).
// Reduced motion: it all simply switches.

const still = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** What changed on a card: `key` is new each time it changes; `line` replaces the card's fact for a while ("Linnea +5 · Reward"),
 *  `chip` its place ("Now 1st", white: Score it is the screen's one yellow), `plus` floats off ("+5"), and the points count from
 *  `from` to `to`. `arrived`: a card new since the last read opens itself too (a call you just made: decision 36). */
export type FoldChange = { key: string; line?: string | null; chip?: string | null; plus?: string | null; from?: number | null; to?: number | null; arrived?: boolean };

export interface Folds {
  isOpen: (id: string) => boolean;
  toggle: (id: string) => void;
  /** A group's line (FoldGroup): folding it folds whatever you'd opened inside it too, each back to folding by the rules. */
  toggleGroup: (id: string, inside: string[]) => void;
  /** Opened by your say (a call's line in the chat, a touch inside a card that opened itself): kept open, as a tap on its line would. */
  open: (id: string) => void;
  /** The change its line says now, with `n` new each time (it replays the line's motion). */
  said: (id: string) => (FoldChange & { n: number }) | null;
  /** This card opened itself and is draining (the opened card marks the change: "Just now"). */
  auto: (id: string) => boolean;
  waiting: (id: string) => boolean;
}

/** A number counting from one value to another as a change lands (eased, 700 ms); still, it's simply the new one. */
function CountUp({ from, to, n, fmt }: { from: number; to: number; n: number; fmt: (x: number) => string }) {
  const [x, setX] = useState(from);
  const plain = still() || from === to;
  useEffect(() => {
    if (plain) return;
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      setX(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [from, to, n, plain]);
  return <>{fmt(plain ? to : x)}</>;
}

/** A card's mark: two letters on its colour, or an icon. */
export function FoldMark({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span aria-hidden className="grid size-[30px] flex-none place-items-center rounded-[3px] text-detail font-extrabold text-[#121018] [&_svg]:size-[17px] [&_svg]:stroke-[2.4]" style={{ background: color }}>
      {children}
    </span>
  );
}

/** "Just now" on an opened card that changed (white: the screen's yellow is Score it's). */
export function JustNow() {
  return <span data-fold-just className="type-caption flex-none rounded-[3px] bg-foreground px-1.5 py-0.5 text-[12px] leading-none text-background motion-safe:animate-[fold-pop_.46s_cubic-bezier(.3,1.6,.5,1)_both]">Just now</span>;
}

/** The chevron that folds an opened card, in its header. */
export function FoldButton({ onFold, label }: { onFold: () => void; label: string }) {
  return (
    <button type="button" data-fold-close onClick={onFold} aria-label={`Fold ${label}`} aria-expanded className="relative -my-1.5 -mr-2 grid size-9 flex-none place-items-center rounded-full text-muted-foreground before:absolute before:-inset-1 before:content-[''] active:bg-secondary">
      <ChevronDown className="size-[18px] rotate-180 transition-transform duration-[340ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-safe:animate-[fold-turn_.34s_cubic-bezier(.2,.8,.2,1)_both]" aria-hidden />
    </button>
  );
}

export type FoldLineProps = {
  mark: React.ReactNode;
  name: string;
  fact: string;
  /** Your place big with its measure under it ("1st" / "21.0"; `fmt` counts the measure up when a change brings it), or `right`. */
  place?: { big: string; small?: string | null; fmt?: (x: number) => string } | null;
  right?: React.ReactNode;
};

/**
 * One card or call, folded or open. Folded, its line; open, `children` in its place (the card as it is, its header holding a
 * FoldButton). The two swap with the card springing open (the rows' heights, 340 ms), the opened card's chevron turning. A change
 * plays on the line first. `outline`: a call waiting on you, outlined in the chyron's line. `folded`: a folded face of its own in
 * place of the line (the show's cast rail), its opener marked `data-fold-opener`.
 */
export function FoldCard({ id, folds, line, folded, outline = false, children, attrs }: { id: string; folds: Folds; line?: FoldLineProps; folded?: (onOpen: () => void) => React.ReactNode; outline?: boolean; children: (f: { fold: () => void; just: boolean }) => React.ReactNode; attrs?: Record<string, string | undefined> }) {
  const open = folds.isOpen(id);
  const said = folds.said(id);
  const just = folds.auto(id);
  // The opened card stays drawn while it folds (and after: a later open springs from it at once).
  const [drawn, setDrawn] = useState(open);
  if (open && !drawn) setDrawn(true);
  // Your own open or fold carries the keyboard's focus across (the side you left goes inert): to the card's chevron, or the line.
  const toggle = () => {
    folds.toggle(id);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-fold="${CSS.escape(id)}"] ${open ? "[data-fold-line], [data-fold-opener]" : "[data-fold-close]"}`)?.focus({ preventScroll: true }));
  };
  return (
    <div
      {...attrs}
      data-fold={id}
      data-fold-open={open ? "1" : "0"}
      className={`relative grid rounded-[4px] transition-[grid-template-rows] duration-[340ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${outline && open ? "after:pointer-events-none after:absolute after:inset-0 after:rounded-[4px] after:shadow-[inset_0_0_0_1.5px_var(--color-chyron-line)] after:content-['']" : ""} ${just ? "motion-safe:animate-[fold-glow_1.4s_ease-out]" : ""}`}
      style={{ gridTemplateRows: open ? "0fr 1fr" : "1fr 0fr" }}
    >
      {/* The two cross as the rows spring: the line fades as the card fades in, so it reads as one card growing. */}
      <div className={`min-h-0 overflow-hidden transition-opacity duration-200 ease-out motion-reduce:transition-none ${open ? "opacity-0" : "opacity-100"}`} inert={open} aria-hidden={open || undefined}>
        {folded ? folded(toggle) : line ? <FoldLine {...line} said={said} onOpen={toggle} /> : null}
      </div>
      <div className={`min-h-0 overflow-hidden rounded-[4px] bg-card transition-opacity duration-200 ease-out motion-reduce:transition-none ${open ? "opacity-100" : "opacity-0"}`} inert={!open} aria-hidden={!open || undefined}>
        {drawn && (
          // A touch inside a card that opened itself makes it yours: it stays open (it never folds under your finger).
          <div className="relative" onPointerDownCapture={just ? () => folds.open(id) : undefined}>
            {children({ fold: toggle, just })}
            {just && <i aria-hidden data-fold-drain className="absolute inset-x-3 bottom-1.5 h-0.5 origin-left rounded-full bg-chyron motion-safe:animate-[fold-drain_8s_linear_forwards] motion-reduce:hidden" />}
          </div>
        )}
      </div>
    </div>
  );
}

function FoldLine({ mark, name, fact, place, right, said, open = false, onOpen }: FoldLineProps & { said: (FoldChange & { n: number }) | null; open?: boolean; onOpen: () => void }) {
  const text = said?.line || fact;
  const moving = said && !still();
  return (
    <button
      type="button"
      data-fold-line
      aria-expanded={open}
      onClick={onOpen}
      className="nd-press relative flex min-h-[52px] w-full items-center gap-2.5 overflow-hidden rounded-[4px] bg-card py-1.5 pl-2.5 pr-1.5 text-left"
    >
      {/* The change's light sweeps the line once. */}
      {moving && <i key={`s${said.n}`} aria-hidden className="pointer-events-none absolute inset-0 animate-[fold-sweep_.9s_cubic-bezier(.3,.1,.2,1)_forwards] bg-[linear-gradient(100deg,transparent_0_35%,rgba(255,197,49,.38)_50%,transparent_65%_100%)]" />}
      {mark}
      <span className="min-w-0 flex-1">
        <b className="block truncate text-row font-bold leading-tight">{name}</b>
        {text && <small data-fold-fact className="block truncate text-detail text-muted-foreground">{text}</small>}
      </span>
      <span className="flex flex-none items-center gap-1 text-right">
        {said?.chip ? (
          <span key={`c${said.n}`} data-fold-chip className="inline-flex h-[22px] items-center rounded-[5px] bg-foreground px-[7px] text-[12px] font-extrabold text-background motion-safe:animate-[fold-pop_.46s_cubic-bezier(.3,1.6,.5,1)_both]">
            {said.chip}
          </span>
        ) : place ? (
          <span data-fold-place className="flex flex-col items-end">
            <b className="type-num text-num leading-none">{place.big}</b>
            {place.small && (
              <small className="type-num text-badge text-muted-foreground">
                {said && place.fmt && said.from != null && said.to != null ? <CountUp from={said.from} to={said.to} n={said.n} fmt={place.fmt} /> : place.small}
              </small>
            )}
          </span>
        ) : (
          right
        )}
      </span>
      {moving && said.plus && (
        <b key={`p${said.n}`} aria-hidden className="type-num pointer-events-none absolute right-14 top-1.5 animate-[fold-rise_1.1s_cubic-bezier(.2,.8,.2,1)_forwards] text-num-row text-chyron opacity-0">
          {said.plus}
        </b>
      )}
      <ChevronDown className={`size-[18px] flex-none text-muted-foreground transition-transform duration-[340ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}

/** A call's line, both views: a question mark, the question, whose call and what you said ("you said Savu"; else `more`, when it
 *  was made), and on the right how it went ("✓ +1"), "Answer" while it waits on you, or, answered and waiting on what happens,
 *  its `state` ("Open", "Locked"): the answer's already in the line. */
export function callLine({ by, ask, status, said, more, state }: { by: { name: string; mine: boolean }; ask: string; status: CallLineStatus; said?: string | null; more?: string | null; state: string }): FoldLineProps {
  const shown: CallLineStatus = status.mark === "mine" && said ? { text: state, mark: null } : status;
  return {
    mark: (
      <FoldMark color="var(--color-secondary)">
        <CircleHelp className="text-chyron-line" />
      </FoldMark>
    ),
    name: ask,
    fact: [by.mine ? "Your call" : `${by.name}'s call`, said ? `you said ${said}` : more].filter(Boolean).join(" · "),
    right: (
      <span data-fold-status={shown.mark ?? ""} className={`flex max-w-[110px] items-center gap-1 text-body-small font-bold ${shown.mark === "won" ? "text-good" : shown.mark === "ask" ? "text-chyron-line" : shown.mark === "mine" ? "rounded-[4px] bg-foreground px-1.5 py-0.5 text-background" : "text-muted-foreground"}`}>
        {shown.mark === "won" && <Check className="size-3.5 flex-none stroke-[3]" aria-label="You called it" />}
        <span className="truncate">{shown.text}</span>
      </span>
    ),
  };
}
