"use client";

// Come back to once its room's gone: the night as this phone wrote it down, and the way to keep it (docs/PLAN-guests.md, "A night kept").
import { ChevronRight } from "lucide-react";
import type { Night } from "../../lib/party";
import { youIn, PastRest, PastWon } from "../past-night";
import { Bar } from "../parts";
import { KeepLine } from "./keep-line";

export function Past({ n, onDoor }: { n: Night; onDoor: () => void }) {
  return (
    <main data-end data-past={n.letters} className="absolute inset-0 overflow-y-auto overscroll-contain bg-[#06080c] text-white outline-none" tabIndex={-1}>
      <PastWon n={n} />
      <KeepLine code={n.letters} me={youIn(n)} />
      <div className="dark px-4 pt-6 text-foreground">
        <PastRest n={n} />
      </div>
      <div className="px-4 pb-[calc(28px+env(safe-area-inset-bottom,0px))] pt-8">
        <Bar data="again" title="Play something else" line="See what there is" onClick={onDoor} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
      </div>
    </main>
  );
}
