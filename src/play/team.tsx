"use client";

// A team, wherever this page draws one (docs/PLAN-guests.md, "The couch line"): its letters on its colour, and for somebody signed in whose couch has a picture
// for it, that picture over them in the same square (stand-ins/team-pictures.tsx). On the field itself it's always the letters.
import { useState } from "react";
import { teamKeyOf } from "../lib/sports/team-badge";
import type { Side } from "../new/sports/live-strip";
import { TeamMark } from "../new/sports/parts";
import { useTeamPicture } from "../new/ui/team-pictures";
import type { Card } from "./board";
import { LEAGUE } from "./sports";

export const Team = ({ side, size }: { side: Pick<Side, "id" | "abbr" | "color">; size?: "xs" | "sm" | "md" }) => <TeamMark abbr={side.abbr} color={side.color} size={size} team={teamKeyOf(LEAGUE, side.id)} />;

/** Its letters in a line of words. The picture lies over them and takes no room of its own, so a line's the same length either way: it begins where
 *  they do, so one under another they're in line whatever their letters. */
export function TeamCode({ side }: { side: Pick<Side, "id" | "abbr"> }) {
  const picture = useTeamPicture(teamKeyOf(LEAGUE, side.id));
  const [came, setCame] = useState<string | null>(null);
  const here = !!picture && came === picture;
  return (
    <span data-team-code={here ? "picture" : "letters"} className="relative inline-block">
      <span className={here ? "opacity-0" : ""}>{side.abbr}</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- a couch's own picture, whole in its address */}
      {picture && <img src={picture} alt="" onLoad={() => setCame(picture)} className={`absolute left-0 top-1/2 size-5 max-w-none -translate-y-1/2 ${here ? "" : "opacity-0"}`} />}
    </span>
  );
}

/** A game's two teams on its tile on the first page, for somebody signed in. The tile says who's playing in words, so for anybody else it's as it was. */
export const TileTeams = ({ teams, size = "xs", className = "" }: { teams: Card["teams"]; size?: "xs" | "sm"; className?: string }) =>
  teams.length === 2 && teams.every((t) => t.id) ? (
    <span aria-hidden data-tile-teams className={`flex flex-none gap-1 ${className}`}>
      {teams.map((t) => (
        <Team key={t.id} side={{ id: t.id!, abbr: t.abbr ?? null, color: t.color }} size={size} />
      ))}
    </span>
  ) : null;
