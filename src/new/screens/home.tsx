"use client";

import { clockFor } from "../clock";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCouchHub, useCurrentCouch, useEarlyCouchReads, useHome, type Couch, type CouchHub, type Home } from "../data";
import { openCouchSheet } from "../couch/couch-sheets";
import { openStartGame } from "../couch/start-game";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Channels, ChannelsLoading, hasChannels } from "../hub/channels/channels";
import { CouchPages, MoreOnTheCouch } from "../hub/couch-pages";
import { GuidePage, OnTvRow } from "../hub/guide";
import { ProfileSheet } from "../hub/profile";
import { Feed, GetGoing, nextShow, StatusLine, UpNext } from "../hub/sections";
import { ChampionPlate, championOf } from "../hub/champion";
import { SoloHub } from "../hub/solo-hub";
import { YourSportGames } from "../hub/your-sport-games";
import { LookProvider, usePeopleLook } from "../show/people-look";
import { ShowBands } from "../hub/bands";
import { ScoresStrip } from "../hub/scores-strip";
import { NotesBell } from "../hub/notes";
import { useMe } from "../session";
import { usePracticeReveal, withPracticeReveal } from "../tour/practice-shows";
import { Tour } from "../tour/tour";
import { TopBar } from "../ui/bars";
import { Loaded } from "../ui/loaded";
import { Btn, EmptyState } from "../ui/parts";

// The hub (/home; the mock's refine.js wireHub), in its two shapes, or solo (on no couch: hub/solo-hub.tsx, step 9 part 3):
//   grows with you: a new member's first week, or a couch with no games yet. The status line, Get the couch going
//     (a new couch), the couch's faces, Up next, your shows, the "you both watch" nudge, the guide and the streaming rail (step
//     14), what the couch is watching (step 10: where games start), the feed, and a note of what shows up as the couch plays.
//   focus first: the status line, the couch's faces (2026-11-01: each opens what they watch and how far they are), Up next,
//     who's on now (step 13 part 2), your shows, the "you both watch" nudge, the guide, the streaming rail, what the couch is
//     watching, the feed, and More on the couch (six pages, one tap each).
// The couch's own numbers (rankings, trophies, the feed, your numbers: couch-hub.ts) come in one read beside the home's.
// `?hub=focus`, `?hub=grow` (a new member) or `?hub=new` (a brand-new couch) shows that shape, for a look; with no couch
// it's always the solo hub.

const WEEK = 7 * 24 * 60 * 60 * 1000;

function grows(couch: Couch | null, meId: string) {
  if (!couch || couch.games.length === 0) return true;
  const joined = couch.members.find((m) => m.userId === meId)?.joinedAt;
  return !!joined && Date.now() - Date.parse(joined) < WEEK;
}

export function HomeScreen() {
  // Times as people say them again, after a sport's pages (clock.ts).
  clockFor(false);
  const me = useMe();
  const { data: read, error, refetch } = useHome();
  // The tour's reveal step: Home as it is when results are waiting (tour/practice-shows.ts), for that step alone.
  const practiceReveal = usePracticeReveal();
  const home = useMemo(() => (read && practiceReveal ? withPracticeReveal(read, practiceReveal) : read), [read, practiceReveal]);
  const couch = useCurrentCouch(home);
  // The couch's reads alongside the home's, not after it (data.ts).
  useEarlyCouchReads(read, me.hub === "channels");
  const { data: hub } = useCouchHub(couch?.id ?? null);
  const asked = useSearchParams().get("hub");
  const [profile, setProfile] = useState(false);
  const openProfile = useCallback(() => setProfile(true), []);
  const shape = home && home.couches.length === 0 ? "solo" : asked === "grow" || asked === "focus" ? asked : asked === "new" || grows(couch, me.id) ? "grow" : "focus";
  const newCouch = asked === "new" || (asked !== "grow" && (!couch || couch.games.length === 0));
  // BACKLOG 471 (12): one colour each for the couch's people on Home, and two letters where two share one (two blues, two F's on Your
  // shows' bands and the scores): every face here reads the one look.
  const look = usePeopleLook((couch?.members ?? []).map((m) => ({ id: m.userId, name: m.name })));
  // The app icon's Start a game shortcut (manifest.ts): /home?start=1 opens it once Home's in, then drops the ask from the address.
  const startAsked = useSearchParams().get("start") === "1";
  // The couch's All games folded into the Games sheet (the census's second answer, Home's round): its old address opens the sheet
  // on Home, in the address's place.
  const allGamesAsked = useSearchParams().get("page") === "break";
  const router = useRouter();
  const nav = useNav();
  const ready = !!home;
  useEffect(() => {
    if (!allGamesAsked || !ready) return;
    router.replace("/home");
    openStartGame({ couchId: couch?.id ?? null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allGamesAsked, ready]);
  useEffect(() => {
    if (!startAsked || !ready) return;
    openStartGame({ couchId: couch?.id ?? null });
    window.history.replaceState(window.history.state, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startAsked, ready]);
  // Which Home is theirs (user_settings.hub, 0497: Settings, Appearance): Channels, one show filling the phone (docs/PLAN-hub.md), unless
  // nobody here watches a show yet; the layout's own read says it before the home's is in, so neither shows in the other's place. A look
  // asked for by address (`?hub=`) is today's.
  // (Or nothing of theirs is on after all, a sport out of season and no show: known only once their sport's reads are in. Until they add one.)
  const [none, setNone] = useState<Home["shows"] | null>(null);
  const onNone = useCallback(() => setNone(read?.shows ?? null), [read]);
  const channels = !error && !asked && !(none && none.length === home?.shows.length) && (home ? (home.user.hub ?? null) : (me.hub ?? null)) === "channels" && (!home || hasChannels(home, couch));
  if (channels)
    return (
      <div className="pb-[110px]" data-hub={home ? "channels" : undefined}>
        <LookProvider look={look}>
          {home ? <Channels home={home} couch={couch} hub={hub} onProfile={openProfile} onNone={onNone} /> : <ChannelsLoading />}
          <Tour home={home} hub={hub} solo={shape === "solo"} />
        </LookProvider>
        <ProfileSheet open={profile} onOpenChange={setProfile} me={me} couch={couch} hub={hub} />
        <CouchPages home={home} couch={couch} hub={hub} />
        {home && <GuidePage home={home} couch={couch} />}
      </div>
    );
  return (
    <div className="pb-[110px]" data-hub={home ? shape : undefined}>
      <TopBar me={me} onProfile={() => setProfile(true)} bell={<NotesBell />} couch={couch ? { name: couch.name, onClick: () => openCouchSheet({ kind: "switch" }) } : null} onStart={() => nav.push(paths.games)} />
      {error ? (
        <EmptyState title="Couldn't load your couch" line={error.message} action={<Btn wide onClick={() => refetch()}>Try again</Btn>} />
      ) : (
        // The hub's sections, all at once once they're in (ui/loaded.tsx): the couch's numbers come in a read of their own.
        <Loaded fallback={<HomeSkeleton />}>
          <LookProvider look={look}>
          {/* Never a blank hub (the user, 2026-12-13: "I much rather a loading indicator than ever see a blank screen"): until the home is
              in, its loading look stays, past Loaded's 4 s too. */}
          {!home ? <HomeSkeleton /> : shape === "solo" ? (
            <SoloHub home={home} />
          ) : shape === "grow" ? (
            <GrowHub home={home} couch={couch} hub={hub} newCouch={newCouch} />
          ) : (
            <FocusHub home={home} couch={couch} hub={hub} />
          )}
          {/* The first-time tour (docs/PLAN-first-time-tour.md): once Home's shown, the first time, or asked for from Settings. */}
          <Tour home={home} hub={hub} solo={shape === "solo"} />
          </LookProvider>
        </Loaded>
      )}
      <ProfileSheet open={profile} onOpenChange={setProfile} me={me} couch={couch} hub={hub} />
      <CouchPages home={home} couch={couch} hub={hub} />
      {home && <GuidePage home={home} couch={couch} />}
    </div>
  );
}

// Since the design round's step 7 (docs/design-round/step7-hub-spec.md, -first-view.md): the next thing first (the status line
// folded into it; it stays only when there's no next thing), then On TV (the guide's door: the guide is its own page), then your
// people with their marks on the next thing's show (On now folded into their faces and On TV's cards), then your shows.
// Streaming moved into the guide (At your own pace).
function FocusHub({ home, couch, hub }: { home: Home; couch: Couch | null; hub: CouchHub | undefined }) {
  return (
    <>
      <Hero home={home} couch={couch} hub={hub} />
      <Middle home={home} couch={couch} hub={hub} />
      <Feed hub={hub} sports={home.shows.some((s) => s.show.kind === "sport")} />
      <MoreOnTheCouch home={home} hub={hub} />
    </>
  );
}

/** What follows the next thing (the design round's step 7): On TV (the guide's door), then your games' scores right under it at its
 *  height (docs/PLAN-sports-couch.md A1: hub/scores-strip.tsx), then Your shows as Bands (hub/bands.tsx; the user chose Bands over
 *  the posters, Your week, the couch first and Previously on). `after`: a new couch's first steps, before Your shows. */
function Middle({ home, couch, hub, after }: { home: Home; couch: Couch | null; hub: CouchHub | undefined; after?: ReactNode }) {
  return (
    <>
      <OnTvRow home={home} couch={couch} />
      {/* None of the strip's reads for someone with nothing of theirs a sport (the home's `sports`: BACKLOG 475). */}
      {home.sports !== false && <ScoresStrip home={home} couch={couch} />}
      <YourSportGames home={home} />
      {after}
      <ShowBands home={home} couch={couch} hub={hub} />
    </>
  );
}

/**
 * The next thing, and a season's champions (hub/champion.tsx, l1-views-shape.md §4): after your reveal of a season's last episode its
 * champion plate leads Home while nothing needs you (no results to reveal, no move due), the next thing under it; when something
 * does, the next thing leads and the champions follow. The plate goes once a game on that show starts again or you close it.
 */
function Hero({ home, couch, hub }: { home: Home; couch: Couch | null; hub: CouchHub | undefined }) {
  const up = nextShow(home);
  const champ = championOf(home, hub);
  const next = up ? <UpNext home={home} show={up} couch={couch} hub={hub} /> : <StatusLine home={home} />;
  if (!champ) return next;
  const needsYou = home.moves.length > 0 || home.shows.some((s) => s.results?.reveal);
  const plate = <ChampionPlate champ={champ} meId={home.user.id} couchId={couch?.id ?? null} />;
  return needsYou ? (
    <>
      {next}
      <div className="mt-3">{plate}</div>
    </>
  ) : (
    <>
      {plate}
      {up && <div className="mt-3">{next}</div>}
    </>
  );
}

function GrowHub({ home, couch, hub, newCouch }: { home: Home; couch: Couch | null; hub: CouchHub | undefined; newCouch: boolean }) {
  return (
    <>
      <Hero home={home} couch={couch} hub={hub} />
      {/* A new couch's first steps, under its people (step 7's check: above, they pushed On TV and the faces out of view). */}
      <Middle home={home} couch={couch} hub={hub} after={newCouch ? <GetGoing home={home} couch={couch} /> : undefined} />
      <Feed hub={hub} sports={home.shows.some((s) => s.show.kind === "sport")} />
      {/* Home's round: one More on the couch in every shape, its rows as their pages have something (the grow note's promises went). */}
      <MoreOnTheCouch home={home} hub={hub} />
    </>
  );
}

function HomeSkeleton() {
  return (
    <div aria-busy className="px-4 pt-2">
      {/* Said, not only drawn: a slow first read (a cold start) reads as loading, never as an empty hub. */}
      <p role="status" data-home-loading className="flex h-11 items-center gap-2.5 text-body-small font-semibold text-muted-foreground">
        <span className="size-4 flex-none animate-spin rounded-full border-2 border-border border-t-foreground motion-reduce:animate-none" aria-hidden />
        Loading your couch…
      </p>
      <div className="animate-pulse">
      <div className="mt-1 h-[290px] rounded-[4px] bg-card" />
      <div className="mt-3 h-[88px] rounded-[4px] bg-card" />
      <div className="mt-9 h-6 w-36 rounded-[3px] bg-card" />
      <div className="mt-4 flex gap-3">
        <div className="h-[232px] w-[164px] rounded-[4px] bg-card" />
        <div className="h-[232px] w-[164px] rounded-[4px] bg-card" />
      </div>
      </div>
    </div>
  );
}
