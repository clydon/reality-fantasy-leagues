"use client";

import { Heart, RotateCcw } from "lucide-react";

// A game's own currency as figures, not words in a sentence (BACKLOG 455; round e3p, docs/design-round/e3p-shape.md): one control
// for every game that counts in something besides points. A pool's lives (hearts: held filled, lost outline) and its buyback (a
// token: open, used, closed), a streak; and, as those games come to it, a bank's balance, a market's cash and worth, a budget, a
// race's distance. Neutral on purpose: the screen's one yellow stays its due move (e3p-first-view.md R2). `lost` marks a heart that
// just went (the reveal's change, R4): it breaks once, then reads as the state every other surface shows.

export type TallyItem =
  | { kind: "lives"; have: number; of: number; lost?: number }
  | { kind: "buyback"; state: "open" | "used" | "closed"; cost?: number; at?: number | null }
  | { kind: "streak"; n: number }
  | { kind: "number"; value: string; unit: string };

const SIZE = { sm: { glyph: "size-3", num: "text-[13px]", unit: "text-[11px]" }, md: { glyph: "size-4", num: "text-[16px]", unit: "text-[12px]" }, lg: { glyph: "size-7", num: "text-[30px]", unit: "text-[13px]" } } as const;

/** One sentence for a screen reader: "1 of 2 lives left, buyback used in Ep 5, 4 in a row". */
export function tallyWords(items: TallyItem[]): string {
  return items
    .map((it) =>
      it.kind === "lives"
        ? `${it.have} of ${it.of} ${it.of === 1 ? "life" : "lives"} left`
        : it.kind === "buyback"
          ? it.state === "open"
            ? `buyback open${it.cost ? `, costs ${it.cost} point${it.cost === 1 ? "" : "s"}` : ""}`
            : it.state === "used"
              ? `buyback used${it.at ? ` in Ep ${it.at}` : ""}`
              : "buyback closed"
          : it.kind === "streak"
            ? `${it.n} in a row`
            : `${it.value} ${it.unit}`
    )
    .join(", ");
}

export function Tally({ items, size = "md", className = "" }: { items: TallyItem[]; size?: keyof typeof SIZE; className?: string }) {
  const z = SIZE[size];
  if (!items.length) return null;
  return (
    <span data-tally={size} role="img" aria-label={tallyWords(items)} className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 align-middle ${className}`}>
      {items.map((it, i) => {
        if (it.kind === "lives")
          return (
            <span key={i} data-tally-lives={it.have} className="inline-flex items-center gap-0.5" aria-hidden>
              {Array.from({ length: it.of }, (_, k) => {
                const held = k < it.have;
                const breaking = !held && it.lost != null && k < it.have + it.lost;
                return <Heart key={k} className={`${z.glyph} ${held ? "fill-current text-foreground" : "text-muted-foreground/45"} ${breaking ? "motion-safe:animate-[nd-heart-break_600ms_cubic-bezier(0.16,1,0.3,1)_both]" : ""}`} strokeWidth={2.25} />;
              })}
            </span>
          );
        if (it.kind === "buyback")
          return (
            <span key={i} data-tally-buyback={it.state} className={`inline-flex items-center gap-1 ${it.state === "open" ? "text-foreground" : "text-muted-foreground"}`} aria-hidden>
              <span className={`grid place-items-center rounded-full ring-1 ${it.state === "open" ? "ring-foreground" : "ring-muted-foreground/50"} ${size === "lg" ? "size-9" : size === "md" ? "size-5" : "size-4"} ${it.state === "used" ? "bg-muted-foreground/25" : ""}`}>
                <RotateCcw className={size === "lg" ? "size-5" : "size-2.5"} strokeWidth={2.5} />
              </span>
              <span className={`${z.unit} ${it.state === "closed" ? "line-through" : ""}`}>{it.state === "used" ? (it.at ? `Ep ${it.at}` : "used") : it.state === "open" ? (it.cost ? `−${it.cost}` : "") : "closed"}</span>
            </span>
          );
        if (it.kind === "streak")
          return (
            <span key={i} data-tally-streak={it.n} className="inline-flex items-baseline gap-1" aria-hidden>
              <b className={`type-num leading-none ${z.num}`}>{it.n}</b>
              <span className={`${z.unit} text-muted-foreground`}>in a row</span>
            </span>
          );
        return (
          <span key={i} className="inline-flex items-baseline gap-1" aria-hidden>
            <b className={`type-num leading-none ${z.num}`}>{it.value}</b>
            <span className={`${z.unit} text-muted-foreground`}>{it.unit}</span>
          </span>
        );
      })}
    </span>
  );
}
