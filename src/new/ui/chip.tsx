"use client";

import { useLayoutEffect, useRef } from "react";

// A bet you can see: a little chip with its number on it (docs/design-round/calls-points.md, "Chips"; the user, 2026-12-22: "a cute
// little poker chips?"). Three kinds, half, a tap's and double, each its own colour, cool to warm; the number says it for anyone who can't
// tell them apart. Points, never money: flat, no felt, no shine. Drawn from the theme's tokens, so it's crisp at any size. The mid-game
// calls wear it (sports/midgame); it knows nothing about them, so anything else with points on it can.

export type ChipKind = 0 | 1 | 2;
const COLOUR = ["var(--chart-4)", "var(--chart-3)", "var(--chart-1)"];

type Props = { kind?: ChipKind; n?: number; size?: number; pile?: number; className?: string } & Omit<React.SVGProps<SVGSVGElement>, "ref">;

/** One, or a pile (`pile`: how many people's, three at most drawn). No number, and it's only the sign for points. */
export function Chip({ kind = 1, n, size = 26, pile = 1, className = "", ...rest }: Props) {
  const c = COLOUR[kind];
  const under = Math.min(pile, 3) - 1;
  return (
    <svg {...rest} viewBox="0 0 32 32" width={size} height={size} aria-hidden data-chip={n ?? ""} className={`block flex-none overflow-visible ${className}`}>
      {Array.from({ length: under }, (_, i) => (
        <circle key={i} cx={16} cy={16 + (under - i) * 3} r={16} fill={`color-mix(in oklab, ${c} ${i === under - 1 ? 62 : 45}%, black)`} />
      ))}
      <circle cx={16} cy={16} r={16} fill={`color-mix(in oklab, ${c} 90%, white)`} />
      {/* Six light notches round the edge, one at the top. */}
      <circle cx={16} cy={16} r={13.6} fill="none" stroke="#fff" strokeWidth={4.8} pathLength={60} strokeDasharray="4 6" strokeDashoffset={2} transform="rotate(-90 16 16)" />
      <circle cx={16} cy={16} r={10.9} fill={`color-mix(in oklab, ${c} 72%, white)`} />
      {n != null && (
        <text x={16} y={16} dy="0.355em" textAnchor="middle" fontSize={16.5} fill="var(--chyron-foreground)" style={{ fontFamily: "var(--font-display)", fontStretch: "62%", fontWeight: 900 }}>
          {n}
        </text>
      )}
    </svg>
  );
}

// ---- a chip on the move: it slides to where it's going, a little weight in it, and settles; never in the way of a tap ----

/** The ones on their way, each with how to be done with it. */
const moving = new Set<() => void>();

/** From where it was (`from`) to where it's drawn (`chip`), over whatever's between: a copy goes, and the chip's there as it lands. */
export function slideChip(chip: Element | null, from: DOMRect | null) {
  if (!chip || !from?.width || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const to = chip.getBoundingClientRect();
  if (!to.width) return;
  const [dx, dy] = [from.left + from.width / 2 - (to.left + to.width / 2), from.top + from.height / 2 - (to.top + to.height / 2)];
  const duration = Math.round(Math.max(280, Math.min(350, 250 + Math.hypot(dx, dy) * 0.6)));
  const ghost = document.createElement("span");
  Object.assign(ghost.style, { position: "fixed", left: `${to.left}px`, top: `${to.top}px`, zIndex: chip.closest("[role=dialog]") ? "90" : "15", pointerEvents: "none" });
  ghost.setAttribute("aria-hidden", "true");
  const copy = chip.cloneNode(true) as Element;
  for (const a of [...copy.attributes]) if (a.name.startsWith("data-")) copy.removeAttribute(a.name);
  copy.setAttribute("class", "block overflow-visible");
  ghost.appendChild(copy);
  (document.querySelector("[data-watch-along]") ?? document.body).appendChild(ghost);
  const hide = chip.animate([{ opacity: 0 }, { opacity: 0 }], { duration });
  const go = ghost.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width}) rotate(-50deg)`, easing: "cubic-bezier(.45,.05,.4,1)" },
      { transform: "translate(0, 0) scale(1.1) rotate(5deg)", offset: 0.76, easing: "cubic-bezier(.3,0,.3,1)" },
      { transform: "none" },
    ],
    { duration }
  );
  const done = () => {
    moving.delete(done);
    hide.cancel();
    ghost.remove();
  };
  moving.add(done);
  go.finished.then(done, () => {});
}

/** Your chip, wherever it's drawn: out of its place in the tray (`[data-chip-home]`) onto your answer (`[data-chip-on]`), across when you
 *  change your answer, and back home when another takes its place. */
export function useChipMoves(answer: string | null, bet: number | null) {
  const was = useRef<{ answer: string | null; bet: number | null; at: DOMRect | null }>({ answer: null, bet: null, at: null });
  useLayoutEffect(() => {
    const w = was.current;
    const on = answer && bet ? document.querySelector("[data-chip-on]") : null;
    const home = (n: number | null) => document.querySelector(`[data-chip-home="${n}"]`);
    if (on && (w.answer !== answer || w.bet !== bet)) {
      for (const done of [...moving]) done();
      if (w.answer && w.answer !== answer) slideChip(on, w.at);
      else {
        slideChip(on, home(bet)?.getBoundingClientRect() ?? null);
        if (w.answer) slideChip(home(w.bet), w.at);
      }
    }
    was.current = { answer, bet, at: on?.getBoundingClientRect() ?? null };
  }, [answer, bet]);
}
