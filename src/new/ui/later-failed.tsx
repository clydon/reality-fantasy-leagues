"use client";

import { ChevronLeft } from "lucide-react";
import type { Wait } from "../later";
import { Layer } from "./live-layer";
import { Btn } from "./parts";

/** In a part's loading look (later.tsx), once it's known it isn't coming. */
export function LaterFailed({ again }: Pick<Wait, "again">) {
  return (
    <div data-later-failed role="status" className="flex flex-col gap-3">
      <p className="type-body text-muted-foreground">Couldn&rsquo;t load it. Check your connection.</p>
      <Btn wide onClick={again}>
        Try again
      </Btn>
    </div>
  );
}

/** A watch along's or a live view's frame till it's here (later.tsx): dark, as its own first read leaves it, with the way back there from the first. */
export function LaterLayer({ label, onClose, wait }: { label?: string; onClose: () => void; wait: Wait }) {
  return (
    <Layer label={label}>
      <button type="button" data-later-back onClick={onClose} className="mt-[env(safe-area-inset-top,0px)] flex h-14 items-center gap-0.5 self-start pl-2.5 pr-4 text-row font-semibold">
        <ChevronLeft className="size-5" aria-hidden />
        Back
      </button>
      <div className="px-4">{wait.failed ? <LaterFailed again={wait.again} /> : <div aria-busy className="h-40 animate-pulse rounded-[12px] bg-card" />}</div>
    </Layer>
  );
}
