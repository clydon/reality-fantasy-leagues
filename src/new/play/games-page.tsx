"use client";

import { useLayoutEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { ChevronLeft } from "lucide-react";
import { useCouchHub, useCurrentCouch, useHome, useYourTeams, type Home } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { LookProvider, usePeopleLook } from "../show/people-look";
import { NewGame, useOns } from "./new-game";
import { WhosWon, YourGames } from "./your-games";
import { OnNow } from "./on-now";
import { LiveDoor, useTop } from "./live-door";

// Games, behind the button on Home's bar (docs/PLAN-play.md, "One picker"; the user, 2026-12-25, on the page before it: "leaves me at a page I just feel... meh"). Two things, in this order: how your
// games stand, with everybody's faces on them (your-games.tsx); then something new to play (new-game.tsx), on the show or the sport you pick there: one kind already played out on it, and every kind
// there is as a picture, which is Start a game's own wall. Finished games are Who's won's.

/** What's on next for somebody here for a sport and no show (sport-first.tsx): not sent with this page, and fetched only for them. */
const SportWaiting = () => <div aria-busy className="mx-4 mb-7 h-[180px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />;
const SportFirst = dynamic(() => import("./sport-first").then((m) => m.SportFirst), { loading: SportWaiting });
/** A sport is theirs and no show is, watched or played on. */
const sportAlone = (home: Home) => home.sports === true && !home.shows.some((s) => s.show.kind !== "sport");

/** How tall the page was as somebody left it for a game: held as it comes back, so it's scrolled to where they were before its pictures are up again. */
let tall = 0;

export function GamesPage() {
  const { data: home } = useHome();
  const couch = useCurrentCouch(home);
  const { data: hub, isError: noHub } = useCouchHub(couch?.id ?? null);
  const look = usePeopleLook((couch?.members ?? []).map((x) => ({ id: x.userId, name: x.name })));
  const ons = useOns(home);
  const nav = useNav();
  const top = useTop();
  const page = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = page.current;
    if (!el) return;
    if (tall) el.style.minHeight = `${tall}px`;
    const done = setTimeout(() => (el.style.minHeight = ""), 1500);
    const ro = new ResizeObserver(() => (tall = el.style.minHeight ? tall : el.offsetHeight));
    ro.observe(el);
    return () => (clearTimeout(done), ro.disconnect());
  }, []);
  return (
    <div ref={page} data-games-page className="pb-[104px]" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
      <LookProvider look={look}>
        <header className="flex h-[60px] items-center gap-1 px-2">
          <button type="button" aria-label="Back" data-games-back onClick={() => nav.back(paths.home)} className="nd-press grid size-11 place-items-center rounded-[3px] focus-visible:outline-2 focus-visible:outline-foreground">
            <ChevronLeft className="size-6" strokeWidth={2.5} aria-hidden />
          </button>
          <h1 className="type-title leading-none" style={{ fontSize: 34 }}>Games</h1>
          {top === "a" && <WhosWon hub={hub} className="ml-auto mr-2" />}
        </header>
        {home ? (
          <>
            {top ? <LiveDoor way={top} home={home} couch={couch} hub={hub} /> : <OnNow home={home} couch={couch} hub={hub} />}
            <YourGames home={home} hub={hub} couch={couch} named={top === "a"} />
            {sportAlone(home) && <TheirSport couch={couch} home={home} />}
            <NewGame key={couch?.id ?? "alone"} home={home} hub={hub ?? (noHub ? { games: [] } : null)} couch={couch} ons={ons} />
          </>
        ) : (
          // Opened straight onto it: whether there are any games of theirs to lead with isn't known yet, so nothing's named.
          <div aria-busy className="mx-4 h-[560px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />
        )}
      </LookProvider>
    </div>
  );
}

function TheirSport({ home, couch }: { home: Home; couch: ReturnType<typeof useCurrentCouch> }) {
  const follows = useYourTeams().data;
  if (!follows) return <SportWaiting />;
  const leagues = [...new Set([...home.shows.flatMap((s) => (s.sportsLeague ? [s.sportsLeague] : [])), ...follows.leagues, ...follows.teams.map((t) => t.league)])];
  return <SportFirst leagues={leagues} couch={couch} />;
}
