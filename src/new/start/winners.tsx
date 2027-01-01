"use client";

// Pick the winners, before there is one (docs/design-round/award-shows-spec.md, "Two ways to play"): what it is, over its nominees' faces, and the one thing there is to choose, which is how it's won.
// The first's on already, so one tap starts it, on your first award. Everybody it's sent to goes straight to their picks.
import { Dialog } from "@base-ui/react/dialog";
import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { lockTime } from "../clock";
import { FitLine } from "../show/ballot/parts";
import { Cast } from "../show/ballot/cast";
import { StartIt } from "./foot";
import { StartFrame } from "./frame";
import { LONG, longOf, WAYS, type Way } from "./ways";
import { hears, offOf, type On, type Setting } from "./setting";

/** What five picks pay, from the likeliest to the least: seen, and not explained. */
const PAYS: Record<Way, number[]> = { right: [1, 1, 1, 1, 1], long: [1, 2, 4, 7, 10] };

/** One of the two, as large as the other. */
export function WayChoice({ w, on, small, onClick }: { w: Way; on: boolean; small?: boolean; onClick: () => void }) {
  const size = (v: number) => (w === "right" ? (small ? 28 : 36) : small ? 15 + v * 2 : `calc(${18 + v * 2.6}px + ${v * 1.4} * clamp(0px, (100dvh - 700px) / 60, 1px))`);
  return (
    <button type="button" role="radio" aria-checked={on} data-way={w} onClick={onClick} className={`nd-press flex w-full flex-1 flex-col justify-between px-4 pb-4 pt-3.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${small ? "min-h-[112px]" : "min-h-[124px] max-h-[186px]"} ${on ? "chosen" : "bg-card"}`}>
      <span>
        <b className={`type-section block ${on ? "" : "text-[#c9d1e0]"}`}>{WAYS[w].name}</b>
        <span className={`type-small mt-1.5 block ${on ? "text-[#dfe5f0]" : "text-muted-foreground"}`}>{WAYS[w].line}</span>
      </span>
      <span aria-hidden className={`flex items-end justify-between ${on ? "" : "opacity-50"}`}>{PAYS[w].map((v, i) => <b key={i} className="type-score" style={{ fontSize: size(v), lineHeight: 0.8 }}>{v}</b>)}</span>
    </button>
  );
}

export function Winners({ open, onBack, on, x, onChange, busy, onStart, faces, when }: { open: boolean; onBack: () => void; on: On; x: Setting; onChange: (x: Setting) => void; busy: boolean; onStart: () => void; /** Who's up for something in it. */ faces: { name: string; photo: string }[]; /** When it starts. */ when: string | null }) {
  const spec = x.g.spec, way: Way = longOf(spec) ? "long" : "right";
  // Nobody's chances known: there are no long shots to pay more, so there's nothing to choose and the faces have the page.
  // (A short window, a small phone with its browser's bars: the name on one line, so the button's still on the screen.)
  const [low] = useState(() => typeof innerHeight === "number" && innerHeight < 640);
  const two = (on.input.pg.ctx as { chances?: boolean }).chances !== false;
  const off = offOf(on, x, false);
  const put = (w: Way) => onChange({ ...x, g: { ...x.g, spec: LONG(spec, w === "long") } });
  const at = when && Number.isFinite(Date.parse(when)) ? lockTime(Date.parse(when)) : null;
  return (
    <StartFrame open={open} onClose={onBack} data="winners">
      <div data-one-page="winners" className="relative flex min-h-[100dvh] flex-col overflow-hidden">
        <div className={`absolute inset-x-0 top-0 ${two ? "h-[300px]" : "h-[72%]"}`}><Cast faces={faces} /></div>
        <i aria-hidden className={`absolute inset-x-0 top-0 bg-[linear-gradient(180deg,rgba(6,9,14,.6),rgba(6,9,14,.1)_26%,rgba(6,9,14,.3)_50%,var(--background))] ${two ? "h-[301px]" : "h-[calc(72%+1px)]"}`} />
        <button type="button" data-start-back onClick={onBack} className="nd-press relative ml-1 mt-[calc(6px+env(safe-area-inset-top,0px))] flex h-11 w-fit items-center gap-1 px-2 text-row font-bold [text-shadow:0_1px_8px_rgba(0,0,0,.8)] focus-visible:outline-2 focus-visible:outline-foreground">
          <ChevronLeft className="size-6" aria-hidden />
          All games
        </button>
        <div className={`relative flex-none px-4 ${two ? "mt-[clamp(64px,calc(100dvh-650px),106px)] pb-4" : "mt-auto pb-3"}`}>
          <Dialog.Title className="type-title"><FitLine two={low ? false : "first"} sizes={low ? [48, 46, 44, 42, 40, 38] : [62, 56, 50]} leading={0.84}>{x.base.name}</FitLine></Dialog.Title>
          <p className="type-body mt-2.5 font-semibold">{on.input.show}{at && <>, <span className="whitespace-nowrap">{at}</span></>}</p>
        </div>
        {two ? (
          <div role="radiogroup" aria-label="How it’s won" className="relative flex min-h-0 flex-1 flex-col gap-[3px]">
            {(["right", "long"] as const).map((w) => <WayChoice key={w} w={w} on={way === w} onClick={() => put(w)} />)}
          </div>
        ) : (
          <p className="type-body relative px-4 pb-3 text-[#c9d1e0]">{WAYS.right.name}. {WAYS.right.line}</p>
        )}
        <div className="relative flex-none px-4 pb-[max(20px,env(safe-area-inset-bottom,0px))] pt-4">
          <StartIt does="Make your picks" when={hears(on, spec)} off={off} busy={busy} onStart={onStart} />
        </div>
      </div>
    </StartFrame>
  );
}
