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
import { epName } from "@/lib/game/show-words";
import { openCouchSheet } from "../../couch/couch-sheets";
import { openStartGame, type StartAlso } from "../../couch/start-game";
import { useCouchHub, useStoryAhead } from "../../data";
import { Wall } from "../../play/new-game";
import { canDeal, Surprise } from "../../play/surprise";
import { Avatar } from "../../ui/bars";
import { Choices, worth } from "../story/choices";
import { MustPlate } from "../../ui/must-plate";
import { Btn } from "../../ui/parts";
import { couchPeople, type ShowData } from "../use-show";
import { LeadGround, LEAD_H, PlayHereWaiting } from "./play-here-waiting";

/** The kind that question is of, and what it's called everywhere. */
const SEE = "see";
const SEE_NAME = wayName(SEE) ?? BASES.find((b) => b.id === SEE)?.name ?? "";

/** Everybody else on the couch who watches it: who there is to play with. */
const others = (show: ShowData) => ((me) => (couchPeople(show, me) ?? []).filter((p) => p.userId !== me && p.watching))(show.home?.user.id ?? "");

/** Who it's with, by their faces; on your own, that. */
function With({ show, size = 26 }: { show: ShowData; size?: number }) {
  const xs = others(show);
  if (!xs.length) return <span className="text-row font-bold">On your own</span>;
  return (
    <span data-play-with={xs.length} className="flex items-center gap-1.5 text-row font-bold">
      with
      <span className="sr-only">{xs.map((p) => p.name).join(", ")}</span>
      {xs.slice(0, 4).map((p) => (
        <Avatar key={p.userId} id={p.userId} name={p.name} size={size} />
      ))}
      {xs.length > 4 && <span className="type-num text-num-row">+{xs.length - 4}</span>}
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
  const q = ahead.data ?? null;
  // On no couch: a game's played with one, so that's the thing to do, and it's said before anything's tapped.
  if (!couchId)
    return (
      <div data-play-here="no-couch">
        <Lead show={show} name={q ? SEE_NAME : undefined} aside={q ? epName(show.words, q.episode, "long") : undefined} title={q?.question ?? "Play it with your friends"}>
          <MustPlate title="Start a couch" line={q ? "To play it with your friends" : undefined} data-play-start className="mt-4" onClick={() => openCouchSheet({ kind: "new" })} />
          <Btn wide className="mt-1.5" data-play-join onClick={() => openCouchSheet({ kind: "join" })}>
            I’ve got a code
          </Btn>
        </Lead>
      </div>
    );
  const start = (says?: string) => openStartGame({ seasonId, couchId, ready: SEE, ...(says && q ? { said: { episode: q.episode, question: q.question, options: q.options, says } } : {}) });
  return (
    <div data-play-here={q ? "question" : "wall"}>
      {q ? (
        <Lead show={show} name={SEE_NAME} aside={epName(show.words, q.episode, "long")} title={q.question} under={worth(q.points)}>
          <div className="mt-4" data-lead-choices={q.options.length}>
            <Choices big seasonId={seasonId} item={{ id: "ahead", question: q.question, shape: null, choices: q.options }} on={[]} me={null} onPick={start} />
          </div>
          <MustPlate title="Play it" data-play-start end={<With show={show} />} className="mt-1.5" onClick={() => start()} />
        </Lead>
      ) : null}
      {under}
      {here && canDeal(here) && (
        <div ref={played} className={`scroll-mt-2 ${q ? "pt-7" : ""}`}>
          <Surprise show={here} couchId={couchId} couch={show.couch?.members.length ?? 1} mine={mine} hear={hear} door={null} tight />
        </div>
      )}
      {/* (Finding one brings the pictures up under it, clear of the keyboard.) */}
      <section ref={wall} aria-label={q ? "More games" : "Every game"} className="scroll-mt-2 px-4 pt-7" onFocusCapture={(e) => (e.target as Element).matches("[data-find]") && wall.current?.scrollIntoView({ block: "start" })}>
        <div className="mb-3 flex min-h-[26px] items-center justify-between gap-3">
          <h2 className="type-section">{q ? "More games" : "Every game"}</h2>
          {!q && others(show).length > 0 && <With show={show} />}
        </div>
        <Wall seasonId={seasonId} couchId={couchId} on={q ? LED : OVER} also={also} door={null} shuffle={deals ? shuffle : undefined} />
      </section>
    </div>
  );
}
const OVER = { findOver: true };
const LED = { findOver: true, led: SEE };
