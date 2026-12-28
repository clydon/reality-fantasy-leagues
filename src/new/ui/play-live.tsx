"use client";

// The way between your own games and Play live, gameyourshow.com/play (the user, 2026-12-27: "Maybe top bar is split in half..I just want a prominent way to highlight this new area so everyone
// sees it and can quickly get there"; and their pick of two). One bar in two, on the slant: Your games, and Play live in the next game's two colours with some of the app's faces up in it. The one
// you're on is chosen, and the other's a door. Both pages draw it, so it knows nothing of either and reads nothing: what's on, and the words for it, are handed in (the app's: play/live-door.tsx;
// the party's: src/play/live-said.ts).
import { type ReactNode } from "react";
import { facing, ground } from "../../lib/team-look/colours";
import { teamField } from "../sports/team-field";
import { faceUri } from "./face-art";

type LiveTeam = { abbr?: string | null; color: string | null; alt?: string | null };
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
/** As many as there's room for beside the name. One of them hops now and then, never two at once, and after a minute they're still; still from the first for whoever's asked for less (globals.css live-hop). */
const Friends = ({ size }: { size: number }) => (
  <span aria-hidden className="pointer-events-none flex flex-none items-end gap-[3px]">
    {FRIENDS.map(([face, colour], i) => (
      // eslint-disable-next-line @next/next/no-img-element -- drawn here (a data URL), nothing fetched
      <img key={face} src={faceUri(face, colour, size)} alt="" draggable={false} width={size} height={size} className={`live-hop block flex-none rounded-[3px] ${["", "max-[349px]:hidden", "max-[411px]:hidden"][i]}`} style={{ animationDelay: `${2 + i * 7}s` }} />
    ))}
  </span>
);
/** The two teams' colours meeting on the slant, darker to the foot, where the words are. With no game, the blue the NFL has on Home. */
const Ground = ({ teams, at = 50 }: { teams: LiveSaid["teams"]; /** Where they meet, across. */ at?: number }) => {
  const [a, h] = teams ? facing(...teams) : [{ color: "5089c9" }, { color: "5089c9" }];
  return <span aria-hidden className="absolute inset-0 -z-10 block" style={{ background: `linear-gradient(180deg, rgba(6,8,12,.08), rgba(6,8,12,.42)), linear-gradient(111.8deg, ${ground(a)} calc(${at}% - .4px), ${teams ? ground(h) : teamField("5089c9", "rest")} calc(${at}% + .4px))` }} />;
};
const Said = ({ live, children }: { live: boolean; children: ReactNode }) => (
  <span className="flex items-center gap-1.5 whitespace-nowrap">
    {live && <i aria-hidden className="size-2 flex-none rounded-full bg-live" />}
    {children}
  </span>
);
const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white";
const SHADE = "[text-shadow:0_1px_8px_rgba(0,0,0,.4)]";

/** `at`: which of them this page is. `games`: what's said under Your games, where that's known ("4 going", "None yet"). Each `href` is only used from the other's page. */
export function PlaySplit({ at, games, live, className = "" }: { at: "games" | "live"; games: { href: string; line?: string | null }; live: LiveSaid & { href: string }; className?: string }) {
  const half = "relative isolate flex h-full min-w-0 flex-col justify-center text-left";
  const mine = (
    <>
      <b className="type-section block whitespace-nowrap max-[349px]:[zoom:.84]">Your games</b>
      {games.line && <span className="mt-1.5 block truncate text-body-small font-semibold leading-none text-muted-foreground">{games.line}</span>}
    </>
  );
  const theirs = (
    <>
      <Ground teams={live.teams} at={46} />
      {at === "live" && <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-foreground" />}
      <span className="flex items-end justify-between">
        <b className={`type-section whitespace-nowrap max-[349px]:[zoom:.84] ${SHADE}`}>Play live</b>
        <span className="-my-1.5 flex-none"><Friends size={30} /></span>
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
