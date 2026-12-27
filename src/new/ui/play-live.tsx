"use client";

// The way between your own games and Play live, gameyourshow.com/play (the user, 2026-12-27: "Maybe top bar is split in half..I just want a prominent way to highlight this new area so everyone
// sees it and can quickly get there"). One bar in two, on the slant: Your games, and Play live in the next game's two colours with some of the app's faces up in it. The one you're on is chosen, and
// the other's a door. Both pages draw it, so it knows nothing of either: what's on, and the words for it, are handed in (the app's: play/live-door.tsx), and it reads nothing itself but a couch's
// own picture of a team, which the party's page has its own of (src/play/stand-ins/team-pictures.tsx).
import { type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { teamBg, teamInk } from "@/lib/sports/team-badge";
import { teamField } from "../sports/team-field";
import { faceUri } from "./face-art";
import { useTeamPicture } from "./team-pictures";

export interface LiveTeam {
  name: string;
  abbr: string;
  /** Six letters of hex, no "#". */
  color: string | null;
  /** team-badge.ts teamKeyOf. */
  key: string;
}
/** What Play live says of itself. Never a score, nor anything that hints at one. */
export interface LiveSaid {
  /** The game it's in the colours of, away first; null: there's none this week, or it isn't known yet. */
  teams: [LiveTeam, LiveTeam] | null;
  /** "On now", "Today, 1 PM", "Thursday". Null while it's being found out: its place is held. */
  line: string | null;
  /** There's a game on. */
  live: boolean;
}

/** The front page's own friends (src/front2/kit/faces.json), who are on the party's first page too: made up, and nobody in a room. */
const FRIENDS: [string, string][] = [
  ["woman.afro.glasses.smile", "#a76bb0"],
  ["toast.egg.happy.grin", "#8db85e"],
  ["frog.party.open.tongue", "#5089c9"],
];
/** Stood along the foot of it, each up and down again in turn; still for whoever's asked for less. */
const Friends = ({ size, n = 3 }: { size: number; n?: number }) => (
  <span aria-hidden className="pointer-events-none flex flex-none items-end gap-[3px]">
    {FRIENDS.slice(0, n).map(([face, colour], i) => (
      // eslint-disable-next-line @next/next/no-img-element -- drawn here (a data URL), nothing fetched
      <img key={face} src={faceUri(face, colour, size)} alt="" draggable={false} width={size} height={size} className="live-hop block flex-none rounded-[3px]" style={{ animationDelay: `${i * 0.38}s` }} />
    ))}
  </span>
);
/** The two teams' colours meeting on the slant, darker to the foot, where the words are. With no game, the blue the NFL has on Home. */
const Ground = ({ teams, at = 50 }: { teams: LiveSaid["teams"]; /** Where they meet, across. */ at?: number }) => {
  const [a, h] = teams ?? [{ color: "5089c9" }, { color: "5089c9" }];
  return (
    <span aria-hidden className="absolute inset-0 -z-10 block" style={{ background: `linear-gradient(180deg, rgba(6,8,12,.08), rgba(6,8,12,.42)), linear-gradient(104deg, ${teamField(a.color, "lit")} calc(${at}% - .2px), ${teamField(h.color, teams ? "lit" : "rest", !!teams && a.color === h.color)} calc(${at}% + .2px))` }} />
  );
};
const Said = ({ live, children }: { live: boolean; children: ReactNode }) => (
  <span className="flex items-center gap-1.5 whitespace-nowrap">
    {live && <i aria-hidden className="size-2 flex-none rounded-full bg-live" />}
    {children}
  </span>
);
const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white";
const SHADE = "[text-shadow:0_1px_8px_rgba(0,0,0,.4)]";

/** `at`: which of them this page is. `games`: what's said under Your games, where that's known ("4 going"). Each `href` is only used from the other's page. */
export function PlaySplit({ at, games, live, className = "" }: { at: "games" | "live"; games: { href: string; line?: string | null }; live: LiveSaid & { href: string }; className?: string }) {
  const half = "relative isolate flex h-full min-w-0 flex-col justify-center text-left";
  const mine = (
    <>
      <b className="type-section block whitespace-nowrap">Your games</b>
      {games.line && <span className="mt-1.5 block truncate text-body-small font-semibold leading-none">{games.line}</span>}
    </>
  );
  const theirs = (
    <>
      <Ground teams={live.teams} at={46} />
      {at === "live" && <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-foreground" />}
      <span className="flex items-end justify-between">
        <b className={`type-section whitespace-nowrap ${SHADE}`}>Play live</b>
        <span className="-my-1.5"><Friends size={30} /></span>
      </span>
      <span className={`mt-1.5 block text-body-small font-bold leading-none ${SHADE}`}>
        <Said live={live.live}>{live.line ?? "\u00a0"}</Said>
      </span>
    </>
  );
  const [left, right] = [`${half} w-[43%] flex-none pl-3 pr-4 [clip-path:polygon(0_0,100%_0,calc(100%_-_16px)_100%,0_100%)]`, `${half} -ml-[13px] flex-1 pl-6 pr-2.5 text-white [clip-path:polygon(16px_0,100%_0,100%_100%,0_100%)]`];
  return (
    <nav aria-label="Games" data-play-split={at} className={`flex h-[72px] overflow-hidden rounded-[4px] ${className}`}>
      {at === "games" ? (
        <span aria-current="page" className={`${left} chosen`}>{mine}</span>
      ) : (
        <a href={games.href} data-split-games className={`nd-press ${left} bg-card text-muted-foreground ${FOCUS}`}>{mine}</a>
      )}
      {at === "live" ? (
        <span aria-current="page" className={right}>{theirs}</span>
      ) : (
        <a href={live.href} data-split-live={live.live ? "on" : ""} className={`nd-press ${right} ${FOCUS}`}>{theirs}</a>
      )}
    </nav>
  );
}

/** A team's mark: a couch's own picture of it, else its letters on its colour. */
function Mark({ t, size }: { t: LiveTeam; size: number }) {
  const picture = useTeamPicture(t.key);
  // eslint-disable-next-line @next/next/no-img-element -- the couch's own picture, a finished square
  if (picture) return <img src={picture} alt="" draggable={false} width={size} height={size} className="block flex-none rounded-[3px] object-cover" />;
  return <span className="type-title grid flex-none place-items-center rounded-[2px] leading-none" style={{ width: size, height: size, fontSize: Math.round(size * 0.44), color: teamInk(t.color), background: teamBg(t.color) }}>{t.abbr}</span>;
}
/** Play live by itself, as wide as the page. `about`: the line over when it is ("Panthers at Steelers"). */
export function PlayTile({ live, about, href, onClick, className = "" }: { live: LiveSaid; about: string | null; href: string; /** In place of going there. */ onClick?: () => void; className?: string }) {
  const look = `nd-press relative isolate flex h-[104px] w-full items-stretch justify-between gap-2 overflow-hidden rounded-[4px] pl-3.5 pr-2.5 text-left text-white ${FOCUS} ${className}`;
  const inside = (
    <>
      <Ground teams={live.teams} at={56} />
      <span className={`flex min-w-0 flex-col justify-center ${SHADE}`}>
        <b className="type-title flex items-center whitespace-nowrap leading-none" style={{ fontSize: 36 }}>
          Play live
          <ChevronRight className="size-6" strokeWidth={3} aria-hidden />
        </b>
        <span className="mt-1.5 block text-row font-bold leading-tight">{about ?? "\u00a0"}</span>
        <span className="mt-0.5 block text-body-small font-semibold leading-tight"><Said live={live.live}>{live.line ?? "\u00a0"}</Said></span>
      </span>
      <span className="flex flex-none flex-col items-end justify-between pt-2.5">
        <span aria-hidden className="flex gap-1.5">{live.teams?.map((t) => <Mark key={t.key} t={t} size={42} />)}</span>
        <Friends size={36} />
      </span>
    </>
  );
  return onClick ? <button type="button" data-play-tile="ask" onClick={onClick} className={look}>{inside}</button> : <a href={href} data-play-tile="door" className={look}>{inside}</a>;
}
