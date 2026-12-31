"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ChevronUp, X } from "lucide-react";
import { FitName } from "./fit-line";
import { floorOf } from "./toast";

/** The way back into what you've stepped out of, just above whatever holds the foot of the screen (a tab bar, a page's own bar): a tap goes in, and its × lets
 *  it go. `line`: what it is, never cut (a long one steps down, then takes two lines), and `at`, how far in, always whole after it. `share`: how far through it is, as a line along the top. `data`: the checks' handles, `data-<data>`, `-open` and `-drop`. */
export function ReturnBar({ data, attrs, mark, title, line, at, share = null, label, onOpen, drop, onDrop }: { data: string; attrs?: Record<`data-${string}`, string | number>; mark: ReactNode; title: ReactNode; line: string; at?: ReactNode; share?: number | null; label: string; onOpen: () => void; drop: string; onDrop: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [floor, setFloor] = useState(0);
  const pathname = usePathname();
  useEffect(() => {
    const look = () => setFloor(floorOf(ref.current));
    const r = requestAnimationFrame(look);
    const t = setInterval(look, 1000);
    window.addEventListener("resize", look);
    return () => {
      cancelAnimationFrame(r);
      clearInterval(t);
      window.removeEventListener("resize", look);
    };
  }, [pathname]);
  return (
    <div ref={ref} {...{ [`data-${data}`]: "" }} {...attrs} data-toast-floor className="nd-fixed-x fixed z-[29] px-4" style={{ bottom: floor ? `${floor + 8}px` : "calc(8px + env(safe-area-inset-bottom, 0px))" }}>
      <div className="relative flex h-14 items-center overflow-hidden rounded-[4px] bg-card shadow-[0_10px_26px_rgba(0,0,0,.42)] outline-1 -outline-offset-1 outline-border">
        {share !== null && (
          <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-border">
            <span className="block h-full bg-chyron-line" style={{ width: `${share * 100}%` }} />
          </span>
        )}
        <button type="button" {...{ [`data-${data}-open`]: "" }} onClick={onOpen} aria-label={label} className="nd-press flex h-full min-w-0 flex-1 items-center gap-3 pl-2 pr-1 text-left">
          {mark}
          <span className="min-w-0 flex-1">
            <b className="flex items-center gap-1.5 text-row leading-tight">{title}</b>
            <small className="mt-0.5 flex items-center text-detail leading-tight text-muted-foreground">
              <span className="min-w-0">
                <FitName px={13}>{line}</FitName>
              </span>
              {at && <span className="flex-none whitespace-pre">{at}</span>}
            </small>
          </span>
          <ChevronUp className="size-5 flex-none text-muted-foreground" aria-hidden />
        </button>
        <button type="button" {...{ [`data-${data}-drop`]: "" }} aria-label={drop} onClick={onDrop} className="grid size-11 flex-none place-items-center text-muted-foreground">
          <X className="size-[18px]" aria-hidden />
        </button>
      </div>
    </div>
  );
}
