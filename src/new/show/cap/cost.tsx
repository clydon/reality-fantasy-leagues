"use client";

// A price on the color of money, the deeper the dearer; a line round the ones that were yours. And one person's, an episode at a time, for their own card (face/card.tsx).
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { cash } from "@/lib/game/cap/page";

export const MONEY = "var(--nd-amount)";
export const heat = (cost: number, top: number): CSSProperties => ({ background: `color-mix(in srgb, ${MONEY} ${Math.round(4 + 38 * (cost / Math.max(1, top)))}%, var(--card))` });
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
