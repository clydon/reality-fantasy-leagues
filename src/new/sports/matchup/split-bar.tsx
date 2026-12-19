"use client";

import { useEffect, useRef, useState } from "react";
import { useLookRound } from "../../look-round";

// The two-sided bar (docs/design-round/matchup-spec.md, a shared part; the user's reference, 2026-12-18: "Team stats as one row a stat,
// each side's number at its end on one bar split in the two teams' colours"): a stat read across, away's number at the left end,
// home's at the right, the stat's name between them, and under them one bar split at the share each side has, a gap at the split.
// The better side's number in full ink, the other muted (fewer is better for a turnover). Solid halves (the user dislikes dashed
// styling, so not ESPN's hatched away half). Drawn in from the middle the first time it's on screen (Round 1's craft B: motion that
// carries data); at once under reduced motion. The same part reads season averages before a game, the game's totals after, the predictor's chances and the
// couch's split.

/** A team's colour as a bar on either ground: mixed toward the ink (bone on Night, ink on Studio), so a near-black navy still reads
 *  on Night and a pale yellow on Studio. */
export const barColour = (hex: string | null | undefined) => (hex && /^[0-9a-f]{6}$/i.test(hex) ? `color-mix(in oklab, #${hex} 62%, var(--foreground))` : "var(--muted-foreground)");

/** A team's own hue on a lightness floor and ceiling (a navy stays blue, not grey, on Night; a pale yellow reads on Studio): relative
 *  colour where the browser has it, as an image over the mixed colour, which shows where it doesn't. */
export function barStyle(hex: string | null | undefined, lift = 0): React.CSSProperties {
  if (!hex || !/^[0-9a-f]{6}$/i.test(hex)) return { background: "var(--muted-foreground)" };
  const c = `oklch(from #${hex} calc(clamp(0.56, l, 0.8) + ${lift}) max(c, 0.06) h)`;
  return { backgroundColor: barColour(hex), backgroundImage: `linear-gradient(${c}, ${c})` };
}

/** Two teams' colours close enough to blur (division rivals often share a hue: two navies, two greens): the away half then takes a
 *  lighter step of its own colour (the check), never a pattern (the user dislikes dashes). */
function close(a: string | null, b: string | null): boolean {
  if (!a || !b || !/^[0-9a-f]{6}$/i.test(a) || !/^[0-9a-f]{6}$/i.test(b)) return false;
  const rgb = (h: string) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [rgb(a), rgb(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 110;
}

export function SplitBar({
  label,
  shown,
  value,
  colours,
  lower = false,
  even = false,
  size = "row",
}: {
  label: string;
  /** Each end's words, away then home ("7-11", "25:08", "60%"). */
  shown: [string, string];
  /** Each side's number for the split; null for none (the bar then sits even and grey). */
  value: [number | null, number | null];
  colours: [string | null, string | null];
  /** Fewer is better. */
  lower?: boolean;
  /** Neither side is "better" (the predictor's chances, the couch's split): both ends in full ink. */
  even?: boolean;
  /** "lead": the head's bigger numbers (the predictor, the couch's split). */
  size?: "row" | "lead";
}) {
  const [a, b] = value;
  const sum = (a ?? 0) + (b ?? 0);
  const known = a != null && b != null && sum > 0;
  const share = known ? a! / sum : 0.5;
  const better = !known || even || a === b ? null : (a! > b!) !== lower ? 0 : 1;
  const ink = (i: 0 | 1) => (better === null || better === i ? "text-foreground" : "text-muted-foreground");
  const ref = useRef<HTMLDivElement>(null);
  // Drawn once it's on screen; without an observer (an old browser), drawn from the start.
  const [drawn, setDrawn] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const el = ref.current;
    if (!el || drawn) return;
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (setDrawn(true), io.disconnect()), { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, [drawn]);
  const num = size === "lead" ? "text-[22px]" : "text-[17px]";
  // The look round (dev only): A's halves meet on the seam's slant, B's sit in the board's well, C's are square with the sheet's
  // centre rule through them (the bilateral law: which side passes the middle reads at a glance).
  const look = useLookRound();
  const numCls = look === "today" ? "type-num" : "lk-num";
  const track = look === "a" ? "gap-[3px]" : look === "b" ? "gap-[3px] rounded-full bg-(--lk-well) p-[3px] shadow-[inset_0_1px_3px_rgba(0,0,0,.6)]" : look === "c" ? "relative gap-0" : "gap-1";
  const height = look === "b" ? (size === "lead" ? "h-4" : "h-3") : look === "a" ? (size === "lead" ? "h-2.5" : "h-2") : look === "c" ? "h-[5px]" : size === "lead" ? "h-2" : "h-1.5";
  const half = (i: 0 | 1) => (look === "a" ? { clipPath: i ? "polygon(5px 0,100% 0,100% 100%,0 100%)" : "polygon(0 0,100% 0,calc(100% - 5px) 100%,0 100%)" } : undefined);
  const round = look === "b" ? "rounded-full" : "";
  return (
    <div ref={ref} data-split-bar={label} className={size === "lead" ? "py-1" : "py-2"}>
      <div className="grid grid-cols-[minmax(52px,auto)_1fr_minmax(52px,auto)] items-baseline gap-2">
        <span className={`${numCls} ${num} leading-none tabular-nums ${ink(0)}`}>{shown[0]}</span>
        <span className="truncate text-center text-detail text-muted-foreground">{label}</span>
        <span className={`${numCls} ${num} text-right leading-none tabular-nums ${ink(1)}`}>{shown[1]}</span>
      </div>
      <div aria-hidden className={`mt-1.5 flex ${track} ${height}`}>
        {look === "c" && <span className="absolute -inset-y-1 left-1/2 z-[1] w-px bg-foreground/45" />}
        <span className={`relative h-full overflow-hidden ${round}`} style={{ width: `${share * 100}%`, ...half(0) }}>
          <span
            className={`absolute inset-0 origin-right transition-transform duration-[600ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${drawn ? "scale-x-100" : "scale-x-0"}`}
            style={known ? barStyle(colours[0], close(colours[0], colours[1]) ? 0.2 : 0) : { background: "var(--secondary)" }}
          />
        </span>
        <span className={`relative h-full flex-1 overflow-hidden ${round}`} style={half(1)}>
          <span
            className={`absolute inset-0 origin-left transition-transform duration-[600ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${drawn ? "scale-x-100" : "scale-x-0"}`}
            style={known ? barStyle(colours[1]) : { background: "var(--secondary)" }}
          />
        </span>
      </div>
    </div>
  );
}
