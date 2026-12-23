"use client";

// The way into what a channel is of (docs/design-round/hub-channels.md): its picture, and the line under it that says how it stands.
import type { ReactNode } from "react";
import { isShow, type Chan } from "@/lib/hub/channels";
import { NavLink } from "../../nav";
import { paths } from "../../routes";

/** Where a channel goes: the show; a team's game (its games, while that one's on its way); a league's page. */
export const hrefOf = (c: Chan) => (isShow(c) ? paths.show(c.id) : c.kind === "league" ? paths.league(c.league) : c.match ? paths.matchup(c.league, c.match.id) : paths.team(c.league, c.team.id));

/** Into the show, from anywhere on its picture: a link like any other (its page fetched as a finger comes down on it), the tune in its way. */
export function Enter({ c, enter, className, children }: { c: Chan; enter: () => void; className: string; children?: ReactNode }) {
  return (
    <NavLink
      href={hrefOf(c)}
      data-enter
      // The picture is the head line's link again, for a thumb: once in the tab order.
      {...(children ? {} : { tabIndex: -1, "aria-hidden": true })}
      onClick={(e) => {
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        enter();
      }}
      className={`focus-visible:outline-2 focus-visible:outline-white ${className}`}
    >
      {children}
    </NavLink>
  );
}
