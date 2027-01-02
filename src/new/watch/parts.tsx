"use client";

// Where you are, at the top of a watch along, and how late its talk runs (docs/design-round/watch-along-one-spec.md): the same block for a show and a game, whoever it's with. Running, stopped, over, and covered because nobody's
// touched it. What each says is its page's (show/watch-along.tsx, sports/live-view.tsx); the rules of the clock are lib/game/tv-clock.ts's.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FastForward, Pause, Pencil, Play, X } from "lucide-react";
import { Avatar } from "../ui/bars";
import { isBotSeat } from "../ui/bot-seats";
import { Glass } from "../sip/glass";
import { FitFirst, FitLine } from "../ui/fit-line";

export const RING = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
export interface Who { id: string; name: string }
const Face = ({ w, size }: { w: Who; size: number }) => <Avatar id={w.id} name={w.name} size={size} bot={isBotSeat(w.id)} />;

/** What's on the remote: two triangles. */
export const Forward = ({ className = "size-[17px]" }: { className?: string }) => <FastForward className={`flex-none fill-current ${className}`} strokeWidth={0} aria-hidden />;

/* ---- 1. Where you are ---- */
/** More faces than there's room for: one line, slid along, the last cut by the edge. */
const SLIDE = "flex min-w-0 overflow-x-auto overscroll-x-contain [scrollbar-width:none]";
/** Who's with you, in the line under what's on: their faces, then the one thing worth saying about them, the fullest way there's room for. More than a few, and it's their faces. */
export function With({ who, words, signal = false }: { who: Who[]; words: string[]; /** What's said is that there's none, or that something's waiting for it. */ signal?: boolean }) {
  if (who.length > 3)
    return (
      <span data-slides className={`-mr-2.5 mt-1 h-5 gap-1.5 self-stretch ${SLIDE}`}>
        {who.map((w) => <span key={w.id} className="flex-none"><Face w={w} size={20} /></span>)}
      </span>
    );
  return (
    <span className="mt-1 flex h-5 min-w-0 items-center gap-1.5 self-stretch">
      {who.map((w) => <Face key={w.id} w={w} size={20} />)}
      <span data-with-words data-signal={signal || undefined} className={`min-w-0 flex-1 text-detail ${signal ? "font-semibold text-foreground" : "text-muted-foreground"}`}><FitFirst>{words}</FitFirst></span>
    </span>
  );
}
/** `title`: an episode or a score; `time`: your clock or the game's. A tap on the left is who's with you, on the time where you are. */
export function Head({ title, by, time, jumps = 0, over = null, far, marks = [], ground, onWho, onTime, onPause, onLeave, attrs }: { title: ReactNode; by: ReactNode; time: string; /** It rolls when this goes up: the clock's been moved. */ jumps?: number; /** Over a game's clock: the down. */ over?: ReactNode; /** How far in, 0 to 1. */ far: number | null; marks?: number[]; /** The show's own colour, behind its name. */ ground?: string; /** Null: nobody's with them, and nobody could be. */ onWho: (() => void) | null; /** Null before it's begun. */ onTime: (() => void) | null; onPause: (() => void) | null; onLeave: () => void; /** What the clock says, for whoever reads it (the checks). */ attrs?: Record<`data-${string}`, string | number | undefined> }) {
  const left = <>{title}{by}</>;
  return (
    <header className="flex-none" style={ground ? { background: `linear-gradient(90deg, ${ground} 0%, color-mix(in oklab, ${ground} 45%, transparent) 38%, transparent 72%)` } : undefined}>
      {/* (A phone as short as 640 gives its edges up: a question with chips needs all of what's under.) */}
      <div className="flex h-[74px] items-center gap-2.5 pl-3 pr-3 [@media(max-height:660px)]:h-16">
        <button type="button" aria-label="Leave the watch along" onClick={onLeave} className={`nd-press grid size-11 flex-none place-items-center rounded-full bg-card ${RING}`}>
          <X className="size-5" aria-hidden />
        </button>
        {onWho ? (
          <button type="button" data-who onClick={onWho} className={`nd-press flex h-14 min-w-0 flex-1 flex-col items-start justify-center rounded-[3px] text-left ${RING}`}>{left}</button>
        ) : (
          <span data-who className="flex h-14 min-w-0 flex-1 flex-col items-start justify-center">{left}</span>
        )}
        {time && <span className={`flex ${over ? "h-[58px]" : "h-12"} flex-none overflow-hidden rounded-[3px] bg-card`}>
          <button type="button" data-clock {...attrs} disabled={!onTime} aria-label={`${time}. Where you are`} onClick={onTime ?? undefined} className={`nd-press flex flex-col items-end justify-center ${over ? "gap-1.5 px-1.5" : "px-3"} ${RING}`}>
            {over}
            <b key={jumps} className={`type-num ${jumps ? "gl-roll" : ""} ${over ? "pr-1 text-body" : time.length > 7 ? "text-num-lead" : "text-headline-card"}`}>{time}</b>
          </button>
          {onPause && (
            <button type="button" data-pause aria-label="Pause" onClick={onPause} className={`nd-press grid w-12 place-items-center border-l-2 border-background ${RING}`}>
              <Pause className="size-6 fill-current" strokeWidth={0} aria-hidden />
            </button>
          )}
        </span>}
      </div>
      {far !== null && <Bar far={far} marks={marks} onTap={onTime ?? undefined} />}
    </header>
  );
}
/** To look at. A tap opens where you are, as the clock's does; it never drags: a thumb passing over it would be a spoiler. (The slider in there is this, grown: ui/slider.tsx.) */
function Bar({ far, marks, onTap }: { far: number; marks: number[]; onTap?: () => void }) {
  return (
    <span aria-hidden data-far onClick={onTap} className="relative mx-3 block h-1 cursor-pointer rounded-[2px] bg-card before:absolute before:inset-x-0 before:-bottom-2.5 before:-top-2">
      <i className="absolute inset-y-0 left-0 rounded-[2px] bg-edge" style={{ width: `${far * 100}%` }} />
      {marks.map((m, i) => (
        <i key={i} data-pin className="absolute -top-[3px] h-2.5 w-[3px] rounded-[1px] bg-foreground" style={{ left: `calc(${m * 100}% - 1px)` }} />
      ))}
    </span>
  );
}

/* ---- Stopped: the same place, yellow ---- */
/** Paused, or finished. Paused, all of it is one button that goes on. */
export function Stopped({ title, by, time, word = "Paused", go = "Watch", under, onSet, onGo, onLeave, onDone, done }: { title: ReactNode; by: ReactNode; /** Why it's stopped: "Dev paused", "Put your TV at". */ word?: string; /** What the way on is called. */ go?: string; time: string; /** A sport's last play. */ under?: string; /** What their television says: paused is when its own bar's up. */ onSet?: () => void; onGo: () => void; onLeave: () => void; onDone: () => void; /** "Finish Episode 9"; null where finishing isn't the thing. */ done: string | null }) {
  // (It comes up under the thumb that stopped it: the second of two taps starts nothing.)
  const since = useRef(Infinity);
  useEffect(() => {
    since.current = performance.now();
  }, []);
  const once = (f?: () => void) => (e: { timeStamp: number }) => void (e.timeStamp - since.current > 450 && f?.());
  return (
    <div className="flex-none">
      <div data-stopped={word} className="relative bg-chyron text-chyron-foreground">
        <button type="button" data-go aria-label={`${word} at ${time}. ${go}`} onClick={once(onGo)} className="nd-press block w-full px-4 pb-4 pt-[72px] text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-black">
          <span className="flex items-end gap-3">
            <span className="min-w-0 flex-1">
              <b className="type-caption block text-num-lead">{word}</b>
              <span data-stopped-at className="wl-held mt-1 block">
                <FitLine sizes={[124, 112, 100, 88, 76]} className="type-num !leading-[.84]">{time}</FitLine>
              </span>
              {under && <span className="mt-2 block text-row font-bold leading-tight">{under}</span>}
            </span>
            <span className="grid flex-none justify-items-center gap-1.5">
              <span className="grid size-[76px] place-items-center rounded-full bg-chyron-foreground text-chyron">
                <Play className="ml-1 size-10 fill-current" strokeWidth={0} aria-hidden />
              </span>
              <b className="whitespace-nowrap text-row font-bold leading-none">{go}</b>
            </span>
          </span>
        </button>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[68px] items-center gap-2.5 px-3">
          <button type="button" aria-label="Leave the watch along" onClick={onLeave} className="nd-press pointer-events-auto grid size-11 flex-none place-items-center rounded-full bg-chyron-foreground text-foreground focus-visible:outline-2 focus-visible:outline-black">
            <X className="size-5" aria-hidden />
          </button>
          <span className="min-w-0 [&_[data-with-words]]:!text-chyron-foreground/85">
            {typeof title === "string" ? <b className="type-caption block text-num">{title}</b> : title}
            {by}
          </span>
          {onSet && <button type="button" data-set onClick={once(onSet)} className="nd-press pointer-events-auto ml-auto flex h-11 flex-none items-center gap-2 rounded-[3px] bg-chyron-foreground px-3.5 text-row font-bold text-foreground focus-visible:outline-2 focus-visible:outline-black">Set it<Pencil className="size-3.5" aria-hidden /></button>}
        </div>
      </div>
      {done && <Hold words={`Hold to ${done}`} onDone={onDone} />}
    </div>
  );
}
const HOLD_MS = 900;
/** Held down, and it fills: a tap does nothing but say so. */
export function Hold({ words, onDone, at = null }: { words: string; onDone: () => void; at?: number | null }) {
  const [down, setDown] = useState(false);
  const [tapped, setTapped] = useState(false);
  const fill = useRef<HTMLElement>(null);
  const since = useRef(0);
  useEffect(() => {
    if (!down) return;
    const id = window.setTimeout(onDone, HOLD_MS);
    return () => window.clearTimeout(id);
  }, [down, onDone]);
  const up = () => {
    if (down && performance.now() - since.current < HOLD_MS) setTapped(true);
    setDown(false);
  };
  return (
    <button
      type="button"
      data-finish
      onPointerDown={() => ((since.current = performance.now()), setDown(true))}
      onPointerUp={up}
      onPointerLeave={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative flex h-[52px] w-full touch-none select-none items-center justify-center overflow-hidden bg-card text-row font-bold ${RING}`}
    >
      <i ref={fill} aria-hidden className="absolute inset-0 origin-left bg-edge" style={{ transform: `scaleX(${at ?? (down ? 1 : 0)})`, transition: at !== null ? undefined : down ? `transform ${HOLD_MS}ms linear` : "transform 200ms" }} />
      <span className="relative">{tapped && !down ? "Hold it down a moment" : words}</span>
    </button>
  );
}

/** Done: the same place, in the page's own colour. */
export function Ended({ title, by, results, over, onResults, onOver, onLeave }: { title: ReactNode; by: ReactNode; results: string; over: string; onResults: () => void; onOver: () => void; onLeave: () => void }) {
  return (
    <div data-ended className="flex-none bg-card pb-3">
      <div className="flex h-[68px] items-center gap-2.5 px-3">
        <button type="button" aria-label="Leave the watch along" onClick={onLeave} className={`nd-press grid size-11 flex-none place-items-center rounded-full bg-background ${RING}`}>
          <X className="size-5" aria-hidden />
        </button>
        <span className="min-w-0 flex-1">
          {typeof title === "string" ? <b className="type-caption block text-num-lead">{title}</b> : title}
          {by}
        </span>
      </div>
      <div className={`grid gap-2 px-3 ${over ? "grid-cols-[1.35fr_1fr]" : ""}`}>
        <button type="button" data-results onClick={onResults} className={`nd-press h-14 rounded-[3px] bg-secondary text-body font-bold outline-1 -outline-offset-1 outline-edge ${RING}`}>{results}</button>
        {over && <button type="button" data-not-over onClick={onOver} className={`nd-press h-14 rounded-[3px] text-row font-semibold text-muted-foreground ${RING}`}>{over}</button>}
      </div>
    </div>
  );
}

/* ---- Coming back to it ---- */
const TIME = "type-num !leading-[.84]";
/** Untouched for twenty minutes, or left and come back to: nothing since is showing till they say where they are. */
export function Away({ title, by, at, now, unit = "", all = `Hold if you saw all of ${unit}`, onBack, onNow, onAll, onOther, onLeave }: { /** What's held for where there's nowhere on from here: it's over. */ all?: string; title: ReactNode; by: ReactNode; /** Where they last touched it. */ at: string; /** Where the clock's got to, or "Go to live"; null once it's over. */ now: string | null; /** What's being covered: "Episode 9". */ unit?: string; onBack: () => void; onNow: () => void; onAll: () => void; onOther: () => void; onLeave: () => void }) {
  return (
    <div data-away className="absolute inset-0 flex flex-col bg-background text-foreground">
      <div className="flex h-[74px] flex-none items-center gap-2.5 px-3">
        <button type="button" aria-label="Leave the watch along" onClick={onLeave} className={`nd-press grid size-11 flex-none place-items-center rounded-full bg-card ${RING}`}>
          <X className="size-5" aria-hidden />
        </button>
        <span className="min-w-0">
          {title}
          {by}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center px-4">
        <b className="type-caption block text-num-lead text-muted-foreground">You were last here at</b>
        <span data-last className="mt-3 block"><FitLine sizes={[148, 132, 116, 100, 84]} className={TIME}>{at}</FitLine></span>
        <span className="mt-5 block text-row text-muted-foreground">Nothing after that is showing.</span>
      </div>
      <div className="flex-none px-3 pb-3">
        <button type="button" data-back-to onClick={onBack} className="nd-press flex h-[76px] w-full items-center justify-center gap-3 rounded-[3px] bg-chyron type-caption text-num-lead text-chyron-foreground focus-visible:outline-2 focus-visible:outline-foreground">
          <Play className="size-7 fill-current" strokeWidth={0} aria-hidden />
          Back to {at}
        </button>
        <span className="mt-2 block overflow-hidden rounded-[3px]">
          {now ? <button type="button" data-now onClick={onNow} className={`nd-press h-[60px] w-full rounded-[3px] bg-card text-body font-bold ${RING}`}>{now}</button> : <Hold words={all} onDone={onAll} />}
        </span>
        <button type="button" data-other-time onClick={onOther} className={`nd-press mt-1 h-12 w-full rounded-[3px] text-row font-semibold text-muted-foreground ${RING}`}>Somewhere else</button>
      </div>
    </div>
  );
}
/** Gone a few minutes, the same question where the talk would go on. */
export function Gone({ at, now, onBack, onNow }: { at: string; now: string; onBack: () => void; onNow: () => void }) {
  return (
    <div data-gone className="mx-3 mb-2.5 mt-2 flex-none rounded-[4px] bg-plate p-3 text-plate-foreground">
      <b className="type-caption block pb-2.5 text-num">You were last here at {at}</b>
      <span className="grid grid-cols-2 gap-2">
        {([["back", `Back to ${at}`, onBack], ["now", now, onNow]] as const).map(([k, words, go]) => (
          <button key={k} type="button" data-gone-to={k} onClick={go} className={`nd-press h-[52px] rounded-[3px] bg-plate-foreground/10 text-body font-bold ${RING}`}>{words}</button>
        ))}
      </span>
    </div>
  );
}

/* ---- How late the talk runs ---- */
/** Just moved: what was done, said, and which way. `way`: 0 where nothing did. */
export interface Moved { words: string; way: number; /** What that leaves, where it's the talk that was moved and not the clock: there's nothing of theirs to set. */ under?: string }
const PLATE = "grid h-9 items-center justify-items-center rounded-[3px] px-3 text-row font-bold max-[374px]:px-2";
/** A place on the line that turns into Undo and back, in the same width so nothing beside it moves. Just turned, it hears nothing for a moment: nobody means one thing and gets the other. */
function Turns({ undo, name, says = "", widest = [], plate, onTap, onUndo, children }: { undo: boolean; name: "soon" | "skipped" | "closer"; /** What's on it, where that changes. */ says?: string; /** The longest it gets. */ widest?: string[]; plate: string; onTap: (e: { timeStamp: number }) => void; onUndo: () => void; children: ReactNode }) {
  const now = undo ? "Undo" : says;
  const was = useRef(now), deaf = useRef(-900);
  useEffect(() => {
    if (was.current === now) return;
    was.current = now;
    deaf.current = performance.now();
  }, [now]);
  return (
    <button type="button" {...{ [undo ? "data-late-undo" : `data-${name}`]: "" }} onClick={(e) => {
      if (e.timeStamp - deaf.current < 900) return;
      // (Twice in a second is once; Too soon? alone is tapped as often as it takes.)
      if (undo || name !== "soon") deaf.current = e.timeStamp;
      if (undo) onUndo();
      else onTap(e);
    }} className={`nd-press flex h-11 flex-none items-center rounded-[3px] px-1 max-[374px]:px-0.5 ${RING}`}>
      <span className={`${PLATE} ${plate}`}>
        <span className={`col-start-1 row-start-1 flex items-center gap-1.5 ${undo ? "invisible" : ""}`}>{children}</span>
        {widest.map((x) => <span key={x} aria-hidden className="invisible col-start-1 row-start-1 flex items-center gap-1.5"><Forward />{x}</span>)}
        {undo && <span className="col-start-1 row-start-1">Undo</span>}
      </span>
    </button>
  );
}
const SHORT = "Talk is late, on purpose";
/** Take a sip's list, by the people who are here (docs/design-round/take-a-sip-list-spec.md). */
function SipDoor({ onTap }: { onTap: () => void }) {
  return (
    <button type="button" data-sip-watch onClick={onTap} className={`nd-press -ml-1 flex h-11 flex-none items-center rounded-[3px] px-1 max-[374px]:-ml-0.5 max-[374px]:px-0.5 ${RING}`}>
      <span className={`${PLATE} whitespace-nowrap bg-secondary`}><span className="flex items-center gap-1.5"><span className="max-[374px]:hidden"><Glass size={18} /></span>Take a sip</span></span>
    </button>
  );
}
/** How much of the page the line over the talk takes (Late). */
export const LATE_PX = 48;
/** One short line over the talk, and the two ways to put the clock right: back half a minute, when something beat their television, as often as it's tapped; and where they can skip the ads, on past those they've just skipped.
 *  Tapped, it says what it did, with Set it under that; the one tapped stays where it is for another, and the other way's place is Undo. */
export function Late({ words, moved, onSoon, onUndo, onSet, lines = null, skip = null, sip = null }: { /** Null: what it always is, a minute. */ words: string | null; moved: Moved | null; onSoon: () => void; /** None where nothing moved. */ onUndo: (() => void) | null; /** What their television says, for whoever can see its clock. */ onSet: () => void; /** How late it is, in two short lines: where there are two buttons beside it. */ lines?: [string, string] | null; /** What they've skipped (a show), or skipped to (a game), and the tap that says so. `closer`: Too late?, where theirs has no ads. */ skip?: { words: string; widest?: string[]; closer?: boolean; /** As close as it goes: its place stays empty while what it did is said, so nothing's under a thumb that's still tapping. */ spent?: boolean; onTap: () => void } | null; /** Take a sip, once there's a list: it opens over this. */ sip?: (() => void) | null }) {
  const way = moved && onUndo ? moved.way : 0, undo = onUndo ?? (() => {});
  return (
    <div data-late className="mx-3 mt-1 flex h-11 flex-none items-center">
      {moved?.under ? (
        <span data-late-by className="flex h-11 min-w-0 flex-1 flex-col justify-center gap-[5px]">
          <b className="block w-full text-row font-bold leading-none"><FitLine sizes={[15, 14, 13, 12]}>{moved.words}</FitLine></b>
          <span className="whitespace-nowrap text-detail leading-none text-muted-foreground">{moved.under}</span>
        </span>
      ) : moved ? (
        <button type="button" data-late-set onClick={onSet} className={`nd-press flex h-11 min-w-0 flex-1 flex-col justify-center gap-[5px] rounded-[3px] text-left ${RING}`}>
          <b className="block w-full text-row font-bold leading-none"><FitLine sizes={[15, 14, 13, 12]}>{moved.words}</FitLine></b>
          <span className="flex h-[22px] w-fit items-center gap-1.5 rounded-[3px] bg-card px-2 text-body-small font-bold leading-none">Set it<Pencil className="size-3 text-muted-foreground" aria-hidden /></span>
        </button>
      ) : skip && sip ? (
        <span className="min-w-0 flex-1"><SipDoor onTap={sip} /></span>
      ) : skip || sip || lines ? (
        // (Short, and on two lines, where there's something beside it.)
        <span className="min-w-0 flex-1 text-detail leading-[1.25] text-muted-foreground">{(lines ?? (skip ? SHORT : (words ?? SHORT)).split(/(?<=,) /)).map((x) => <span key={x} className="block whitespace-nowrap">{x}</span>)}</span>
      ) : (
        <span className="min-w-0 flex-1 whitespace-nowrap text-body-small text-muted-foreground">{words ?? "Talk is a minute late, on purpose"}</span>
      )}
      {sip && !skip && !moved && <SipDoor onTap={sip} />}
      {skip?.spent ? (
        <span aria-hidden className={`${PLATE} invisible mx-1 max-[374px]:mx-0.5`}>{skip.words}</span>
      ) : skip ? (
        <Turns undo={way < 0} name={skip.closer ? "closer" : "skipped"} says={skip.words} widest={skip.widest} plate={skip.closer ? "bg-card" : "bg-secondary"} onTap={skip.onTap} onUndo={undo}>{!skip.closer && <Forward />}{skip.words}</Turns>
      ) : way !== 0 && (
        <Turns undo name="skipped" plate="bg-secondary" onTap={undo} onUndo={undo}>Undo</Turns>
      )}
      <span className="-mr-1 max-[374px]:-mr-0.5"><Turns undo={!!skip && way > 0} name="soon" plate="bg-card" onTap={onSoon} onUndo={undo}>Too soon?</Turns></span>
    </div>
  );
}
