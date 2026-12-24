"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { NavLink } from "../../nav";
import { Btn } from "../../ui/parts";
import { Seat } from "./seat";

// A night we watch together (docs/design-round/league-games-spec.md, 8): its picture with the hour on it, who's in, and I'm in, at the head of What's on; while
// it's on, who's watching and the way to it, first on the page. It's handed its picture whole: a league's is two teams' colours meeting, a show's is its own.

const PICTURE = "nd-press block w-full text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
export interface NightPerson {
  id: string;
  name: string;
  you?: boolean;
}
/** `label`: what it is, for somebody who hears it; the picture opens it, at `href` or by `onOpen`. `says`: who's in, or watching, in words. `onIn`: in, or not after all; `watch`: while it's on, instead, and
 *  `must`: nothing else on the page is asked for, so that's its yellow. */
export function NightCard({ id, art, label, href, onOpen, people, says, mine, onIn, watch, must }: { id: string; art: ReactNode; label: string; href?: string; onOpen?: () => void; people: NightPerson[]; says: string; mine: boolean; onIn: () => void; watch?: () => void; must?: boolean }) {
  const who = (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      {people.slice(0, people.length > 4 ? 3 : 4).map((p) => (
        <Seat key={p.id} id={p.id} name={p.name} you={p.you} size={24} />
      ))}
      <span data-night-says className="min-w-0 text-pretty text-body-small leading-tight text-muted-foreground">
        {says}
      </span>
    </span>
  );
  return (
    <article data-night={id} data-state={watch ? "on" : "before"} className="overflow-hidden rounded-[4px] bg-card">
      {href ? (
        <NavLink href={href} aria-label={label} className={PICTURE}>
          {art}
        </NavLink>
      ) : (
        <button type="button" data-night-open aria-label={label} onClick={onOpen} className={PICTURE}>
          {art}
        </button>
      )}
      {watch ? (
        <div className="px-3.5 pb-3.5 pt-3">
          {says && <span className="mb-3 flex min-h-8 items-center">{who}</span>}
          <Btn tone={must ? "must" : "optional"} wide data-night-watch onClick={watch}>
            Watch along
          </Btn>
        </div>
      ) : (
        <div className="px-3.5 pb-2.5 pt-2.5">
          <div className="flex items-center gap-2">
            <b className="type-head min-w-0 flex-1">Who’s watching?</b>
            <button type="button" data-night-in aria-pressed={mine} onClick={onIn} className={`nd-press flex h-11 flex-none items-center gap-1.5 rounded-[3px] px-4 text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground ${mine ? "chosen" : "outline-1 -outline-offset-1 outline-edge"}`}>
              {mine && <Check className="size-4" aria-hidden />}
              {mine ? "You’re in" : "I’m in"}
            </button>
          </div>
          <span className="mt-1 flex min-h-9 items-center">{who}</span>
        </div>
      )}
    </article>
  );
}
