"use client";

import { ChevronRight, GlassWater } from "lucide-react";
import { useSip, type SipPlace } from "./table";

/** Take a sip in a watch along's Make a game: a row of its own over the squares, since it's no question. */
export function SipRow({ place, onOpen }: { place: SipPlace; onOpen: () => void }) {
  const { sip } = useSip(place);
  return (
    <button type="button" data-sip-open={sip ? "on" : "new"} onClick={onOpen} className="nd-press flex min-h-[60px] w-full items-center gap-3 rounded-[4px] bg-secondary px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
      <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-foreground/[0.1]">
        <GlassWater className="size-5" strokeWidth={2.25} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-row font-bold leading-tight">Take a sip</b>
        <span className="mt-0.5 block text-detail font-semibold leading-tight text-muted-foreground">{sip?.in ? "The cards, or new ones" : sip ? "On now. Get a card" : "A thing each. It happens, you sip"}</span>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}
