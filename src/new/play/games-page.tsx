"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ChevronLeft } from "lucide-react";
import { useCouchHub, useCurrentCouch, useHome, useYourTeams, type Home } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { LookProvider, usePeopleLook } from "../show/people-look";
import { NewGame, useOns } from "./new-game";
import { YourGames } from "./your-games";
import { OnNow } from "./on-now";
import { Surprise } from "./surprise";

// Games, behind the button on Home's bar (docs/PLAN-play.md, "Games, as built"; the user, 2026-12-25, on the page before it: "leaves me at a page I just feel... meh"). Three things, in this
// order: how your games stand, with everybody's faces on them (your-games.tsx); one kind already played out on a show of yours, and Surprise me for another (surprise.tsx); then every kind there is as a picture, on the show or the sport you choose (new-game.tsx), which is Start a game's
// own wall. Finished games are Who's won's.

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
  const { data: hub } = useCouchHub(couch?.id ?? null);
  const look = usePeopleLook((couch?.members ?? []).map((x) => ({ id: x.userId, name: x.name })));
  const ons = useOns(home);
  const nav = useNav();
  const page = useRef<HTMLDivElement>(null);
  // Surprise me's own way to deal another, for the foot's Shuffle: there while there's a card to deal.
  const deal = useRef<(() => void) | null>(null);
  const [deals, setDeals] = useState(false);
  const hear = useCallback((f: () => void) => {
    deal.current = f;
    setDeals(true);
    return () => ((deal.current = null), setDeals(false));
  }, []);
  const shuffle = useCallback(() => deal.current?.(), []);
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
        </header>
        {home ? (
          <>
            <OnNow home={home} couch={couch} hub={hub} />
            <YourGames home={home} hub={hub} couch={couch} />
            {sportAlone(home) && <TheirSport couch={couch} home={home} />}
            <Surprise home={home} hub={hub} couch={couch} hear={hear} />
            <NewGame key={couch?.id ?? "alone"} couch={couch} ons={ons} shuffle={deals ? shuffle : undefined} />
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
