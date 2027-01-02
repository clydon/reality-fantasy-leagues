"use client";

import { ChevronRight } from "lucide-react";
import { Glass } from "./glass";
import { openSip, type SipTarget } from "./host";

/** Take a sip's door on Tonight and on a real game's page. `list`: whose it is ("Tonight’s list", "Sunday’s list"). */
export function SipDoor({ target, list }: { target: SipTarget; list: string }) {
  return (
    <button type="button" data-sip-door onClick={() => openSip(target)} className="nd-press flex min-h-14 w-full items-center gap-3 rounded-[4px] bg-card px-3.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
      <Glass size={26} />
      <b className="min-w-0 flex-1 text-row font-bold">Take a sip</b>
      {list && <span className="text-detail text-muted-foreground">{list}</span>}
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** And in a watch along's Make a game: a row of its own over the squares, since it's no question. */
export function SipRow({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" data-sip-open onClick={onOpen} className="nd-press flex min-h-[60px] w-full items-center gap-3 rounded-[4px] bg-secondary px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
      <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-foreground/[0.1]">
        <Glass size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-row font-bold leading-tight">Take a sip</b>
        <span className="mt-0.5 block text-detail font-semibold leading-tight text-muted-foreground">A list of things to sip at</span>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}
