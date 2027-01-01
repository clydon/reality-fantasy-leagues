"use client";

// What a tap opens over the watch along (docs/design-round/watch-along-one-spec.md): your games, a face's card, where you are, who's with you.
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Check, ChevronRight, GlassWater, Pencil, Plus } from "lucide-react";
import { Sheet } from "../../ui/sheet";
import { Slider } from "../../ui/slider";
import { Moments, Photo, Who } from "./parts";
import { AIRED, boxed, carry, CAST, castOf, clock, COPIES, far, likely, long, momentOf, nameOf, reading, signed, slip, span, th, typedIn, type Call, type Copy, type GameRow, type Moment } from "./world";

const RING = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
const ROW = `nd-press flex w-full items-center gap-3 border-t border-border px-4 text-left first:border-t-0 ${RING}`;

/** A line a game: where you are in it, what you need, tonight's. Ten of them on one phone. */
export function Games({ rows, sips, onClose }: { rows: GameRow[]; sips: number | null; onClose: () => void }) {
  return (
    <Sheet open onOpenChange={onClose} title="Your games">
      <div data-games className="-mx-4 -mt-1">
        {rows.map((g) => {
          const v = g.versus;
          const faces = g.faces.slice(0, 3);
          return (
            <button key={g.id} type="button" data-game={g.id} className={`${ROW} h-[52px] ${g.quiet ? "text-muted-foreground" : ""}`}>
              <b className={`type-num w-10 flex-none text-num ${g.place === 1 || (v && v.you > v.them) ? "" : "text-muted-foreground"}`}>{v ? (v.you > v.them ? "Up" : v.you < v.them ? "Down" : "Level") : g.place ? th(g.place) : "In"}</b>
              <span className="min-w-0 flex-1">
                <span className="block whitespace-nowrap leading-tight"><b className="text-row font-bold">{g.name}</b>{g.gap && <span className="ml-2 text-detail text-muted-foreground">{g.gap}</span>}</span>
                <span className="mt-0.5 block whitespace-nowrap text-detail leading-tight text-muted-foreground">{v ? <>You <b className="type-num text-num-row text-foreground">{v.you}</b> – {nameOf(v.who)} <b className="type-num text-num-row text-foreground">{v.them}</b></> : g.need}</span>
              </span>
              {v ? <span className="flex flex-none gap-1"><Who id="jo" size={28} /><Who id={v.who} size={28} /></span> : g.tonight === null && faces.length > 0 && <span className="flex flex-none gap-1">{faces.map((x) => <Photo key={x} c={castOf(x)} className="size-7" />)}</span>}
              {g.tonight !== null && <span className="flex-none text-right"><b className="type-num block text-num">{signed(g.tonight)}</b><span className="block text-badge leading-tight text-muted-foreground">tonight</span></span>}
            </button>
          );
        })}
        {sips !== null && (
          <button type="button" data-sips className={`${ROW} h-[52px]`}>
            <span className="grid w-10 flex-none"><GlassWater className="size-6" aria-hidden /></span>
            <span className="min-w-0 flex-1"><b className="block text-row font-bold leading-tight">Take a sip</b><span className="mt-1 block text-detail leading-none text-muted-foreground">When somebody cries, or says “blindside”</span></span>
          </button>
        )}
      </div>
    </Sheet>
  );
}

/** A face, tapped: what they just did. Nobody in particular: what happened, then everybody it was. */
export function Card({ who, t, says, calls, start = null, onScore, onClose }: { who: string | null; t: number; /** The number on their television. */ says: string; calls: Call[]; start?: { what: string; whose: string[] } | null; onScore: (m: Moment, whose: string[]) => void; onClose: () => void }) {
  const [all, setAll] = useState(!who);
  const [what, setWhat] = useState<string | null>(start?.what ?? null);
  const [whose, setWhose] = useState<string[]>(start?.whose ?? []);
  const c = who ? castOf(who) : null;
  const m = what ? momentOf(what) : null;
  return (
    <Sheet
      open
      onOpenChange={onClose}
      title={c ? <span className="flex items-center gap-3"><Photo c={c} className="size-[56px]" /><span>What did {c.name} do?<span className="mt-1.5 block font-sans text-detail font-normal not-italic normal-case tracking-normal text-muted-foreground [font-stretch:100%]">At {says}</span></span></span> : m ? m.card : "What happened?"}
      subtitle={!c && m ? "Tap everybody it was" : undefined}
      back={!c && m ? { label: "What happened?", onClick: () => (setWhat(null), setWhose([])) } : c && all ? { label: c.name, onClick: () => setAll(false) } : undefined}
    >
      {c && !all ? (
        <>
          <Moments t={t} calls={calls} who={c.id} onScore={(x) => onScore(x, [c.id])} onMore={() => setAll(true)} />
          <button type="button" data-their-page className={`nd-press mt-1 flex h-12 w-full items-center justify-between rounded-[3px] px-3 text-row font-semibold text-muted-foreground ${RING}`}>
            {c.full}’s season
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </>
      ) : m ? (
        <>
          <div className="grid grid-cols-5 gap-1.5">
            {CAST.map((x) => {
              const on = whose.includes(x.id);
              return (
                <button key={x.id} type="button" aria-pressed={on} data-whose={x.id} onClick={() => setWhose(on ? whose.filter((y) => y !== x.id) : [...whose, x.id])} className={`nd-press relative rounded-[3px] p-1 text-center ${on ? "chosen" : ""} ${RING}`}>
                  <Photo c={x} className="h-[60px] w-full" />
                  {on && <Check className="absolute right-1 top-1 size-5 rounded-[2px] bg-background p-0.5" strokeWidth={3} aria-hidden />}
                  <b className="mt-1 block text-detail font-semibold leading-4">{x.name}</b>
                </button>
              );
            })}
          </div>
          <button type="button" data-score-them disabled={!whose.length} onClick={() => onScore(m, whose)} className={`nd-press mt-3 h-14 w-full rounded-[3px] bg-secondary text-body font-bold outline-1 -outline-offset-1 outline-edge disabled:text-muted-foreground disabled:outline-0 ${RING}`}>
            {whose.length > 1 ? `Score ${whose.length} of them` : "Score it"}
          </button>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] bg-border">
          {likely(t, calls, who).map((x) => (
            <button key={x.id} type="button" data-moment={x.id} onClick={() => (c ? onScore(x, [c.id]) : setWhat(x.id))} className={`nd-press flex h-[58px] items-center justify-between gap-2 bg-secondary px-3 text-left ${RING}`}>
              <b className="min-w-0 text-body-small font-bold leading-tight">{x.card}</b>
              <span className="type-num flex-none text-num-row text-muted-foreground">{signed(x.points)}</span>
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}

/** Said where somebody would wonder: before they start, and by their clock. */
export const GUESS_LINE = "Times are a guess, so the talk comes late on purpose.";
const secsOf = (digits: string) => ((n) => Math.floor(n / 10000) * 3600 + (Math.floor(n / 100) % 100) * 60 + (n % 100))(Number(digits));
/** The digits go in from the right, the way a microwave takes them: 1834 is 18:34. */
function Digits({ shown, most = 5, onSet, label, under }: { shown: string; most?: number; onSet: (secs: number) => void; label: string; /** A line of its own under the number, kept for it whether there's anything to say or not. */ under?: string | null }) {
  const [typed, setTyped] = useState("");
  return (
    <label className={`relative flex h-[104px] w-full items-center justify-center gap-3 rounded-[4px] bg-background focus-within:outline-2 focus-within:outline-ring ${under === undefined ? "" : "pb-4 [@media(max-height:680px)]:h-[84px]"}`}>
      {/* eslint-disable-next-line design-system/no-hand-typed-size -- read from where the phone's lying while it's set against the television */}
      <b data-tv-says className={`type-num text-[72px] ${under === undefined ? "" : "[@media(max-height:680px)]:!text-[56px]"}`}>{typed ? clock(secsOf(typed)) : shown}</b>
      <Pencil className="size-5 text-muted-foreground" aria-hidden />
      {under && <span data-past className="absolute inset-x-0 bottom-2 text-center text-row font-bold leading-none">{under}</span>}
      <input data-where-at aria-label={label} inputMode="numeric" enterKeyHint="done" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, "").slice(0, most))} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} onBlur={() => typed && (onSet(secsOf(typed)), setTyped(""))} className="absolute inset-0 cursor-pointer opacity-0" />
    </label>
  );
}
function Steps({ by, onMove }: { by: readonly (readonly [n: number, words: string, off?: boolean])[]; onMove: (n: number) => void }) {
  return (
    <div className={`mt-2 grid gap-px overflow-hidden rounded-[4px] bg-border ${by.length === 2 ? "grid-cols-2" : "grid-cols-4"}`}>
      {by.map(([n, words, off]) => (
        <button key={n} type="button" data-move={n} disabled={off} onClick={() => onMove(n)} className={`nd-press h-14 whitespace-nowrap bg-secondary text-row font-bold disabled:text-muted-foreground/50 ${RING}`}>{words}</button>
      ))}
    </div>
  );
}
/** What's set in it: the number on their television (null: they never touched it), and how they're watching. */
export interface Told { n: number | null; copy: Copy; len: number | null; late: number }
/** What their television says: the number on its bar, or live and how far behind. Everything in it waits for Done: put away any other way, it's as it was. */
export function YourTv({ n, copy, len, late, left, fresh = false, airing, onDone, onClose }: { /** The number on their television, by our clock. */ n: number; copy: Copy; /** How long they say it is; null, our guess. */ len: number | null; /** Live: how far behind it's been put, in seconds. */ late: number; /** The number where they left off: it opens there, whatever our clock's run on to. */ left: number | null; /** They've not been here before: nothing to go back to. */ fresh?: boolean; /** It's on now. */ airing: boolean; onDone: (x: Told) => void; onClose: () => void }) {
  const [v, setV] = useState<number | null>(null), [c, setC] = useState(copy), [l, setL] = useState(len), [by, setBy] = useState(late);
  const [opened] = useState(n);
  const was = reading(copy, len), now = reading(c, l), live = c === "live";
  const mark = left !== null ? { at: carry(left, was, now), name: "where you left off" } : fresh ? null : { at: carry(opened, was, now), name: "where you were" };
  const at = Math.min(now.end, v ?? (left !== null ? mark!.at : carry(n, was, now)));
  const past = (x: number) => (mark && v !== null && x > mark.at ? `${far(x - mark.at)} past ${mark.name}` : null);
  return (
    <div className="contents" onClickCapture={(e) => (e.target as HTMLElement).closest("[data-sheet-done]") && onDone({ n: live || (v === null && left === null) ? null : at, copy: c, len: l, late: by })}>
      <Sheet open onOpenChange={onClose} title={live ? "Your TV" : "Your TV says"} done>
        <div data-where>
          {live ? (
            <>
              <b data-live-by className="type-num flex h-[104px] items-center justify-center whitespace-nowrap rounded-[4px] bg-background text-headline-card">{by ? `${span(by)} behind live` : "Live"}</b>
              <Steps by={[[-30, "30 sec back"], [30, "30 sec on", !by]]} onMove={(x) => setBy(Math.max(0, by - x))} />
            </>
          ) : (
            <>
              <Digits shown={clock(at)} onSet={(x) => setV(Math.min(now.end, x))} label="The time on your TV" under={past(at)} />
              <div className="mt-1">
                <Slider label="Where you are" value={at} max={now.end} step={10} onChange={setV} say={(x) => [`${Math.floor(x / 60)} minutes ${Math.floor(x % 60)} seconds`, past(x)].filter(Boolean).join(", ")} mark={mark && { at: mark.at, words: <>{mark.name[0].toUpperCase() + mark.name.slice(1)}<b className="type-num text-num-row">{clock(mark.at)}</b></> }} />
              </div>
              <Steps by={[[-10, "−10 sec", at <= 0], [10, "+10 sec", at >= now.end]]} onMove={(x) => setV(Math.max(0, Math.min(now.end, at + x)))} />
            </>
          )}
          <div className="mt-4"><Copies copy={c} airing={airing} onCopy={setC} len={l} onLen={setL} /></div>
          <p data-guess className="mt-2.5 text-detail text-muted-foreground">{GUESS_LINE}</p>
        </div>
      </Sheet>
    </div>
  );
}
/** "Any ads in it?": three answers, watching live as one too while it's on, and under them how long theirs says it is. A game has no length (`onLen` null): how long it was gives overtime away. Live, the length's place is
 *  kept empty, so nothing under it moves. */
export function Copies({ copy, airing, onCopy, len = null, onLen = null, game = false }: { copy: Copy; airing: boolean; onCopy: (c: Copy) => void; len?: number | null; onLen?: ((secs: number | null) => void) | null; game?: boolean }) {
  const [typing, setTyping] = useState(false);
  const cell = (id: Copy) => `nd-press bg-secondary ${copy === id ? "chosen" : ""} ${RING}`;
  return (
    <div>
      <b className="block pb-2 text-row font-bold">{typing ? "How long is it?" : "Any ads in it?"}</b>
      <div role="radiogroup" aria-label="Any ads in it?" className={`${typing ? "invisible" : ""} grid grid-cols-3 gap-px overflow-hidden rounded-t-[4px] bg-border ${onLen && copy !== "live" ? "" : "rounded-b-[4px]"}`}>
        {airing && (
          <button type="button" role="radio" aria-checked={copy === "live"} data-copy="live" onClick={() => onCopy("live")} className={`${cell("live")} col-span-3 flex h-12 items-baseline justify-center gap-2 leading-[48px]`}>
            <b className="text-row font-bold">{COPIES.live.name}</b>
            <span className={`text-detail ${copy === "live" ? "" : "text-muted-foreground"}`}>It’s on now</span>
          </button>
        )}
        {(["stream", "ads", "rec"] as const).map((id) => (
          <button key={id} type="button" role="radio" aria-checked={copy === id} data-copy={id} onClick={() => onCopy(id)} className={`${cell(id)} grid place-items-center px-2 text-center ${game ? "h-16" : "h-14"}`}>
            <b className="max-w-[92px] text-balance text-row font-bold leading-[18px]">{COPIES[id].name}</b>
          </button>
        ))}
      </div>
      {onLen && <div className="h-[53px] pt-px">{copy !== "live" && <HowLong copy={copy} len={len} onLen={onLen} onTyping={setTyping} />}</div>}
    </div>
  );
}
/** How long theirs says it is: our guess, till they've typed it. Tapped, the answers and it turn into two boxes, hours and minutes, in the same place and the same size, with what it comes to over them. */
function HowLong({ copy, len, onLen, onTyping }: { copy: Copy; len: number | null; onLen: (secs: number | null) => void; onTyping: (on: boolean) => void }) {
  const [draft, setDraft] = useState<{ h: string; m: string } | null>(null);
  const [tried, setTried] = useState(false);
  const row = useRef<HTMLButtonElement>(null), h = useRef<HTMLInputElement>(null), m = useRef<HTMLInputElement>(null), all = useRef<HTMLFormElement>(null);
  const secs = draft && boxed(draft), off = secs === null ? null : slip(secs), guess = COPIES[copy].secs!;
  const { odd } = reading(copy, len);
  const open = () => {
    flushSync(() => (onTyping(true), setDraft(len === null ? { h: "", m: "" } : { h: String(Math.floor(len / 3600) || ""), m: String(Math.round((len % 3600) / 60)) }), setTried(false)));
    h.current?.focus();
  };
  /** Counted only once it's read back and it can be right; with nothing in it, our guess again. */
  const keep = () => {
    if (!draft) return;
    if (off) return setTried(true);
    onLen(secs);
    setDraft(null);
    onTyping(false);
  };
  const type = (box: "h" | "m", typed: string) => {
    const { next, ...to } = typedIn(draft!, box, typed);
    flushSync(() => (setDraft(to), setTried(false)));
    const el = (next === "m" ? m : h).current;
    if (next === box || !el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  };
  // The keyboard comes up over the foot of the page: what's being typed, and the way to finish, stay over it.
  const typing = draft !== null;
  useEffect(() => {
    const vv = window.visualViewport;
    if (!typing || !vv) return;
    const see = () => window.setTimeout(() => all.current?.scrollIntoView({ block: "nearest" }), 60);
    vv.addEventListener("resize", see);
    return () => vv.removeEventListener("resize", see);
  }, [typing]);
  if (!draft)
    return (
      <button ref={row} type="button" data-length onClick={open} aria-label={`How long is it? ${long(len ?? guess)}${len === null ? ", our guess" : ""}. Change it`} className={`nd-press flex h-[52px] w-full items-center gap-3 rounded-b-[4px] bg-secondary px-3 text-left ${RING}`}>
        <span className="min-w-0 flex-1">
          {odd ? (
            <span data-odd={odd} className="block text-body-small leading-[1.25]"><b className="block whitespace-nowrap font-bold">{odd === "ads" ? "That long, it has ads in it." : "That’s with no ads in it."}</b><span className="block whitespace-nowrap">{odd === "ads" ? "Can you skip them?" : `With them it’s ${long(AIRED)}.`}</span></span>
          ) : (
            <><b className="block text-row font-bold leading-tight">How long is it?</b>{len === null && <span className="block text-detail leading-tight text-muted-foreground">Our guess</span>}</>
          )}
        </span>
        <b data-long className="flex-none whitespace-nowrap text-body font-bold">{long(len ?? guess)}</b>
        <Pencil className="size-4 flex-none text-muted-foreground" aria-hidden />
      </button>
    );
  const box = (k: "h" | "m", words: string) => (
    <label className="flex h-[54px] min-w-0 flex-1 items-baseline justify-center gap-1.5 rounded-[3px] bg-background pr-3 leading-[54px] focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-foreground">
      <input ref={k === "h" ? h : m} data-len={k} aria-label={k === "h" ? "Hours" : "Minutes"} inputMode="numeric" autoComplete="off" enterKeyHint={k === "h" ? "next" : "done"} value={draft[k]} placeholder={secs === null ? String(k === "h" ? Math.floor(guess / 3600) : Math.round((guess % 3600) / 60)) : ""} onFocus={(e) => e.target.select()} onChange={(e) => type(k, e.target.value)}
        // (Its size inline, as TimeBox's is: the phones' 16px rule for fields is outside Tailwind's layers.)
        style={{ fontSize: 30 }} className="type-num h-[54px] w-full min-w-0 flex-1 bg-transparent text-right outline-none placeholder:text-muted-foreground/60" />
      <span className="flex-none text-row font-bold text-muted-foreground">{words}</span>
    </label>
  );
  return (
    <form ref={all} data-length-open aria-label="How long is it?" onSubmit={(e) => (e.preventDefault(), document.activeElement === h.current && draft.h && !draft.m ? m.current?.focus() : (flushSync(keep), row.current?.focus({ preventScroll: true })))} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && keep()} className="relative z-[1] -mt-[57px] flex h-[109px] scroll-mb-3 scroll-mt-10 flex-col justify-between rounded-[4px] bg-secondary px-3 pb-3 pt-2.5">
      <span className="flex h-5 items-center whitespace-nowrap">
        {tried && off ? <b role="alert" data-slip className="text-row font-bold">{off === "short" ? "Too short" : "Too long"}: it was {long(AIRED)} on TV</b> : (
          <span data-reads aria-live="polite" className={secs === null ? "text-row text-muted-foreground" : "text-body font-bold"}>{secs === null ? `Our guess, ${long(guess)}` : long(secs)}</span>
        )}
      </span>
      <span className="flex gap-2">
        {box("h", "hr")}
        {box("m", "min")}
        {/* (Held, so the boxes keep the keyboard till it's counted.) */}
        <button type="submit" data-length-set onMouseDown={(e) => e.preventDefault()} className={`nd-press h-[54px] w-[76px] flex-none rounded-[3px] bg-foreground/[.12] text-row font-bold ${RING}`}>Set</button>
      </span>
    </form>
  );
}

/* ---- A game: what's on its scoreboard ---- */
export interface Board { /** The parts there are, as far as they've got: overtime isn't one till they're in it. */ parts: string[]; part: number; /** Left in it; null where there's no clock. */ clock: string | null; half?: "top" | "bottom"; outs?: number }
const pick = (on: boolean) => `nd-press h-12 whitespace-nowrap bg-secondary text-row font-bold ${on ? "chosen" : ""} ${RING}`;
/** The same three things a broadcast has in its corner, in its order. */
export function BoardSet({ b, onBoard }: { b: Board; onBoard: (b: Board) => void }) {
  return (
    <div data-board>
      <span role="radiogroup" aria-label="Which part" className={`grid gap-px overflow-hidden rounded-[4px] ${b.parts.length > 5 ? "" : "bg-border"}`} style={{ gridTemplateColumns: `repeat(${Math.min(5, b.parts.length)}, minmax(0, 1fr))` }}>
        {b.parts.map((p, i) => <button key={p} type="button" role="radio" aria-checked={b.part === i} data-part={p} onClick={() => onBoard({ ...b, part: i })} className={pick(b.part === i)}>{p}</button>)}
      </span>
      {b.clock !== null ? <div className="mt-2"><Digits shown={b.clock} most={4} onSet={(n) => onBoard({ ...b, clock: clock(n) })} label="The game clock on your TV" /></div> : (
        <>
          <span role="radiogroup" aria-label="Top or bottom" className="mt-2 grid grid-cols-2 gap-px overflow-hidden rounded-[4px] bg-border">
            {(["top", "bottom"] as const).map((h) => <button key={h} type="button" role="radio" aria-checked={b.half === h} onClick={() => onBoard({ ...b, half: h })} className={pick(b.half === h)}>{h === "top" ? "Top" : "Bottom"}</button>)}
          </span>
          <span role="radiogroup" aria-label="Outs" className="mt-2 grid grid-cols-3 gap-px overflow-hidden rounded-[4px] bg-border">
            {[0, 1, 2].map((o) => <button key={o} type="button" role="radio" aria-checked={b.outs === o} onClick={() => onBoard({ ...b, outs: o })} className={pick(b.outs === o)}>{o === 1 ? "1 out" : o ? "2 outs" : "No outs"}</button>)}
          </span>
        </>
      )}
    </div>
  );
}
/** A game on their television: live, or the scoreboard it shows. `guess`: it opens where they'd be if they'd skipped every break since they last said, which isn't where our clock is. Nothing moves till Done. */
export function GameTv({ copy, airing, late, board, guess = false, onDone, onClose }: { copy: Copy; airing: boolean; late: number; board: Board; guess?: boolean; onDone: (x: { copy: Copy; late: number; board: Board | null }) => void; onClose: () => void }) {
  const [b, setB] = useState(board), [c, setC] = useState(copy), [by, setBy] = useState(late), live = c === "live";
  return (
    // (Done is the only way out that sets it: put away any other way, and it's as it was.)
    <div className="contents" onClickCapture={(e) => (e.target as HTMLElement).closest("[data-sheet-done]") && onDone({ copy: c, late: by, board: live ? null : b })}>
    <Sheet open onOpenChange={onClose} title={live ? "Your TV" : "Your TV says"} done>
      <div data-where>
        {live ? (
          <>
            <b data-live-by className="type-num flex h-[104px] items-center justify-center whitespace-nowrap rounded-[4px] bg-background text-headline-card">{by ? `${span(by)} behind live` : "Live"}</b>
            <Steps by={[[-30, "30 sec back"], [30, "30 sec on", !by]]} onMove={(x) => setBy(Math.max(0, by - x))} />
          </>
        ) : <BoardSet b={b} onBoard={setB} />}
        {guess && !live && <p data-our-guess className="mt-2.5 text-body-small text-muted-foreground">Our guess, if you’ve skipped every break</p>}
        <div className="mt-5"><Copies game copy={c} airing={airing} onCopy={setC} /></div>
      </div>
    </Sheet>
    </div>
  );
}

/** Who's with you, where each of them is, and whether anybody can come in. Somebody beside you has Same TV, somebody behind has the way back to them. More than three, and everybody beside you is one row of faces that slides, so whoever's somewhere else is still in sight. */
export function WithYou({ t, tv, here, can, onCan, onGo, same = [], onSame, onClose }: { t: number; /** The number on your television, there. */ tv: (t: number) => string; here: { who: string; t: number }[]; /** On the same television as you: one pause stops you all. */ same?: string[]; onSame: (who: string) => void; can: boolean; onCan: () => void; onGo: (t: number) => void; onClose: () => void }) {
  const many = here.length > 3, minutes = (x: { t: number }) => Math.round((t - x.t) / 60);
  const beside = many ? here.filter((x) => !minutes(x)) : [];
  const [face, setFace] = useState<string | null>(null);
  const tell = (who: string, wide = false) => (
    <button key={who} type="button" data-same={who} aria-pressed={same.includes(who)} onClick={() => onSame(who)} className={`nd-press ${wide ? "mx-4 mb-3 h-12 w-[calc(100%-32px)]" : "h-11 flex-none px-3.5"} rounded-[3px] bg-secondary text-row font-bold ${same.includes(who) ? "chosen" : ""} ${RING}`}>
      {wide ? `${nameOf(who)} and I are on the same TV` : "Same TV"}
    </button>
  );
  const row = (x: { who: string; t: number }) => {
    const off = minutes(x), me = x.who === "jo";
    return (
      <div key={x.who} data-person={x.who} className={`flex ${many ? "min-h-[60px]" : "min-h-[64px]"} items-center gap-3 border-t border-border px-4 first:border-t-0`}>
        <Who id={x.who} size={40} />
        <span className="min-w-0 flex-1">
          <b className="block text-body font-bold leading-tight">{me ? "You" : nameOf(x.who)}</b>
          <span className="block whitespace-nowrap text-row text-muted-foreground">{me ? "Episode 9" : same.includes(x.who) ? "Pause stops you both" : off > 0 ? `${off} min behind` : off < 0 ? `${-off} min ahead` : "With you"}</span>
        </span>
        {(me || off !== 0) && <b className="type-num flex-none text-num">{tv(x.t)}</b>}
        {!me && !off && tell(x.who)}
        {off > 0 && <button type="button" data-go-to={x.who} onClick={() => onGo(x.t)} className={`nd-press h-11 flex-none rounded-[3px] bg-secondary px-3.5 text-row font-bold ${RING}`}>Go back<span className={many ? "sr-only" : "max-[374px]:sr-only"}> to {nameOf(x.who)}</span></button>}
      </div>
    );
  };
  const more = (
    <div className={many ? "-mx-4 border-t border-border" : ""}>
      <button type="button" className={`${ROW} h-[60px] ${many ? "" : "!border-t"} text-body font-bold`}><span className="grid size-10 place-items-center rounded-[3px] bg-secondary"><Plus className="size-5" strokeWidth={2.5} aria-hidden /></span>Invite somebody</button>
      <button type="button" role="switch" aria-checked={can} data-can onClick={onCan} className={`${ROW} h-[64px]`}>
        <b className="min-w-0 flex-1 text-body font-bold">Friends can join you</b>
        <span aria-hidden className={`relative h-8 w-[52px] flex-none rounded-full transition-colors duration-200 ${can ? "bg-foreground" : "bg-edge/60"}`}>
          <i className={`absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-[#06080c] transition-transform duration-200 ${can ? "translate-x-5" : ""}`}>{can && <Check className="size-4 text-foreground" strokeWidth={3} />}</i>
        </span>
      </button>
    </div>
  );
  return (
    <Sheet open onOpenChange={onClose} title="Who’s with you" foot={many ? more : undefined}>
      <div data-with className="-mx-4">
        {row({ who: "jo", t })}
        {beside.length > 0 && (
          <div className="border-t border-border">
            <span data-slides className="flex gap-1 overflow-x-auto px-3 pb-2 pt-2.5 [scrollbar-width:none]">
              {beside.map((x) => (
                <button key={x.who} type="button" data-beside={x.who} aria-expanded={face === x.who} onClick={() => setFace(face === x.who ? null : x.who)} className={`nd-press w-[60px] flex-none rounded-[3px] py-1.5 text-center ${face === x.who ? "chosen" : ""} ${RING}`}>
                  <span className="mx-auto block w-fit"><Who id={x.who} size={44} /></span>
                  <b className="mt-1.5 block text-detail font-semibold leading-4">{nameOf(x.who)}</b>
                  {same.includes(x.who) && <span className="block text-badge leading-tight text-muted-foreground">Same TV</span>}
                </button>
              ))}
            </span>
            {face && tell(face, true)}
          </div>
        )}
        {here.filter((x) => !beside.includes(x)).map(row)}
        {!many && more}
      </div>
    </Sheet>
  );
}
