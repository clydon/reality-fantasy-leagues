"use client";

// A team, wherever this page draws one (docs/PLAN-guests.md, "The couch line"): its letters on its colour, and for somebody signed in whose couch has a picture
// for it, that picture over them in the same square (stand-ins/team-pictures.tsx). On the field itself it's always the letters.
import { useState } from "react";
import { teamKeyOf } from "../lib/sports/team-badge";
import type { Side } from "../new/sports/live-strip";
import { ground, stepped, teamLook } from "../lib/team-look/colours";
import { sportOf } from "../lib/team-look/draw";
import { Letters, SportMark } from "../lib/team-look/view";
import { TeamMark } from "../new/sports/parts";
import { useTeamPicture } from "../new/ui/team-pictures";
import type { Card } from "./board";
import { faced } from "../lib/team-look/named";
import { useLeague } from "./league";
import { NFL } from "./sports";

/** `field`: it lies on its own team's half, at that step, and needs no square of its own. `tonight`: in the score, where a picture somebody put up themselves has an edge of the color the team has in this game. */
export const Team = ({ side, size, field, tonight }: { side: Pick<Side, "id" | "abbr" | "color" | "alt">; size?: "xs" | "sm" | "md"; field?: "lit" | "rest" | "lost"; tonight?: boolean }) => <TeamMark tonight={tonight} abbr={side.abbr} color={side.color} alt={side.alt} size={size} team={teamKeyOf(useLeague(), side.id)} on={field ? stepped(teamLook(side).main, field) : null} />;

/** Its letters in a line of words. The picture lies over them and takes no room of its own, so a line's the same length either way: it begins where
 *  they do, so one under another they're in line whatever their letters. */
export function TeamCode({ side }: { side: Pick<Side, "id" | "abbr"> }) {
  const picture = useTeamPicture(teamKeyOf(useLeague(), side.id));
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

/** A game's two teams along the top of its tile, on their own halves of it: their letters, or for somebody signed in whose couch has a picture for one, that; and the sport's mark on the split between them. */
export function TileTeams({ teams, league = NFL, className = "" }: { teams: Card["teams"]; league?: string; className?: string }) {
  const two = faced(teams);
  const [a, h] = [useTeamPicture(two[0]?.id ? teamKeyOf(league, two[0].id) : null), useTeamPicture(two[1]?.id ? teamKeyOf(league, two[1].id) : null)];
  const sport = sportOf(league);
  if (two.length !== 2 || !two.every((t) => t.abbr)) return null;
  return (
    <span aria-hidden data-tile-teams className={`relative flex h-[26px] w-full flex-none items-center justify-between ${className}`}>
      {two.map((t, i) => {
        const picture = i ? h : a;
        // eslint-disable-next-line @next/next/no-img-element -- a couch's own picture, whole in its address
        return picture ? <img key={i} src={picture} alt="" className="size-[26px] flex-none rounded-[3px]" /> : <Letters key={i} abbr={t.abbr} color={t.color} alt={t.alt} h={17} on={ground(t)} />;
      })}
      {/* (The split leans: up here it's a little right of the tile's middle.) */}
      {sport && <SportMark sport={sport} size={24} ring className="absolute left-[calc(50%+8px)] top-0 -translate-x-1/2" />}
    </span>
  );
}
