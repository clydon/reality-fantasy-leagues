"use client";

// Advanced's own line (advanced.tsx), there with the page before what's in it is: only its number comes later, so nothing under it moves.
import type { ReactNode } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Num } from "./kit";

export const AdvancedLine = ({ n, changed = 0, open = false, onOpen, children }: { /** How many things are in it; null till that's known. */ n: number | null; /** How many of them aren't as they came: said in place of how many there are. */ changed?: number; open?: boolean; onOpen?: () => void; children?: ReactNode }) => (
  <section data-advanced={open ? "open" : "shut"} className="mt-6">
    <button type="button" data-advanced-line aria-expanded={open} disabled={!onOpen} onClick={onOpen} className={`nd-press flex h-14 w-full items-center gap-3 bg-card px-3.5 text-left ${open ? "rounded-t-[4px]" : "rounded-[4px]"}`}>
      <SlidersHorizontal className="size-5 flex-none" strokeWidth={2.5} aria-hidden />
      <b className="flex-1 text-row font-bold">Advanced</b>
      {changed > 0 ? <b data-changed={changed} className="text-row font-bold">{changed} changed</b> : n !== null && <Num size={20} className="text-muted-foreground">{n}</Num>}
      <ChevronDown className={`-mr-0.5 size-5 flex-none text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2.5} aria-hidden />
    </button>
    {open && <div className="board-in flex flex-col gap-px overflow-hidden rounded-b-[4px] bg-border pt-px">{children}</div>}
  </section>
);
