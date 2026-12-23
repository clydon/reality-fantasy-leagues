"use client";

// Your team on the hub stage (docs/design-round/hub-j-shape.md, round 3): the two teams' fields and marks as large as a show's picture,
// before the game, while it's on (the page's liveliest thing: the clock, the score as it changes), and held for someone who hides it.
import { useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { dayDiff } from "../../clock";
import { colourField } from "../../sports/team-field";
import { Faces, Logo } from "./kit";
import { gameTime, names, type Stage } from "./model";
import type { Side, TeamGame } from "./read";

export interface LiveGame {
  away: number | null;
  home: number | null;
  clock: string | null;
  /** The score that has just gone up: whose, and what it was; gone after a couple of seconds. */
  flash: { team: "away" | "home"; what: string } | null;
  held: boolean;
  show: () => void;
}
const LiveContext = createContext<LiveGame | null>(null);
export const useLiveGame = () => useContext(LiveContext)!;

/** The team's game as it goes. The lab plays the game's own next score after `?play=<ms>`. */
export function LiveProvider({ g, children }: { g: TeamGame | null; children: ReactNode }) {
  const q = useSearchParams();
  const play = Number(q.get("play") ?? 0);
  const [held, setHeld] = useState(q.get("scores") !== "1");
  const [scored, setScored] = useState(false);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (!play || !g?.then) return;
    const a = setTimeout(() => {
      setScored(true);
      setFlash(true);
    }, play);
    const b = setTimeout(() => setFlash(false), play + 2400);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [play, g]);
  const now = scored && g?.then ? g.then : g ? { away: g.away.score, home: g.home.score, clock: g.clock } : { away: null, home: null, clock: null };
  return <LiveContext.Provider value={{ ...now, flash: flash && g?.then ? { team: g.then.team, what: g.then.what } : null, held, show: () => setHeld(false) }}>{children}</LiveContext.Provider>;
}

/** Two teams' fields meeting on the house's forward slant, each mark at its outer edge, half of it there. */
export function Fields({ g, mark, lit, className = "", y = 50 }: { g: TeamGame; mark: number; lit: "away" | "home" | null; className?: string; /** Where the marks' middles sit down the box, in %. */ y?: number }) {
  const side = (x: Side, home: boolean) => {
    const on = lit === (home ? "home" : "away");
    return (
      <span className={`absolute inset-y-0 overflow-hidden ${home ? "right-0 left-[43%] [clip-path:polygon(56px_0,100%_0,100%_100%,0_100%)]" : "left-0 right-[43%]"}`} style={{ background: `linear-gradient(${home ? "250deg" : "110deg"}, ${colourField(x.color, "lit")}, ${colourField(x.color, "rest")} 85%)` }}>
        <Logo t={x} size={mark} className={`absolute -translate-y-1/2 ${home ? "translate-x-[11%]" : "-translate-x-[11%]"} ${on ? "" : "opacity-90"}`} style={{ top: `${y}%`, [home ? "right" : "left"]: 0 }} />
      </span>
    );
  };
  return (
    <span aria-hidden className={`absolute inset-0 block overflow-hidden ${className}`}>
      {side(g.away, false)}
      {side(g.home, true)}
    </span>
  );
}

/** A score whose new digits roll up into their place. */
export function Roll({ n, className = "" }: { n: number | null; className?: string }) {
  return (
    <span className={`relative inline-block overflow-hidden pr-[.09em] ${className}`}>
      <span key={n} className="hs-roll block">
        {n ?? ""}
      </span>
    </span>
  );
}

/** What just happened, thrown across the picture in the scoring team's colour, then gone. */
export function Flash({ g, className = "" }: { g: TeamGame; className?: string }) {
  const { flash } = useLiveGame();
  if (!flash) return null;
  const t = flash.team === "home" ? g.home : g.away;
  return (
    <span aria-live="polite" data-flash className={`hs-sweep absolute inset-x-0 z-10 flex items-center gap-3 overflow-hidden px-4 text-white ${className}`} style={{ background: colourField(t.color, "lit") }}>
      <Logo t={t} size={92} className="-my-4 flex-none" />
      <span className="type-title hs-54">{flash.what}</span>
    </span>
  );
}

export const LiveDot = ({ className = "" }: { className?: string }) => <i aria-hidden className={`hs-blink inline-block size-2.5 flex-none rounded-full bg-live ${className}`} />;

/** "Patriots at Lions": each in the order a game is said. */
export const versus = (g: TeamGame) => `${g.away.name} at ${g.home.name}`;
export const whenWhere = (g: TeamGame, now: number) => `${[gameTime(g, now), g.place ? `in ${g.place}` : null].filter(Boolean).join(", ")}${g.network && dayDiff(Date.parse(g.at), now) === 0 ? ` on ${g.network}` : ""}`;

/** Who's in on it: watching it now, else who follows the team with you. */
export function InOnIt({ st, size = 34 }: { st: Stage; size?: number }) {
  const t = st.team!;
  const on = t.mine.state === "in" && t.watchers.length > 0;
  const who = on ? t.watchers : t.fansOf;
  if (!who.length) return null;
  return (
    <span className="flex items-center gap-3 text-row font-semibold">
      <Faces who={who} size={size} live={on} />
      {on ? `${names(who)} ${who.length > 1 ? "are" : "is"} watching` : `${names(who)} ${who.length > 1 ? "follow" : "follows"} them too`}
    </span>
  );
}
