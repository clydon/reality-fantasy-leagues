"use client";

import { useLayoutEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { ChevronLeft } from "lucide-react";
import { useCouchHub, useCurrentCouch, useHome, useYourTeams, type CouchHub, type Home } from "../data";
import { OpenLobbies } from "../lobbies/from-games";
import { useNav } from "../nav";
import { paths } from "../routes";
import { LookProvider, usePeopleLook } from "../show/people-look";
import { NewGame, useOns } from "./new-game";
import { useYourItems, WhosWon, YourGames } from "./your-games";
import { PlayLive, RejoinHere } from "./play-live";
import { useBacks } from "../ui/rejoin";

// Games, behind the button on Home's bar (docs/PLAN-play.md, "One picker"; the user, 2026-12-25, on the page before it: "leaves me at a page I just feel... meh"). In this order: playing live
// (play-live.tsx: the user, 2026-12-28); how your games stand, with everybody's faces on them (your-games.tsx); the open lobbies; then something new to play (new-game.tsx), on the show or the sport you pick there: one kind already played out on it, and every kind there is as a picture, which is Start a game's own wall. Finished games are Who's won's.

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
          <WhosWon hub={hub} />
        </header>
        <RejoinHere />
        {home ? (
          <>
            <Yours home={home} hub={hub} couch={couch} />
            <OpenLobbies home={home} />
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

/** Playing live, and then their games under their own heading. One yellow in the first view: where a game of theirs needs them now it's that card's, or a room's to go back to, and Join is blue. */
function Yours({ home, hub, couch }: { home: Home; hub: CouchHub | undefined; couch: ReturnType<typeof useCurrentCouch> }) {
  const items = useYourItems(home, hub, couch);
  const back = useBacks().length > 0;
  // (What needs them is first in the row; before the row's known, whatever Home says is waiting on them.)
  const due = items ? !!items[0]?.due.length : home.moves.some((m) => m.kind !== "results");
  return (
    <>
      <PlayLive home={home} quiet={back || due} />
      {(!items || items.length > 0) && (
        <div className="mb-2.5 flex items-center justify-between px-4">
          <h2 className="type-section leading-none">Your games</h2>
          {items && <span data-games-going={items.length} className="text-body-small font-semibold leading-none text-muted-foreground">{items.length} going</span>}
        </div>
      )}
      <YourGames items={items} home={home} hub={hub} couch={couch} />
    </>
  );
}

function TheirSport({ home, couch }: { home: Home; couch: ReturnType<typeof useCurrentCouch> }) {
  const follows = useYourTeams().data;
  if (!follows) return <SportWaiting />;
  const leagues = [...new Set([...home.shows.flatMap((s) => (s.sportsLeague ? [s.sportsLeague] : [])), ...follows.leagues, ...follows.teams.map((t) => t.league)])];
  return <SportFirst leagues={leagues} couch={couch} />;
}
