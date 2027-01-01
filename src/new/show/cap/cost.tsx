"use client";

// A price: a tag, and on the color of money, the deeper the dearer, with a line round the ones that were yours. And one person's, an episode at a time, for their own card (face/card.tsx).
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { cash } from "@/lib/game/cap/page";

export const MONEY = "var(--nd-amount)";
export const heat = (cost: number, top: number): CSSProperties => ({ background: `color-mix(in srgb, ${MONEY} ${Math.round(4 + 38 * (cost / Math.max(1, top)))}%, var(--card))` });
const INK = "#14120d";
export const RING = "shadow-[inset_0_0_0_2px_var(--foreground)]";

export function CostStrip({ of }: { of: { name: string; cost: number | null; mine: boolean }[] }) {
  const top = Math.max(1, ...of.map((x) => x.cost ?? 0)), box = useRef<HTMLDivElement>(null);
  // The newest is what's looked for: it opens there.
  useLayoutEffect(() => void (box.current && (box.current.scrollLeft = box.current.scrollWidth)), [of.length]);
  return (
    <div ref={box} data-cost-strip className="-mx-2 flex gap-1 overflow-x-auto overscroll-x-contain px-2 pb-3 pt-1 [scrollbar-width:none]">
      {of.map((x) => x.cost !== null && (
        <span key={x.name} className="w-[46px] flex-none text-center">
          <small className="mb-1 block whitespace-nowrap text-detail text-muted-foreground">{x.name}</small>
          <b data-cost={x.cost} className={`type-num grid h-9 place-items-center rounded-[2px] text-row ${x.mine ? RING : ""}`} style={heat(x.cost, top)}>{cash(x.cost)}</b>
        </span>
      ))}
    </div>
  );
}

type Size = "s" | "m" | "l";
const TAG: Record<Size, string> = { s: "h-5 pl-[11px] pr-1.5 text-row", m: "h-6 pl-[13px] pr-2 text-body", l: "h-8 pl-[18px] pr-2.5 text-num-lead" };
/** What somebody costs. `off`: more than there is to spend. */
export const Tag = ({ n, size = "m", off = false, className = "" }: { n: number; size?: Size; off?: boolean; className?: string }) => (
  <b data-tag={n} className={`type-num inline-flex flex-none items-center !not-italic ${TAG[size]} ${className.includes("absolute") ? "" : "relative"} ${className}`} style={{ clipPath: "polygon(7px 0, 100% 0, 100% 100%, 7px 100%, 0 50%)", background: off ? "#2b3142" : MONEY, color: off ? "#aab3c6" : INK }}>
    {off && <i aria-hidden className="absolute left-2.5 right-1 top-1/2 h-[2px] -translate-y-1/2 -rotate-6 bg-current" />}
    {cash(n)}
  </b>
);

/** Somebody of yours went home: what was paid for them is yours to spend again. */
export const BackToYou = ({ n }: { n: number }) => (
  <span data-back={n} className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap text-detail font-semibold text-foreground">
    <Tag n={n} size="s" />
    back to you
  </span>
);
