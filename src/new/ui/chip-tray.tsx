"use client";

// Putting chips down, wherever there's something to bet on (docs/design-round/reveal-and-bets-spec.md, "Betting"; the user, 2027-01-01: one way of doing it). A chip in the tray, a pile of them on an
// answer with its minus, and the tray of a whole sheet: before an episode (show/bets.tsx). A game on TV's table (sports/midgame/table.tsx) has a tray of its own shape, out of the same chips.
import { Minus } from "lucide-react";
import { useCallback, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Chip, type ChipKind } from "./chip";

const COLOUR = ["var(--chart-4)", "var(--chart-3)", "var(--chart-1)"];

/** A chip you could pick up: the app's own (ui/chip.tsx) with the edge it stands on. `face`: whose it is, in place of its number; with no `kind`, a face to put down and nothing on it. */
export function Disc({ size, kind, n, face }: { size: number; kind: ChipKind | null; n?: number; face?: ReactNode }) {
  const inset = size * (kind == null ? 0.07 : 0.155);
  return (
    <span className="relative block" style={{ width: size, height: size }}>
      <svg viewBox="0 0 32 32" width={size} height={size} className="absolute inset-0 block overflow-visible" aria-hidden>
        <circle cx={16} cy={18.8} r={16} fill={kind == null ? "#5d6880" : `color-mix(in oklab, ${COLOUR[kind]} 52%, black)`} />
        {kind == null ? (
          <circle cx={16} cy={16} r={16} fill="#dfe5ef" />
        ) : (
          <path d="M10.500 31.200L12 34A16 16 0 0 0 20 34L21.500 31.200ZM1.500 23.800L2.600 27.300 6 31.300 5 26.800ZM30.500 23.800L29.400 27.300 26 31.300 27 26.800Z" fill="#fff" fillOpacity=".55" />
        )}
      </svg>
      {kind != null && (
        <span className="absolute inset-0">
          <Chip size={size} kind={kind} n={face ? undefined : n} />
        </span>
      )}
      {face && (
        <span className="absolute overflow-hidden rounded-full" style={{ inset }}>
          {face}
        </span>
      )}
    </span>
  );
}

/** That a tap takes one back. */
export const TakeBack = ({ className = "", style }: { className?: string; style?: CSSProperties }) => (
  <span aria-hidden style={style} className={`grid size-4 place-items-center rounded-full bg-foreground text-background ${className}`}>
    <Minus className="size-3" strokeWidth={3.5} />
  </span>
);

/** A chip's color, by what it's worth: cool to warm. */
const kindOf = (n: number): ChipKind => (n < 50 ? 0 : n < 100 ? 1 : 2);

const LANDED_MS = 350;
/** What you've put down on one answer: the chips, and what they come to. Its own button: a tap takes the last one back. `low`: on a picture with a name under it and the i in
 *  its top right corner, so it stands to the left, and its number stays low however tall it gets. */
export function Pile({ chips, low = false, held = false, label, onBack }: { chips: number[]; low?: boolean; /** Shut: it's only to look at. */ held?: boolean; label: string; onBack: () => void }) {
  const sum = chips.reduce((t, n) => t + n, 0);
  const shown = chips.slice(-4);
  const up = low ? 4 : 5;
  // It lands where the thumb still is: the tap that put it there, twice, isn't one that takes it back.
  const since = useRef(0);
  useEffect(() => void (since.current = Date.now()), []);
  return (
    <button type="button" onClick={() => Date.now() - since.current >= LANDED_MS && onBack()} disabled={held} aria-label={held ? undefined : label} data-pile={sum} className={`nd-press absolute grid h-[58px] w-[54px] place-items-end ${low ? "bottom-[22px] left-0 justify-start" : "bottom-1/2 right-0 translate-y-1/2 justify-center"}`}>
      <span className={`relative block ${low ? "-ml-px" : ""}`} style={{ width: 40, height: 38 + (shown.length - 1) * up }}>
        {shown.map((n, i) => (
          <span key={chips.length - shown.length + i} data-chip-at={i === shown.length - 1 ? "top" : undefined} className="absolute left-1/2 -translate-x-1/2" style={{ bottom: i * up + 3 }}>
            <span className="chip-land block"><Disc size={34} kind={kindOf(n)} /></span>
          </span>
        ))}
        <b className={`type-num absolute inset-x-[-14px] ${low ? "bottom-[8px]" : "top-[7px]"} text-center text-num text-white`} style={{ textShadow: "0 0 3px #05070c, 0 1px 6px #05070c, 0 0 9px #05070c" }}>
          {sum.toLocaleString("en-US")}
        </b>
        {!held && <TakeBack className={`absolute -top-1.5 ${low ? "left-0" : "-right-1.5"}`} />}
      </span>
    </button>
  );
}

/** Two taps nearer than this are a slip of one thumb: two 20s take longer than that to mean. */
const SLIP_MS = 120;
export function useNoSlip() {
  const last = useRef(0);
  return useCallback((f: () => void) => {
    const [now, was] = [Date.now(), last.current];
    last.current = now;
    if (now - was >= SLIP_MS) f();
  }, []);
}

/** The chips you have, what you've left, and everything in one. What there isn't enough for is dimmed in its place. `ready`: there's an answer for the next one to go on. */
export function ChipTray({ sizes, left, free = 0, ready, room, says, onChip, onAll }: { sizes: readonly number[]; left: number; free?: number; ready: boolean; /** How much more can go on it. */ room: number; says: ReactNode; onChip: (n: number, from: DOMRect) => void; onAll: (from: DOMRect) => void }) {
  return (
    <div className="border-t border-border bg-plate px-4 pb-3 pt-2.5" data-tray>
      <p className="min-h-[22px] text-center text-row font-semibold" aria-live="polite" data-tray-says>
        {says}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="min-w-[74px] leading-none max-[375px]:min-w-[64px]">
          <b className="type-num block text-num-lead" data-left={left}>
            {left.toLocaleString("en-US")}
          </b>
          <span data-free={free} className="mt-1 block text-detail text-plate-muted">
            {free > 0 ? `${free.toLocaleString("en-US")} free` : "left"}
          </span>
        </span>
        <span className="flex items-center gap-2.5 max-[375px]:gap-1">
          {sizes.map((n) => (
            // (One that's too big puts down what fits, so it's only out of reach with nothing left.)
            <button key={n} type="button" disabled={!ready || room <= 0} data-chip-home={n} aria-label={`Put ${n} on it`} onClick={(e) => onChip(n, e.currentTarget.getBoundingClientRect())} className="nd-press grid size-[54px] place-items-center disabled:opacity-40">
              <Disc size={48} kind={kindOf(n)} n={n} />
            </button>
          ))}
          <button type="button" disabled={!ready || room <= 0} onClick={(e) => onAll(e.currentTarget.getBoundingClientRect())} data-all-in className="nd-press type-caption h-[48px] whitespace-nowrap bg-card px-3.5 text-num italic outline-1 -outline-offset-1 outline-edge disabled:opacity-40 max-[375px]:px-2">
            All in
          </button>
        </span>
      </div>
    </div>
  );
}
