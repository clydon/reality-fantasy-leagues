"use client";

import { useState } from "react";
import { ChevronRight, Play, type LucideIcon } from "lucide-react";
import { useCouchSwitch, useCurrentCouch, useHome, useSetRecording, useSetWatching } from "../../data";
import { Faces } from "../../ui/bars";
import { JustMe, NOBODY } from "../../ui/just-me";
import { Btn } from "../../ui/parts";
import { KEPT_PLACE } from "@/lib/rejoin";
import { useOpenSportLive } from "../live-open";
import { useBack, useRejoin } from "../rejoin";
import { showScore } from "../scores";

// A matchup's ways on (docs/design-round/matchup-spec.md): Watch along, Just me, Show the score, a quiet row to somewhere else. Shared by the matchup's
// screen (screen.tsx) and by the page of any game made on one matchup (../one-matchup.tsx), so both hold and show a score the one way.

/** In, from a game's page: with the couch, who hear of it while it's `on`; or just you (just-me.ts), and nobody does. `just`: it's that already, whichever way
 *  you go in. `justMe`: null then, and where there's nobody to be told. `back`: into the lobby or
 *  room you were just in for it, while it's on. */
export function useWayIn(league: string, event: string, on: boolean) {
  const couch = useCurrentCouch(useHome().data);
  const open = useOpenSportLive();
  const setWatching = useSetWatching(couch?.id ?? null, league);
  const { just, turn } = useCouchSwitch(couch?.id ?? null, league, event);
  const watch = () => {
    if (couch && on) void setWatching(event, true).catch(() => {});
    open(league, event);
  };
  const justMe = () => {
    turn(false, on);
    open(league, event);
  };
  const was = useBack(on ? event : undefined);
  const rejoin = useRejoin();
  return { watch, just, back: was && { title: was.title, go: () => rejoin(was) }, justMe: just || (couch?.members.length ?? 0) < 2 ? null : justMe };
}

/** What's in the live view: the couch's chat beside the plays, for somebody on one. Whoever's only in somebody's game has the plays (docs/PLAN-ways-in.md). */
export const usePlaysAnd = (): string => (useHome().data?.couches.length ? "The plays and the couch's chat" : "The plays");

/** The one yellow while it's on (or, held, its way in at your own moment): Watch along, with who on the couch is watching. */
export function WatchPlate({ watching, way, held, behind }: { watching: { userId: string; name: string }[]; way: ReturnType<typeof useWayIn>; held: boolean; behind: string | null }) {
  // Never you by name ("Sam and Alex are in" on Alex's own page, back from it: 2026-12-23).
  const me = useHome().data?.user.id;
  const playsAnd = usePlaysAnd();
  const others = watching.filter((w) => w.userId !== me);
  const who = others.map((w) => w.name);
  // What it is before who's in it (the cold read: the play triangle said video; it's the plays as they happen and the couch's chat).
  const line = way.just ? NOBODY : held ? (behind ?? "At your own pace, score hidden") : who.length ? `Plays and chat · ${who.slice(0, 2).join(" and ")}${who.length > 2 ? ` +${who.length - 2}` : ""} ${who.length === 1 ? "is" : "are"} in` : playsAnd === "The plays" ? "Every play as it happens" : "Every play as it happens, and the couch's chat";
  if (way.back)
    return (
      <button type="button" data-matchup-watch data-rejoin onClick={way.back.go} className="nd-press mx-4 mt-5 flex min-h-[52px] w-[calc(100%-32px)] items-center gap-3 bg-chyron py-2 pl-3.5 pr-6 text-left text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%-12px)_100%,0_100%)]">
        <span className="min-w-0 flex-1">
          <span className="type-bar-title block leading-tight">{way.back.title}</span>
          <span className="block text-detail font-semibold opacity-80">{KEPT_PLACE}</span>
        </span>
        <ChevronRight className="size-6 flex-none" strokeWidth={2.75} aria-hidden />
      </button>
    );
  // One line high (the check: live, the yellow outweighed the score), who's watching beside the words; cut on the seam's slant.
  return (
    <button type="button" data-matchup-watch onClick={way.watch} className="nd-press mx-4 mt-5 flex min-h-[52px] w-[calc(100%-32px)] items-center gap-3 bg-chyron py-2 pl-3.5 pr-6 text-left text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%-12px)_100%,0_100%)]">
      <Play className="size-5 flex-none fill-current" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="type-bar-title block leading-tight">Watch along</span>
        <span className="block truncate text-detail font-semibold opacity-80">{line}</span>
      </span>
      {others.length > 0 && <Faces marks={others.map((w) => ({ userId: w.userId, name: w.name }))} ground="var(--chyron)" size={24} max={3} />}
    </button>
  );
}

/** A quiet way into the live view: before kickoff (it opens at kickoff) and after (every play, the couch's chat). */
export function QuietRow({ title, line, onClick, data, icon: Icon = Play }: { title: string; line: string; onClick: () => void; data: string; icon?: LucideIcon }) {
  return (
    <button type="button" data-matchup-quiet={data} onClick={onClick} className="nd-press flex min-h-[56px] w-full items-center gap-3 border-b border-border px-4 py-2 text-left">
      <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold">{title}</b>
        <span className="block truncate text-body-small text-muted-foreground">{line}</span>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Under the yellow, as quiet as each other: Watch along, where the yellow's the way back into a lobby; just me, and the score of a game held from you. */
export function OtherWays({ way, held, league, event }: { way: ReturnType<typeof useWayIn>; held: boolean; league: string; event: string }) {
  if (!way.justMe && !held && !way.back) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-6 px-4">
      {way.back && (
        <button type="button" data-matchup-watch-too onClick={way.watch} className="nd-press inline-flex h-11 items-center gap-1.5 text-body-small font-semibold">
          <Play className="size-4 fill-current" aria-hidden />
          <span className="underline underline-offset-[3px]">Watch along</span>
        </button>
      )}
      {way.justMe && <JustMe data="matchup-just-me" onClick={way.justMe} />}
      {held && <ShowAsk league={league} event={event} />}
    </div>
  );
}

/** Held: Show the score, which asks first, in place (the check: one stray tap under Watch along spoiled the game), and says its reach. */
function ShowAsk({ league, event }: { league: string; event: string }) {
  const setRecording = useSetRecording();
  const [asking, setAsking] = useState(false);
  const show = async () => {
    await showScore(event, league);
    void setRecording(event, league, false).catch(() => {});
  };
  return (
    <div className={asking ? "basis-full" : ""} data-matchup-show-ask={asking ? "asking" : undefined}>
      {asking ? (
        <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-body-small font-semibold">Show the score? Just for you</span>
          <Btn data-matchup-show action={show} busyLabel="Showing…" className="h-11 px-3">
            Show it
          </Btn>
          <button type="button" data-matchup-show-no onClick={() => setAsking(false)} className="nd-press inline-flex h-11 items-center px-2 text-body-small font-semibold text-muted-foreground">
            Not yet
          </button>
        </div>
      ) : (
        <button type="button" data-matchup-show-open onClick={() => setAsking(true)} className="nd-press inline-flex h-11 items-center text-body-small font-semibold underline underline-offset-[3px]">
          Show the score
        </button>
      )}
    </div>
  );
}
