"use client";

// What a place and a night look like on a show's Games tab and the pages that open from it (docs/design-round/show-games-tab-spec.md, 6): one way each.

import { Check, X } from "lucide-react";
import type { Night } from "@/lib/game/show-us";
import type { OwnLine } from "./solo";

/** Nothing here for them: it isn't one of theirs, or it isn't theirs yet. */
export const Blank = ({ says }: { says: string }) => <span role="img" aria-label={says} className="block h-[3px] w-3 rounded-full bg-foreground/[0.12]" />;

/** What an episode gave somebody: "+7", a tick on a pick that stayed, a cross on one that went. `lit`: nobody did better. */
export function NightMark({ x, lit, size = "text-num", none = "nothing here" }: { x: Night | null; lit: boolean; size?: string; /** What's said of a blank. */ none?: string }) {
  if (!x) return <Blank says={none} />;
  if (x.mark)
    return (
      <span role="img" aria-label={x.say}>
        {x.mark === "right" ? <Check className="size-[22px] text-good" strokeWidth={3} aria-hidden /> : <X className="size-[22px] text-muted-foreground" strokeWidth={3} aria-hidden />}
      </span>
    );
  return <b className={`type-num whitespace-nowrap ${/\d/.test(x.text) ? size : "text-body"} ${lit ? "" : "text-foreground/60"}`}>{x.text}</b>;
}

/** Somebody's place in a game over their number in it, at one side of a line. */
export function PlaceWords({ x, end = false }: { x: OwnLine | null; end?: boolean }) {
  const side = end ? "items-end" : "items-start";
  if (!x?.place) return <span className={`flex flex-col ${side}`}><Blank says="no place yet" /></span>;
  return (
    <span className={`flex flex-col ${side}`}>
      <b className={`type-num whitespace-nowrap ${/^\d/.test(x.place.word) ? "text-num" : "text-body"} ${x.place.word === "Won" ? "text-good" : x.place.first ? "" : "text-foreground/60"}`}>{x.place.word}</b>
      {x.cell && <span className="mt-1 whitespace-nowrap text-badge leading-none text-muted-foreground">{x.cell}</span>}
    </span>
  );
}
