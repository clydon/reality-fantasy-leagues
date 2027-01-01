"use client";

// Out of a hat, before there is one (docs/design-round/award-shows-spec.md, "The three games played with films"): everything that's up for an award, edge to edge, what the game is in a line, and one tap.
// There's nothing to choose. The dealing itself is the game's own first page, once whoever's playing is in.
/* eslint-disable @next/next/no-img-element -- TMDB's pictures, in the sizes they come in */
import { Dialog } from "@base-ui/react/dialog";
import { ChevronLeft } from "lucide-react";
import { lockTime } from "../clock";
import { wordsFor } from "../show/ballot/films/films";
import { FitLine } from "../show/ballot/parts";
import { sized } from "../show/ballot/pictures";
import { StartIt } from "./foot";
import { StartFrame } from "./frame";
import { hears, offOf, type On, type Setting } from "./setting";

export function FilmsStart({ open, onBack, on, x, busy, onStart, posters, when }: { open: boolean; onBack: () => void; on: On; x: Setting; busy: boolean; onStart: () => void; /** What's up for something in it, the ones up for the most first. */ posters: string[]; /** When it starts. */ when: string | null }) {
  const are = (on.input.pg.ctx as { works?: "films" | "shows" | "both" | false }).works || "films";
  const at = when && Number.isFinite(Date.parse(when)) ? lockTime(Date.parse(when)) : null;
  return (
    <StartFrame open={open} onClose={onBack} data="films-hat">
      <div data-one-page="films-hat" className="relative flex min-h-[100dvh] flex-col overflow-hidden">
        <div aria-hidden className="absolute inset-x-0 top-0 grid grid-cols-6 content-start gap-[2px]">{posters.slice(0, 48).map((src) => <img key={src} src={sized(src, "w185") ?? src} alt="" draggable={false} className="aspect-[2/3] w-full bg-card object-cover" />)}</div>
        <i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,9,14,.45),rgba(6,9,14,.05)_14%,transparent_30%,rgba(6,9,14,.72)_52%,var(--background)_66%)]" />
        <button type="button" data-start-back onClick={onBack} className="nd-press relative ml-1 mt-[calc(6px+env(safe-area-inset-top,0px))] flex h-11 w-fit items-center gap-1 px-2 text-row font-bold [text-shadow:0_1px_8px_rgba(0,0,0,.8)] focus-visible:outline-2 focus-visible:outline-foreground">
          <ChevronLeft className="size-6" aria-hidden />
          All games
        </button>
        <div className="relative mt-auto px-4 pb-[max(20px,env(safe-area-inset-bottom,0px))]">
          <Dialog.Title className="type-title"><FitLine sizes={[62, 60, 58, 56, 54, 52, 50]} leading={0.9}>{x.base.name}</FitLine></Dialog.Title>
          <p className="type-body mt-3 max-w-[330px]">{wordsFor(are).line}</p>
          <p className="type-body mt-2 mb-5 font-semibold">{on.input.show}{at && <>, <span className="whitespace-nowrap">{at}</span></>}</p>
          <StartIt when={hears(on, x.g.spec)} off={offOf(on, x, false)} busy={busy} onStart={onStart} />
        </div>
      </div>
    </StartFrame>
  );
}
