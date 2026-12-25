"use client";

// The ways into what a channel is of (docs/design-round/hub-channels.md): the button under its name, and anywhere on its picture.
import type { MouseEvent } from "react";
import { ChevronRight } from "lucide-react";
import { isShow, type Chan } from "@/lib/hub/channels";
import { NavLink } from "../../nav";
import { paths } from "../../routes";

/** Where a channel's picture goes: the show; a team's game (its own page, while that one's on its way); a league's page. */
export const hrefOf = (c: Chan) => (isShow(c) ? paths.show(c.id) : c.kind === "league" ? paths.league(c.league) : c.match ? paths.matchup(c.league, c.match.id) : paths.team(c.league, c.team.id));

/** The tune in, its way; a new tab, and the like, as any link has them. */
const by = (enter: () => void) => (e: MouseEvent) => {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  enter();
};

/** In from anywhere on its picture: a link like any other (its page fetched as a finger comes down on it). For a thumb: the button is the one that's said, and in
 *  the tab order. */
export const Enter = ({ c, enter, className }: { c: Chan; enter: () => void; className: string }) => <NavLink href={hrefOf(c)} data-enter tabIndex={-1} aria-hidden onClick={by(enter)} className={className} />;

/** "Go to show", "Go to Patriots": in the same place on every channel. A team's is its own page: its game is the picture's, and the bar's. */
export function GoTo({ c, enter }: { c: Chan; enter: () => void }) {
  const show = isShow(c);
  return (
    <NavLink
      href={show || c.kind === "league" ? hrefOf(c) : paths.team(c.league, c.team.id)}
      data-go
      onClick={show ? by(enter) : undefined}
      // 38 tall, and 46 to a thumb. (Its fill is the top's Games as that comes out over the top's own shade: white alone, on a pale sky, left the words 1.7 to 1.)
      className="nd-press pointer-events-auto relative flex min-h-[38px] items-center gap-[3px] rounded-[3px] bg-[rgba(88,88,90,.74)] px-[13px] py-1 text-row font-bold leading-tight text-white before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']"
    >
      <span className="min-w-0">
        Go to {show ? "show" : c.name}
        {show && <span className="sr-only">, {c.w.full}</span>}
      </span>
      <ChevronRight className="-mr-1 ml-px size-4 flex-none" strokeWidth={2.6} aria-hidden />
    </NavLink>
  );
}
