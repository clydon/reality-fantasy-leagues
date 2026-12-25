"use client";

import { clockFor } from "../clock";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCouchHub, useCurrentCouch, useEarlyCouchReads, useHome } from "../data";
import { openStartGame } from "../couch/start-game";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Channels, ChannelsLoading } from "../hub/channels/channels";
import { CouchPages } from "../hub/couch-pages";
import { NotesBell } from "../hub/notes";
import { WatchAsk } from "../hub/watch-ask";
import { useMe } from "../session";
import { LookProvider, usePeopleLook } from "../show/people-look";
import { usePracticeReveal, withPracticeReveal } from "../tour/practice-shows";
import { Tour } from "../tour/tour";
import { TopBar } from "../ui/bars";
import { Btn, EmptyState } from "../ui/parts";

// Home (/home; docs/PLAN-hub.md): Channels, one thing I watch filling the phone and a row of posters to change it (hub/channels/), whoever I am: somebody with
// nothing to put up yet has its first page (hub/channels/first-page.tsx). Round it, what's opened over it by address (the couch's pages, the tour, Start a game)
// and what it asks once (hub/watch-ask.tsx). The couch's own numbers (couch-hub.ts) come in one read beside the home's.

export function HomeScreen() {
  // Times as people say them again, after a sport's pages (clock.ts).
  clockFor(false);
  const { data: read, error, refetch } = useHome();
  // Said till Home's here: a part of the page made after it failed asks again by itself, and while it does the read has forgotten it had.
  const [failed, setFailed] = useState<string | null>(null);
  if (error && failed !== error.message) setFailed(error.message);
  // The tour's reveal step: Home as it is when results are waiting (tour/practice-shows.ts), for that step alone.
  const practiceReveal = usePracticeReveal();
  const home = useMemo(() => (read && practiceReveal ? withPracticeReveal(read, practiceReveal) : read), [read, practiceReveal]);
  const couch = useCurrentCouch(home);
  // The couch's reads alongside the home's, not after it (data.ts).
  useEarlyCouchReads(read);
  const { data: hub } = useCouchHub(couch?.id ?? null);
  // BACKLOG 471 (12): one colour each for the couch's people on Home, and two letters where two share one: every face here reads the one look.
  const look = usePeopleLook((couch?.members ?? []).map((m) => ({ id: m.userId, name: m.name })));
  // The app icon's Start a game shortcut (manifest.ts): /home?start=1 opens it once Home's in, then drops the ask from the address.
  const startAsked = useSearchParams().get("start") === "1";
  // The couch's All games folded into the Games sheet (the census's second answer, Home's round): its old address opens the sheet
  // on Home, in the address's place.
  const allGamesAsked = useSearchParams().get("page") === "break";
  const router = useRouter();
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
  return (
    <div className="pb-[110px]" data-hub={home ? "channels" : undefined}>
      <LookProvider look={look}>
        {/* (A Home that only couldn't be read again stays as it is, as a show's pages do: kept-reads.tsx says so in words.) */}
        {home ? <Channels home={home} couch={couch} hub={hub} /> : failed ? <Unread why={failed} again={() => refetch()} /> : <ChannelsLoading />}
        {/* The first-time tour (docs/PLAN-first-time-tour.md), once it's asked for. */}
        <Tour home={home} hub={hub} solo={home?.couches.length === 0} />
      </LookProvider>
      <CouchPages home={home} couch={couch} hub={hub} />
      {home && <WatchAsk home={home} />}
    </div>
  );
}

/** It couldn't be read, and this phone has none of its own. */
function Unread({ why, again }: { why: string; again: () => Promise<unknown> }) {
  const me = useMe();
  const nav = useNav();
  return (
    <>
      <TopBar me={me} bell={<NotesBell />} onStart={() => nav.push(paths.games)} />
      <EmptyState title={me.face?.couch === false ? "Couldn’t load your shows" : "Couldn’t load your couch"} line={why} action={<Btn wide action={again}>Try again</Btn>} />
    </>
  );
}
