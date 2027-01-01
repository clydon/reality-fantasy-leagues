"use client";

// The watch along's parts (docs/design-round/watch-along-one-spec.md), top to bottom, each drawn the same for a show and a sport, for friends and for somebody with no account.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, FastForward, Pause, Pencil, Play, Plus, Smile, SmilePlus, Undo2, X } from "lucide-react";
import { isBotSeat } from "../../ui/bot-seats";
import { Avatar } from "../../ui/bars";
import { FitLine } from "../../ui/fit-line";
import { Face } from "../../show/parts";
import { RedditMark } from "../../../play/room/foot";
import { ASKS, CAST, castOf, clock, didTo, likely, LENGTH, momentOf, nameOf, PEOPLE, signed, span, type Ask, type Call, type Cast, type Moment, type Said } from "./world";

const RING = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
export const Who = ({ id, size }: { id: string; size: number }) => <Avatar id={id} name={nameOf(id)} size={size} bot={isBotSeat(id)} />;
export const Photo = ({ c, className }: { c: Cast; className: string }) => <Face src={c.photo} name={c.full} className={`flex-none rounded-[2px] ${className}`} />;

/** What's on the remote: two triangles. */
export const Forward = ({ className = "size-[17px]" }: { className?: string }) => <FastForward className={`flex-none fill-current ${className}`} strokeWidth={0} aria-hidden />;

/* ---- 1. Where you are ---- */
/** More faces than there's room for: one line, slid along, the last cut by the edge. */
const SLIDE = "flex min-w-0 overflow-x-auto overscroll-x-contain [scrollbar-width:none]";
/** Who's with you, in the line under what's on: their faces, then the one thing worth saying about them. More than a few, and it's their faces. */
export function With({ who, words, short = words }: { who: string[]; words: string; /** On a phone under 375. */ short?: string }) {
  if (who.length > 3)
    return (
      <span data-slides className={`-mr-2.5 mt-1 h-5 gap-1.5 self-stretch ${SLIDE}`}>
        {who.map((w) => <span key={w} className="flex-none"><Who id={w} size={20} /></span>)}
      </span>
    );
  return (
    <span className="mt-1 flex h-5 min-w-0 items-center gap-1.5">
      {who.map((w) => (
        <Who key={w} id={w} size={20} />
      ))}
      <span className="min-w-0 whitespace-nowrap text-detail text-muted-foreground"><span className="max-[374px]:hidden">{words}</span><span className="min-[375px]:hidden">{short}</span></span>
    </span>
  );
}
/** `title`: an episode or a score; `time`: your clock or the game's. A tap on the left is who's with you, on the time where you are. */
export function Head({ title, by, time, jumps = 0, over = null, far, marks = [], ground, onWho, onTime, onPause, onLeave }: { title: ReactNode; by: ReactNode; time: string; /** It rolls when this goes up: the clock's been moved. */ jumps?: number; /** Over a game's clock: the down. */ over?: ReactNode; /** How far in, 0 to 1. */ far: number | null; marks?: number[]; /** The show's own colour, behind its name. */ ground?: string; onWho: () => void; onTime: () => void; onPause: (() => void) | null; onLeave: () => void }) {
  return (
    <header className="flex-none" style={ground ? { background: `linear-gradient(90deg, ${ground} 0%, color-mix(in oklab, ${ground} 45%, transparent) 38%, transparent 72%)` } : undefined}>
      <div className="flex h-[74px] items-center gap-2.5 pl-3 pr-3">
        <button type="button" aria-label="Leave the watch along" onClick={onLeave} className={`nd-press grid size-11 flex-none place-items-center rounded-full bg-card ${RING}`}>
          <X className="size-5" aria-hidden />
        </button>
        <button type="button" data-who onClick={onWho} className={`nd-press flex h-14 min-w-0 flex-1 flex-col justify-center rounded-[3px] text-left ${RING}`}>
          {title}
          {by}
        </button>
        <span className={`flex ${over ? "h-[58px]" : "h-12"} flex-none overflow-hidden rounded-[3px] bg-card`}>
          <button type="button" data-clock aria-label={`${time}. Where you are`} onClick={onTime} className={`nd-press flex flex-col items-end justify-center ${over ? "gap-1.5 px-1.5" : "px-3"} ${RING}`}>
            {over}
            <b key={jumps} className={`type-num ${jumps ? "gl-roll" : ""} ${over ? "pr-1 text-body" : time.length > 7 ? "text-num-lead" : "text-headline-card"}`}>{time}</b>
          </button>
          {onPause && (
            <button type="button" data-pause aria-label="Pause" onClick={onPause} className={`nd-press grid w-12 place-items-center border-l-2 border-background ${RING}`}>
              <Pause className="size-6 fill-current" strokeWidth={0} aria-hidden />
            </button>
          )}
        </span>
      </div>
      {far !== null && <Bar far={far} marks={marks} onTap={onTime} />}
    </header>
  );
}
/** To look at. A tap opens where you are, as the clock's does; it never drags: a thumb passing over it would be a spoiler. (The slider in there is this, grown: ui/slider.tsx.) */
function Bar({ far, marks, onTap }: { far: number; marks: number[]; onTap: () => void }) {
  return (
    <span aria-hidden data-far onClick={onTap} className="relative mx-3 block h-1 cursor-pointer rounded-[2px] bg-card before:absolute before:inset-x-0 before:-bottom-2.5 before:-top-2">
      <i className="absolute inset-y-0 left-0 rounded-[2px] bg-edge" style={{ width: `${far * 100}%` }} />
      {marks.map((m) => (
        <i key={m} className="absolute -top-[3px] h-2.5 w-[3px] rounded-[1px] bg-foreground" style={{ left: `calc(${m * 100}% - 1px)` }} />
      ))}
    </span>
  );
}

/* ---- Stopped: the same place, yellow ---- */
/** Paused, or finished. Paused, all of it is one button that goes on. */
export function Stopped({ title, by, time, word = "Paused", go = "Watch", under, onSet, onGo, onLeave, onDone, done }: { title: ReactNode; by: ReactNode; /** Why it's stopped: "Dev paused", "Put your TV at". */ word?: string; /** What the way on is called. */ go?: string; time: string; /** A sport's last play. */ under?: string; /** What their television says: paused is when its own bar's up. */ onSet?: () => void; onGo: () => void; onLeave: () => void; onDone: () => void; /** "Finish Episode 9"; null where finishing isn't the thing. */ done: string | null }) {
  return (
    <div className="flex-none">
      <div className="relative bg-chyron text-chyron-foreground">
        <button type="button" data-go aria-label={`${word} at ${time}. ${go}`} onClick={onGo} className="nd-press block w-full px-4 pb-4 pt-[72px] text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-black">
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
          <span className="min-w-0">
            <b className="type-caption block text-num">{title}</b>
            <span className="[&_span]:!text-chyron-foreground/80">{by}</span>
          </span>
          {onSet && <button type="button" data-set onClick={onSet} className="nd-press pointer-events-auto ml-auto flex h-11 flex-none items-center gap-2 rounded-[3px] bg-chyron-foreground px-3.5 text-row font-bold text-foreground focus-visible:outline-2 focus-visible:outline-black">Set it<Pencil className="size-3.5" aria-hidden /></button>}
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
          <b className="type-caption block text-num-lead">{title}</b>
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
export function Away({ title, by, at, now, unit = "", onBack, onNow, onAll, onOther, onLeave }: { title: ReactNode; by: ReactNode; /** Where they last touched it. */ at: string; /** Where the clock's got to, or "Go to live"; null once it's over. */ now: string | null; /** What's being covered: "Episode 9". */ unit?: string; onBack: () => void; onNow: () => void; onAll: () => void; onOther: () => void; onLeave: () => void }) {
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
          {now ? <button type="button" data-now onClick={onNow} className={`nd-press h-[60px] w-full rounded-[3px] bg-card text-body font-bold ${RING}`}>{now}</button> : <Hold words={`Hold if you saw all of ${unit}`} onDone={onAll} />}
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
export interface Moved { words: string; way: number }
const PLATE = "grid h-9 items-center justify-items-center rounded-[3px] px-3 text-row font-bold max-[374px]:px-2";
/** A place on the line that turns into Undo and back, in the same width so nothing beside it moves. Just turned, it hears nothing for a moment: nobody means one thing and gets the other. */
function Turns({ undo, name, says = "", widest = [], plate, onTap, onUndo, children }: { undo: boolean; name: "soon" | "skipped"; /** What's on it, where that changes. */ says?: string; /** The longest it gets. */ widest?: string[]; plate: string; onTap: (e: { timeStamp: number }) => void; onUndo: () => void; children: ReactNode }) {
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
      if (undo || name === "skipped") deaf.current = e.timeStamp;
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
/** One short line over the talk, and the two ways to put the clock right: back half a minute, when something beat their television, as often as it's tapped; and where they can skip the ads, on past those they've just skipped.
 *  Tapped, it says what it did, with Set it under that; the one tapped stays where it is for another, and the other way's place is Undo. */
export function Late({ words, moved, onSoon, onUndo, onSet, skip = null }: { /** Null: what it always is, a minute. */ words: string | null; moved: Moved | null; onSoon: () => void; /** None where nothing moved. */ onUndo: (() => void) | null; /** What their television says, for whoever can see its clock. */ onSet: () => void; /** What they've skipped (a show), or skipped to (a game), and the tap that says so. */ skip?: { words: string; widest?: string[]; onTap: () => void } | null }) {
  const way = moved && onUndo ? moved.way : 0, undo = onUndo ?? (() => {});
  return (
    <div data-late className="mx-3 mt-1 flex h-11 flex-none items-center">
      {moved ? (
        <button type="button" data-late-set onClick={onSet} className={`nd-press flex h-11 min-w-0 flex-1 flex-col justify-center gap-[5px] rounded-[3px] text-left ${RING}`}>
          <b className="block w-full text-row font-bold leading-none"><FitLine sizes={[15, 14, 13, 12]}>{moved.words}</FitLine></b>
          <span className="flex h-[22px] w-fit items-center gap-1.5 rounded-[3px] bg-card px-2 text-body-small font-bold leading-none">Set it<Pencil className="size-3 text-muted-foreground" aria-hidden /></span>
        </button>
      ) : skip ? (
        <span className="min-w-0 flex-1 text-detail leading-[1.25] text-muted-foreground"><span className="block whitespace-nowrap">Talk is late,</span><span className="block whitespace-nowrap">on purpose</span></span>
      ) : (
        <span className="min-w-0 flex-1 whitespace-nowrap text-body-small text-muted-foreground">{words ?? "Talk is a minute late, on purpose"}</span>
      )}
      {skip ? (
        <Turns undo={way < 0} name="skipped" says={skip.words} widest={skip.widest} plate="bg-secondary" onTap={skip.onTap} onUndo={undo}><Forward />{skip.words}</Turns>
      ) : way !== 0 && (
        <Turns undo name="skipped" plate="bg-secondary" onTap={undo} onUndo={undo}>Undo</Turns>
      )}
      <span className="-mr-1 max-[374px]:-mr-0.5"><Turns undo={!!skip && way > 0} name="soon" plate="bg-card" onTap={onSoon} onUndo={undo}>Too soon?</Turns></span>
    </div>
  );
}

/* ---- 2. Your night ---- */
/** How you stand, and who to root for. One row, one tap, and worth reading before it. */
export function Night({ up, of, was, root, onOpen, ring, lead = null, under = null }: { up: number | null; of: number; was: number; /** In place of how many you're winning. */ lead?: string | null; under?: string | null; root: { who: ReactNode; name: string; games: number } | null; onOpen: () => void; /** It just went up. */ ring?: boolean }) {
  const key = `${up}`;
  return (
    <button type="button" data-night onClick={onOpen} className={`nd-press mx-3 mt-2.5 flex h-[60px] flex-none items-center gap-2 rounded-[4px] bg-card pl-3.5 pr-1.5 text-left ${RING}`}>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-1.5 whitespace-nowrap">
          <b className="type-caption text-num">{lead ?? "Winning"}</b>
          {up !== null && <b key={key} className={`type-num text-num-lead ${ring ? "gl-roll" : ""}`}>{up}</b>}
          {up !== null && <span className="text-row text-muted-foreground">of {of}<span className="max-[374px]:hidden"> games</span></span>}
        </span>
        {(under || (up !== null && up !== was)) && <span className="mt-0.5 block text-detail text-muted-foreground">{under ?? `${up! > was ? "Up" : "Down"} from ${was} tonight`}</span>}
      </span>
      {root && (
        <span data-root className="flex flex-none items-center gap-2.5 text-right">
          <span>
            <span className="block text-detail text-muted-foreground">Root for</span>
            <b className="block text-body font-bold leading-tight">{root.name}</b>
          </span>
          {root.who}
        </span>
      )}
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/* ---- 4. The question ---- */
/** Answered with somebody's face: everybody still in, all of them in sight. */
export function AskCast({ a, mine, onSay, onSkip }: { a: Ask; mine: string | null; onSay: (who: string) => void; onSkip: () => void }) {
  return (
    <section data-ask={a.id} className="relative mx-3 mt-2.5 flex-none rounded-[4px] bg-plate px-2.5 pb-2.5 text-plate-foreground">
      <span className="flex h-14 items-center justify-between pl-1">
        <span><span className="block text-detail text-plate-muted">{a.lead}</span><b className="type-caption block text-num">{a.ask}</b></span>
        <button type="button" data-skip onClick={onSkip} className={`nd-press -mr-1 h-11 rounded-[3px] px-3 text-row font-bold text-plate-muted ${RING}`}>Skip</button>
      </span>
      <span className="grid grid-cols-5 gap-x-1.5 gap-y-1.5">
        {CAST.map((c) => (
          <button key={c.id} type="button" data-say={c.id} aria-label={c.full} aria-pressed={mine === c.id} onClick={() => onSay(c.id)} className={`nd-press relative block rounded-[3px] p-1 text-center ${mine === c.id ? "chosen" : ""} ${RING}`}>
            <Photo c={c} className="h-[52px] w-full" />
            <b className="mt-1 block h-4 overflow-hidden text-detail font-semibold leading-4"><FitLine sizes={[13, 12, 11]}>{c.name}</FitLine></b>
          </button>
        ))}
      </span>
    </section>
  );
}
/** What you said, till it's known, and whoever said the same. */
export function Riding({ c, words, others }: { c: Cast; words: string; others: string[] }) {
  const many = others.length > 3;
  return (
    <p data-riding className="mx-3 mt-1.5 flex h-11 flex-none items-center gap-2.5 overflow-hidden rounded-[4px] bg-card px-2.5 text-row">
      <Photo c={c} className="size-8" />
      <span className={`leading-tight ${many ? "flex-none whitespace-nowrap" : "min-w-0 flex-1"}`}><span className={`text-muted-foreground ${many ? "block text-detail leading-tight" : ""}`}>You guessed</span> <b className="font-bold">{c.name}</b> <span className="text-muted-foreground">{words}</span></span>
      {many ? <span data-slides className={`-mr-2.5 flex-1 gap-1 pl-1 ${SLIDE}`}>{others.map((w) => <span key={w} className="flex-none"><Who id={w} size={24} /></span>)}</span> : others.map((w) => <Who key={w} id={w} size={24} />)}
    </p>
  );
}

/* ---- 5. The talk ---- */
export type Line = Said | { id: string; t: number; kind: "you"; text: string } | { id: string; t: number; kind: "call"; call: Call; also: string | null; settles: string | null } | { id: string; t: number; kind: "asked"; ask: Ask; mine: string } | { id: string; t: number; kind: "fold"; n: number; /** Nothing of its own is showing. */ alone?: boolean } | { id: string; t: number; kind: "play"; node: ReactNode };

export function Talk({ lines, faces, onFace, last, onUndo, onToo, onUnfold, friends, here = [], from = 0, children }: { /** Who's with you. */ here?: string[]; lines: Line[]; faces: ReadonlySet<string>; onFace: (id: string) => void; last: number | null; onUndo: () => void; onToo: (x: Extract<Said, { kind: "theirs" }>) => void; onUnfold: () => void; friends: boolean; /** Read back this far, for a picture. */ from?: number; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const n = lines.length;
  const newest = lines.filter((x) => x.kind === "reddit").at(-1)?.id;
  // Held to its foot while that's where it is, whatever grows over it; read back, it stays where it was put.
  const now = useRef(true);
  const [back, setBack] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // A line that would be cut across at the top isn't there till there's room for it.
    const foot = () => {
      if (!now.current) return;
      el.scrollTop = el.scrollHeight;
      for (const li of el.querySelectorAll<HTMLElement>("li")) li.style.visibility = li.offsetTop < el.scrollTop && li.offsetTop + li.offsetHeight > el.scrollTop ? "hidden" : "";
    };
    foot();
    const seen = new ResizeObserver(foot);
    seen.observe(el);
    if (el.firstElementChild) seen.observe(el.firstElementChild);
    return () => seen.disconnect();
  }, [n]);
  useLayoutEffect(() => {
    if (!from || !box.current) return;
    now.current = false;
    box.current.scrollTop = box.current.scrollHeight - box.current.clientHeight - from;
  }, [from]);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
    <div ref={box} data-talk onScroll={(e) => ((now.current = e.currentTarget.scrollHeight - e.currentTarget.clientHeight - e.currentTarget.scrollTop < 40), setBack(!now.current), now.current || e.currentTarget.querySelectorAll<HTMLElement>("li").forEach((li) => (li.style.visibility = "")))} data-back={back || undefined} className="wl-talk min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none]">
      <ul className="flex min-h-full flex-col justify-end gap-2.5 px-3 py-2.5">
        {children}
        {lines.map((x) => (
          <li key={x.id} data-line={x.kind} className="flex-none">
            {x.kind === "friend" || x.kind === "you" ? (
              <span className="flex items-start gap-2.5">
                <Who id={x.kind === "you" ? "jo" : x.who} size={32} />
                <span className="min-w-0 pt-px">
                  <small className="block text-detail font-semibold leading-tight text-muted-foreground">{x.kind === "you" ? "You" : nameOf(x.who)}{x.kind === "friend" && x.behind && <span className="font-normal">, {x.behind}</span>}</small>
                  <span className="block text-body leading-snug">{x.text}</span>
                </span>
              </span>
            ) : x.kind === "reddit" ? (
              <Fan id={x.id} text={x.text} up={x.up} theirs={friends ? (x.faces ?? []) : []} on={faces.has(x.id)} hint={x.id === newest} onFace={() => onFace(x.id)} />
            ) : x.kind === "theirs" ? (
              <span className="flex min-h-[52px] items-center gap-2.5 rounded-[4px] bg-card py-1.5 pl-2 pr-1.5">
                <Photo c={castOf(x.cast)} className="size-9" />
                <span className="min-w-0 flex-1">
                  <b className="block text-row font-semibold leading-tight">{castOf(x.cast).name} {momentOf(x.moment).said}</b>
                  <span className="mt-0.5 flex items-center gap-1.5 text-detail text-muted-foreground"><Who id={x.who} size={16} />{nameOf(x.who)} says</span>
                </span>
                <button type="button" data-too onClick={() => onToo(x)} className={`nd-press h-11 flex-none rounded-[3px] bg-secondary px-3.5 text-row font-bold ${RING}`}>Me too</button>
              </span>
            ) : x.kind === "call" ? (
              <Scored x={x} undo={last === x.call.id ? onUndo : null} friends={friends} />
            ) : x.kind === "asked" ? (
              <Asked ask={x.ask} mine={x.mine} here={here} />
            ) : x.kind === "fold" ? (
              <button type="button" data-unfold onClick={onUnfold} className={`nd-press -my-3 flex h-11 items-center gap-1.5 rounded-[3px] pl-9 pr-3 text-body-small text-muted-foreground ${RING}`}>
                {x.n} more{x.alone ? " from Reddit" : ""}
                <ChevronDown className="size-4" aria-hidden />
              </button>
            ) : (
              x.node
            )}
          </li>
        ))}
      </ul>
    </div>
      {back && (
        <button type="button" data-back-to-now onClick={() => ((now.current = true), box.current?.scrollTo({ top: box.current.scrollHeight }))} className={`nd-press absolute bottom-2 left-1/2 flex h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-plate px-5 text-row font-bold text-plate-foreground shadow-[var(--plate-shadow)] ${RING}`}>
          Back to now
          <ArrowDown className="size-4" strokeWidth={2.5} aria-hidden />
        </button>
      )}
    </div>
  );
}
/** One of Reddit's. A tap anywhere on it puts your face on it, by any friend's: the newest has the sign for it. Its votes are Reddit's own, and open it there. */
export function Fan({ id, text, up, mark = "#8a2f0d", edge = false, theirs, on, hint, onFace }: { id: string; text: string; up: number; /** The ground under Reddit's mark: a team's colour. */ mark?: string; edge?: boolean; theirs: string[]; on: boolean; hint: boolean; onFace: (() => void) | null }) {
  // More than a few faces are a line of their own, under what they're on.
  const many = theirs.length > 2;
  const words = (
    <>
      <span className="mt-0.5 flex-none rounded-full" style={edge ? { boxShadow: "0 0 0 1px rgba(255,255,255,.3)" } : undefined}><RedditMark size={20} on={mark} /></span>
      <span className="min-w-0 flex-1 text-body leading-snug text-[color-mix(in_oklab,var(--foreground)_80%,var(--background))]">
        {text}
        {many && (
          <span data-slides className={`mt-1 gap-1 ${SLIDE}`}>
            {on && onFace && <span className="wl-on flex-none"><Who id="jo" size={26} /></span>}
            {theirs.map((w) => <span key={w} className="flex-none"><Who id={w} size={26} /></span>)}
          </span>
        )}
      </span>
      {(theirs.length > 0 || on || (hint && onFace)) && !many && (
        <span className="-my-0.5 flex flex-none gap-1">
          {theirs.map((w) => <Who key={w} id={w} size={26} />)}
          {on && onFace && <span className="wl-on"><Who id="jo" size={26} /></span>}
          {hint && !on && onFace && <SmilePlus className="mt-0.5 size-[22px] text-muted-foreground" strokeWidth={1.75} aria-hidden />}
        </span>
      )}
    </>
  );
  return (
    <span className="flex items-start">
      {onFace ? (
        <button type="button" data-face={id} aria-pressed={on} aria-label={`${text}. ${on ? "Take your face off it" : "Put your face on it"}`} onClick={onFace} className={`nd-press -my-[9px] flex min-h-11 min-w-0 flex-1 items-start gap-2.5 rounded-[3px] py-[9px] pl-1.5 text-left ${RING}`}>{words}</button>
      ) : (
        <span className="flex min-w-0 flex-1 items-start gap-2.5 pl-1.5">{words}</span>
      )}
      <a href="#" data-votes onClick={(e) => e.preventDefault()} aria-label={`${up} votes. Open it on Reddit`} className={`type-num -my-[9px] flex h-11 w-12 flex-none items-start justify-end gap-px pt-[13px] text-detail text-muted-foreground ${RING}`}>
        <ArrowUp className="size-3" strokeWidth={2.5} aria-hidden />
        {up}
      </a>
    </span>
  );
}
/** What you called, and what it did: each game it moved, and by how much. */
function Scored({ x, undo, friends }: { x: Extract<Line, { kind: "call" }>; undo: (() => void) | null; friends: boolean }) {
  const c = castOf(x.call.who), did = didTo(x.call, friends);
  return (
    <span data-scored className={`flex min-h-[56px] items-center gap-2.5 rounded-[4px] bg-card py-2 pl-2 pr-1.5 ${undo ? "wl-land" : ""}`}>
      <Photo c={c} className="size-10" />
      <span className="min-w-0 flex-1">
        <b className="block text-row font-bold leading-tight">{c.name} {momentOf(x.call.moment).said}</b>
        {did.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-detail leading-tight text-muted-foreground">
            {did.map((d) => <span key={d.game} className="whitespace-nowrap">{d.game} <b className="type-num text-num-row text-foreground">{signed(d.points)}</b></span>)}
          </span>
        )}
        {x.call.on ? <span data-clock-on className="mt-1 block text-detail font-bold leading-tight">Clock moved on {span(x.call.on)}</span> : null}
        {x.settles && <span data-settled className="mt-1 block text-detail leading-tight text-muted-foreground">{x.settles}</span>}
      </span>
      {x.also && <Who id={x.also} size={20} />}
      {undo && (
        <button type="button" data-undo onClick={undo} className={`nd-press flex h-11 flex-none items-center gap-1.5 rounded-[3px] bg-secondary px-3 text-row font-bold ${RING}`}>
          <Undo2 className="size-4" strokeWidth={2.5} aria-hidden />
          Undo
        </button>
      )}
    </span>
  );
}
/** A question that was only what you think, and what everybody said. */
function Asked({ ask, mine, here }: { ask: Ask; mine: string; here: string[] }) {
  const all: [string, string][] = [["jo", mine], ...Object.entries(ask.said).filter(([w]) => here.includes(w))];
  if (all.length > 4)
    return (
      <span data-asked className="block rounded-[4px] bg-card py-2 pl-3">
        <span className="block text-detail text-muted-foreground">{ask.ask}</span>
        {ask.answers!.map(([v, label]) => {
          const said = all.filter(([, a]) => a === v);
          return (
            <span key={v} className="mt-1.5 flex items-center gap-2 text-row">
              <b className={`w-[84px] flex-none whitespace-nowrap ${mine === v ? "font-bold" : "font-normal text-muted-foreground"}`}>{label}</b>
              <b className="type-num w-5 flex-none text-num-row">{said.length}</b>
              <span data-slides className={`h-6 flex-1 gap-1 ${SLIDE}`}>{said.map(([w]) => <span key={w} className="flex-none"><Who id={w} size={24} /></span>)}</span>
            </span>
          );
        })}
      </span>
    );
  return (
    <span data-asked className="block rounded-[4px] bg-card px-3 py-2">
      <span className="block text-detail text-muted-foreground">{ask.ask}</span>
      <span className="mt-1.5 grid grid-cols-2 gap-2">
        {ask.answers!.map(([v, label]) => (
          <span key={v} className="flex items-center gap-2 text-row">
            <b className={mine === v ? "font-bold" : "font-normal text-muted-foreground"}>{label}</b>
            {all.filter(([, a]) => a === v).map(([w]) => <Who key={w} id={w} size={24} />)}
          </span>
        ))}
      </span>
    </span>
  );
}

/* ---- 6. The cast ---- */
/** Everybody still in, always in the one order. A tap is what they just did; the first is for what nobody in particular did. */
export function CastRow({ tonight, out, asking = false, onPick, onAny }: { /** A question's faces are up: these wait, in their place, so there's one set of faces to tap. */ asking?: boolean; tonight: (id: string) => number | null; out: string | null; onPick: (id: string) => void; onAny: () => void }) {
  return (
    <div data-cast className="flex flex-none gap-1.5 overflow-x-auto border-t border-border px-3 pb-1 pt-2.5 [scrollbar-width:none]">
      <button type="button" data-any onClick={onAny} className={`nd-press w-[62px] flex-none rounded-[3px] text-center ${RING}`}>
        <span className="grid h-[52px] place-items-center rounded-[2px] bg-secondary"><Plus className="size-7" strokeWidth={2.5} aria-hidden /></span>
        <b className="mt-1.5 block h-4 text-detail font-bold leading-4">Score it</b>
      </button>
      {CAST.map((c) => {
        const p = tonight(c.id);
        return (
          <button key={c.id} type="button" data-pick={c.id} aria-label={`${c.full}. What did they just do?`} disabled={asking} onClick={() => onPick(c.id)} className={`nd-press w-[58px] flex-none rounded-[3px] text-center transition-opacity duration-200 disabled:opacity-25 ${RING}`}>
            <span className="relative block">
              <Photo c={c} className={`h-[52px] w-full ${out === c.id ? "opacity-50 grayscale" : ""}`} />
              {p !== null && <b data-tonight={p} className="type-num absolute bottom-0 right-0 bg-background/90 px-1 pb-px pt-0.5 text-num-row">{signed(p)}</b>}
            </span>
            <b className="mt-1.5 block h-4 text-detail font-semibold leading-4"><FitLine sizes={[13, 12, 11]}>{c.name}</FitLine></b>
          </button>
        );
      })}
    </div>
  );
}
/** What they're likeliest to have just done. `few`: over the keys, three of them and the rest. */
export function Moments({ t, calls, who, few = 6, onScore, onMore }: { t: number; calls: Call[]; who: string; few?: number; onScore: (m: Moment) => void; onMore: () => void }) {
  const list = likely(t, calls, who).slice(0, few);
  return (
    <div data-moments className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] bg-border">
      {list.map((m) => (
        <button key={m.id} type="button" data-moment={m.id} onClick={() => onScore(m)} className={`nd-press flex ${few < 6 ? "h-12" : "h-[62px]"} items-center justify-between gap-2 bg-secondary px-3 text-left ${RING}`}>
          <b className="min-w-0 text-body-small font-bold leading-tight sm:text-row">{m.card}</b>
          <span className="type-num flex-none text-num-row text-muted-foreground">{signed(m.points)}</span>
        </button>
      ))}
      <button type="button" data-more onClick={onMore} className={`nd-press flex ${few < 6 ? "h-12" : "col-span-2 h-[52px]"} items-center justify-between bg-secondary px-3 text-row font-semibold text-muted-foreground ${RING}`}>
        Something else
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}

/* ---- 7. Say something ---- */
export function Foot({ says = "Say something", typed, onType, onSend, onFocus, reddit, emoji = null }: { /** Who hears it. */ says?: string; typed: string; onType: (s: string) => void; onSend: () => void; onFocus?: (on: boolean) => void; reddit: ReactNode; /** Where nobody types, these. */ emoji?: string[] | null }) {
  return (
    <form data-foot onSubmit={(e) => (e.preventDefault(), onSend())} className="relative flex flex-none items-center gap-2 bg-background px-3 pb-3 pt-2">
      {emoji ? (
        <span className="flex h-12 min-w-0 flex-1 items-center justify-between rounded-full bg-card px-2">
          {emoji.map((e) => (
            <button key={e} type="button" aria-label={`Say ${e}`} className={`nd-press grid h-12 min-w-11 flex-1 place-items-center rounded-full text-num-lead leading-none ${RING}`}>{e}</button>
          ))}
          <button type="button" aria-label="More" className={`nd-press grid size-11 flex-none place-items-center rounded-full text-muted-foreground ${RING}`}><ChevronDown className="size-5 rotate-180" aria-hidden /></button>
        </span>
      ) : (
        <span className="flex h-12 min-w-0 flex-1 items-center rounded-full bg-card pl-4 pr-1">
          <input data-say-box aria-label={says} value={typed} onChange={(e) => onType(e.target.value)} onFocus={() => onFocus?.(true)} onBlur={() => onFocus?.(false)} placeholder={says} className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground" />
          {typed ? (
            <button type="submit" aria-label="Send" className={`nd-press -mr-1 grid size-11 flex-none place-items-center rounded-full bg-secondary ${RING}`}><ArrowUp className="size-5" strokeWidth={2.5} aria-hidden /></button>
          ) : (
            <button type="button" aria-label="Emoji and GIFs" className={`nd-press grid size-11 flex-none place-items-center rounded-full ${RING}`}><Smile className="size-6 text-muted-foreground" aria-hidden /></button>
          )}
        </span>
      )}
      {reddit}
    </form>
  );
}

export const asked = (t: number) => ASKS.filter((a) => a.t <= t && t < a.until).at(-1) ?? null;
export const farOf = (t: number) => Math.min(1, t / LENGTH);
export const clockOf = clock;
export const people = PEOPLE;
