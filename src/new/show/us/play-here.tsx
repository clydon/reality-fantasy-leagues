"use client";

// A show's Games tab while nobody's playing anything there (docs/PLAN-play.md, "A show nobody plays yet"; the user, 2026-12-26, of Harry Potter's: "still looks bleak"): what you could play, and with
// whom, in place of saying nobody is. It opens on the best there is for the show, in this order:
//   a question    "What happens next?", with one of the next episode's own questions on the show's picture. A tap on one of its choices is an answer already: it goes with them into the game
//   played out    one kind as it would have gone for you all so far (play/surprise.tsx), where there's one to show: under it, or first where there's nothing left to ask
// then Start a game's own wall, as on the Games page (play/new-game.tsx). Which of those it is, is asked of what the show is and what's been played back, never of its name. Nothing here writes
// anything or asks our bot for anything, and nothing's from past your own mark.

import { useCallback, useRef, useState, type ReactNode } from "react";
import { BASES } from "@/lib/game/start-gallery/index.js";
import { wayName } from "@/lib/game/start-gallery/menu.js";
import { epTitle } from "@/lib/game/show-words";
import { openStartGame, type StartAlso } from "../../couch/start-game";
import { useCouchHub, useSeasonStats, useStoryAhead } from "../../data";
import type { CastStats } from "@/lib/game/cast-stats";
import { Wall } from "../../play/new-game";
import { canDeal, Surprise } from "../../play/surprise";
import { Avatar } from "../../ui/bars";
import { Cast } from "../ballot/cast";
import { FitLine } from "../ballot/parts";
import { Choices, worth } from "../story/choices";
import { MustPlate } from "../../ui/must-plate";
import { couchPeople, type ShowData } from "../use-show";
import { LeadGround, LEAD_H, PlayHereWaiting } from "./play-here-waiting";

/** The kind that question is of, and what it's called everywhere. */
const SEE = "see";
const SEE_NAME = wayName(SEE) ?? BASES.find((b) => b.id === SEE)?.name ?? "";
/** An award show's: who's up for what is out, and everybody picks who wins (docs/PLAN-award-shows.md). */
const BALLOT = "winners";
const BALLOT_NAME = BASES.find((b) => b.id === BALLOT)?.name ?? "";

/** Everybody else on the couch who watches it: who there is to play with. */
const others = (show: ShowData) => ((me) => (couchPeople(show, me) ?? []).filter((p) => p.userId !== me && p.watching))(show.home?.user.id ?? "");

/** Who it's with, by their faces; on your own, that. */
function With({ show, size = 26, short }: { show: ShowData; size?: number; /** beside more words: the faces say it */ short?: boolean }) {
  const xs = others(show), few = short ? 2 : 4;
  if (!xs.length) return <span className="text-row font-bold">On your own</span>;
  return (
    <span data-play-with={xs.length} className="flex items-center gap-1.5 text-row font-bold">
      <span className={short ? "sr-only" : ""}>with</span>
      <span className="sr-only">{xs.map((p) => p.name).join(", ")}</span>
      {xs.slice(0, few).map((p) => (
        <Avatar key={p.userId} id={p.userId} name={p.name} size={size} />
      ))}
      {xs.length > few && <span className="type-num text-num-row">+{xs.length - few}</span>}
    </span>
  );
}

/** The show's picture, what's asked on it, and what to do about it. */
function Lead({ show, name, aside, title, under, children }: { show: ShowData; /** Which game it is. */ name?: string; aside?: string; title: string; /** What a right one's worth. */ under?: string; children: ReactNode }) {
  return (
    <section data-play-lead={name ? SEE : "couch"} aria-label={name ?? title} className="relative isolate flex flex-col overflow-hidden px-4" style={{ minHeight: LEAD_H }}>
      <LeadGround show={show} />
      {name && (
        <p className="pt-3.5 text-row font-bold [text-shadow:0_1px_10px_rgba(0,0,0,.9)]">
          {name} {aside && <span className="font-normal text-white/80">{aside}</span>}
        </p>
      )}
      <div className="mt-auto pt-24">
        <h2 className="text-headline-card font-bold leading-[1.06] tracking-[-.015em] text-balance [text-shadow:0_2px_16px_rgba(0,0,0,.7)] max-[359px]:text-num-lead">{title}</h2>
        {under && <p className="mt-1 text-row font-semibold text-white/80">{under}</p>}
      </div>
      {children}
    </section>
  );
}

/** An award show's ballot, over its nominees' faces. */
function BallotLead({ show, onStart }: { show: ShowData; onStart: () => void }) {
  const stats = useSeasonStats(show.header?.seasonId ?? "", show.couch?.id ?? null).data as CastStats | undefined;
  const faces = stats?.nominees ?? [], awards = show.header?.awards ?? 0;
  return (
    <section data-play-lead={BALLOT} aria-label={BALLOT_NAME} className="relative isolate flex flex-col overflow-hidden px-4" style={{ minHeight: LEAD_H }}>
      {faces.length > 1 ? (
        <>
          <span className="absolute inset-x-0 top-0 -z-10 h-[76.5%]"><Cast faces={faces} /></span>
          <span aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[76.7%] bg-[linear-gradient(180deg,rgba(8,10,16,.3)_0%,rgba(8,10,16,.05)_30%,rgba(8,10,16,.35)_56%,var(--background)_98%)]" />
        </>
      ) : (
        <LeadGround show={show} />
      )}
      <div className="mt-auto pb-3 pt-24">
        <h2 className="type-title"><FitLine two="first" sizes={[56, 50, 44]} leading={0.86}>{BALLOT_NAME}</FitLine></h2>
        <p className="type-body mt-2 font-semibold">Who wins each of the {awards} awards?</p>
      </div>
      <MustPlate title="Make your picks" data-play-start end={<With show={show} short />} className="mt-1.5" onClick={onStart} />
    </section>
  );
}

/** `under`: what stands between what it leads with and the wall (a night you watch together). `also`: what else there is to start here, a row each over the pictures. */
export function PlayHere({ show, also, under }: { show: ShowData; also?: StartAlso[]; under?: ReactNode }) {
  const seasonId = show.header?.seasonId ?? "";
  const couchId = show.couch?.id ?? null;
  const ahead = useStoryAhead(seasonId);
  const hub = useCouchHub(couchId);
  const mine = hub.data?.games ?? (hub.isError ? [] : null);
  const here = show.home?.shows.find((s) => s.seasonId === seasonId) ?? null;
  // Another to deal, while there is one: the wall's Shuffle deals it and comes up to it, as on the Games page.
  const played = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLElement>(null);
  const deal = useRef<(() => void) | null>(null);
  const [deals, setDeals] = useState(false);
  const hear = useCallback((f: () => void) => {
    deal.current = f;
    setDeals(true);
    return () => ((deal.current = null), setDeals(false));
  }, []);
  const shuffle = useCallback(() => {
    deal.current?.();
    played.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }, []);
  if (ahead.isLoading || !show.home) return <PlayHereWaiting show={show} />;
  const ballot = show.header?.show.kind === "awards" && (show.header.awards ?? 0) > 0 && !show.latestAired;
  const q = ballot ? null : (ahead.data ?? null);
  const start = (says?: string) => openStartGame({ seasonId, couchId, ready: SEE, ...(says && q ? { said: { episode: q.episode, question: q.question, options: q.options, says } } : {}) });
  return (
    <div data-play-here={ballot ? "ballot" : q ? "question" : "wall"}>
      {ballot ? (
        <BallotLead show={show} onStart={() => openStartGame({ seasonId, couchId, ready: BALLOT })} />
      ) : q ? (
        <Lead show={show} name={SEE_NAME} aside={epTitle(show.words, q.episode, "long")} title={q.question} under={worth(q.points)}>
          <div className="mt-4" data-lead-choices={q.options.length}>
            <Choices big seasonId={seasonId} item={{ id: "ahead", question: q.question, shape: null, choices: q.options }} on={[]} me={null} onPick={start} />
          </div>
          <MustPlate title="Play it" data-play-start end={<With show={show} />} className="mt-1.5" onClick={() => start()} />
        </Lead>
      ) : null}
      {under}
      {here && couchId && canDeal(here) && (
        <div ref={played} className={`scroll-mt-2 ${q || ballot ? "pt-7" : ""}`}>
          <Surprise show={here} couchId={couchId} couch={show.couch?.members.length ?? 1} mine={mine} hear={hear} door={null} tight />
        </div>
      )}
      {/* (Finding one brings the pictures up under it, clear of the keyboard.) */}
      <section ref={wall} aria-label={q || ballot ? "More games" : "Every game"} className="scroll-mt-2 px-4 pt-7" onFocusCapture={(e) => (e.target as Element).matches("[data-find]") && wall.current?.scrollIntoView({ block: "start" })}>
        <div className="mb-3 flex min-h-[26px] items-center justify-between gap-3">
          <h2 className="type-section">{q || ballot ? "More games" : "Every game"}</h2>
          {!q && !ballot && others(show).length > 0 && <With show={show} />}
        </div>
        <Wall seasonId={seasonId} couchId={couchId} on={ballot ? LED_BALLOT : q ? LED : OVER} also={also} door={null} shuffle={deals ? shuffle : undefined} />
      </section>
    </div>
  );
}
const OVER = { findOver: true };
const LED = { findOver: true, led: SEE };
const LED_BALLOT = { findOver: true, led: BALLOT };
