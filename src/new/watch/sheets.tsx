"use client";

// Where your television is, asked for (docs/design-round/watch-along-one-spec.md, "The clock", "How long is it?" and "The slider"): "Your TV says", its one question about ads with how long it is under it, and a game's scoreboard.
// Nothing in any of it moves till Done. What each answer means is lib/game/tv-clock.ts's.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Pencil } from "lucide-react";
import { runtimeText as clock } from "@/lib/game/watch-along";
import { boxed, carry, COPY_WORDS, far, guessOf, long, reading, slip, span, typedIn, type Boxes, type Copy, type Length } from "@/lib/game/tv-clock";
import { Sheet } from "../ui/sheet";
import { Slider } from "../ui/slider";
import { RING } from "./parts";

/** Said where somebody would wonder: before they start, and by their clock. */
export const GUESS_LINE = "Times are a guess, so the talk comes late on purpose.";
const msOf = (digits: string) => ((n) => (Math.floor(n / 10000) * 3600 + (Math.floor(n / 100) % 100) * 60 + (n % 100)) * 1000)(Number(digits));
/** The digits go in from the right, the way a microwave takes them: 1834 is 18:34. */
function Digits({ shown, most = 5, onSet, label, under }: { shown: string; most?: number; onSet: (ms: number) => void; label: string; /** A line of its own under the number, kept for it whether there's anything to say or not. */ under?: string | null }) {
  const [typed, setTyped] = useState("");
  return (
    <label className={`relative flex h-[104px] w-full items-center justify-center gap-3 rounded-[4px] bg-background focus-within:outline-2 focus-within:outline-ring ${under === undefined ? "" : "pb-4 [@media(max-height:680px)]:h-[84px]"}`}>
      {/* eslint-disable-next-line design-system/no-hand-typed-size -- read from where the phone's lying while it's set against the television */}
      <b data-tv-says className={`type-num text-[72px] ${under === undefined ? "" : "[@media(max-height:680px)]:!text-[56px]"}`}>{typed ? clock(msOf(typed)) : shown}</b>
      <Pencil className="size-5 text-muted-foreground" aria-hidden />
      {under && <span data-past className="absolute inset-x-0 bottom-2 text-center text-row font-bold leading-none">{under}</span>}
      <input data-where-at aria-label={label} inputMode="numeric" enterKeyHint="done" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, "").slice(0, most))} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} onBlur={() => typed && (onSet(msOf(typed)), setTyped(""))} className="absolute inset-0 cursor-pointer opacity-0" />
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
/** Live, and how far behind it theirs runs. */
export function LiveBy({ by, onBy }: { by: number; onBy: (by: number) => void }) {
  return (
    <>
      <b data-live-by className="type-num flex h-[104px] items-center justify-center whitespace-nowrap rounded-[4px] bg-background text-headline-card">{by >= 15_000 ? `${span(by)} behind live` : "Live"}</b>
      <Steps by={[[-30_000, "30 sec back"], [30_000, "30 sec on", by < 15_000]]} onMove={(x) => onBy(Math.max(0, by - x))} />
    </>
  );
}
/** What's set in it: the number on their television (null: they never touched it), and how they're watching. */
export interface Told { n: number | null; copy: Copy; typed: number | null; /** The answer, or the length, was said again. */ said: boolean; /** Live: how far behind it. */ behind: number }
/** What their television says: the number on its bar, or live and how far behind. Everything in it waits for Done: put away any other way, it's as it was. */
export function YourTv({ n, e, copy, typed, counts = false, behind, left, fresh = false, airing, fixed = false, open = true, foot, onDone, onClose }: { /** The number on their television, by our clock. */ n: number; e: Length; copy: Copy; /** How long they say it is; null, our guess. */ typed: number | null; /** Theirs has the ads in its time (tv-clock.ts). */ counts?: boolean; behind: number; /** The number where they left off: it opens there, whatever our clock's run on to. */ left: number | null; /** They've not been here before: nothing to go back to. */ fresh?: boolean; /** It's on now. */ airing: boolean; /** One clock for everybody, on the airing: nobody's own to answer for. */ fixed?: boolean; open?: boolean; foot?: ReactNode; onDone: (x: Told) => void; onClose: () => void }) {
  const [v, setV] = useState<number | null>(null), [c, setC] = useState(copy), [l, setL] = useState(typed), [by, setBy] = useState(behind);
  const [opened] = useState(n);
  const said = c !== copy || l !== typed;
  const was = reading(copy, typed, e, counts), now = reading(c, l, e, counts && !said), live = c === "live";
  const mark = left !== null ? { at: carry(left, was, now, e), name: "where you left off" } : fresh ? null : { at: carry(opened, was, now, e), name: "where you were" };
  const at = Math.min(now.end, v ?? (left !== null ? mark!.at : carry(n, was, now, e)));
  const past = (x: number) => (mark && v !== null && x - mark.at >= 1000 ? `${far(x - mark.at)} past ${mark.name}` : null);
  return (
    <div className="contents" onClickCapture={(x) => (x.target as HTMLElement).closest("[data-sheet-done]") && onDone({ n: live || (v === null && left === null) ? null : at, copy: c, typed: l, said, behind: by })}>
      <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={live ? "Your TV" : "Your TV says"} done>
        <div data-where>
          {live ? <LiveBy by={by} onBy={setBy} /> : (
            <>
              <Digits shown={clock(at)} onSet={(x) => setV(Math.min(now.end, x))} label="The time on your TV" under={past(at)} />
              <div className="mt-1">
                <Slider label="Where you are" value={at} max={now.end} step={10_000} onChange={setV} say={(x) => [`${Math.floor(x / 60_000)} minutes ${Math.floor((x / 1000) % 60)} seconds`, past(x)].filter(Boolean).join(", ")} mark={mark && { at: mark.at, words: <>{mark.name[0].toUpperCase() + mark.name.slice(1)}<b className="type-num text-num-row">{clock(mark.at)}</b></> }} />
              </div>
              <Steps by={[[-10_000, "−10 sec", at <= 0], [10_000, "+10 sec", at >= now.end]]} onMove={(x) => setV(Math.max(0, Math.min(now.end, at + x)))} />
            </>
          )}
          {!fixed && <div className="mt-4"><Copies copy={c} e={e} airing={airing} onCopy={setC} typed={l} counts={counts && !said} onTyped={setL} /></div>}
          <p data-guess className="mt-2.5 text-detail text-muted-foreground">{GUESS_LINE}</p>
          {foot}
        </div>
      </Sheet>
    </div>
  );
}
/** "Any ads in it?": three answers, watching live as one too while it's on, and under them how long theirs says it is. A game has no length (`onTyped` null): how long it was gives overtime away. Live, the length's place is
 *  kept empty, so nothing under it moves. */
export function Copies({ copy, e = null, airing, onCopy, typed = null, counts = false, onTyped = null, game = false }: { copy: Copy; /** The episode; null till it's read, and for a game. */ e?: Length | null; airing: boolean; onCopy: (c: Copy) => void; typed?: number | null; counts?: boolean; onTyped?: ((ms: number | null) => void) | null; game?: boolean }) {
  const [typing, setTyping] = useState(false);
  const cell = (id: Copy) => `nd-press bg-secondary ${copy === id ? "chosen" : ""} ${RING}`;
  return (
    <div>
      <b className="block pb-2 text-row font-bold">{typing ? "How long is it?" : "Any ads in it?"}</b>
      <div role="radiogroup" aria-label="Any ads in it?" className={`${typing ? "invisible" : ""} grid grid-cols-3 gap-px overflow-hidden rounded-t-[4px] bg-border ${onTyped && copy !== "live" ? "" : "rounded-b-[4px]"}`}>
        {airing && (
          <button type="button" role="radio" aria-checked={copy === "live"} data-copy="live" onClick={() => onCopy("live")} className={`${cell("live")} col-span-3 flex h-12 items-baseline justify-center gap-2 leading-[48px]`}>
            <b className="text-row font-bold">{COPY_WORDS.live}</b>
            <span className={`text-detail ${copy === "live" ? "" : "text-muted-foreground"}`}>It’s on now</span>
          </button>
        )}
        {(["stream", "ads", "rec"] as const).map((id) => (
          <button key={id} type="button" role="radio" aria-checked={copy === id} data-copy={id} onClick={() => onCopy(id)} className={`${cell(id)} grid place-items-center px-2 text-center ${game ? "h-16" : "h-14"}`}>
            <b className="max-w-[92px] text-balance text-row font-bold leading-[18px]">{COPY_WORDS[id]}</b>
          </button>
        ))}
      </div>
      {/* (Till the episode's read its place is there, and no number in it: a guess that changes isn't one.) */}
      {onTyped && <div className="h-[53px] pt-px">{copy === "live" ? null : e ? <HowLong copy={copy} e={e} len={typed} counts={counts} onLen={onTyped} onTyping={setTyping} /> : <span aria-busy className="flex h-[52px] items-center rounded-b-[4px] bg-secondary px-3 text-row font-bold">How long is it?</span>}</div>}
    </div>
  );
}
/** How long theirs says it is: our guess, till they've typed it. Tapped, the answers and it turn into two boxes, hours and minutes, in the same place and the same size, with what it comes to over them. */
function HowLong({ copy, e, len, counts, onLen, onTyping }: { copy: Copy; e: Length; len: number | null; counts: boolean; onLen: (ms: number | null) => void; onTyping: (on: boolean) => void }) {
  const [draft, setDraft] = useState<Boxes | null>(null);
  const [tried, setTried] = useState(false);
  const row = useRef<HTMLButtonElement>(null), h = useRef<HTMLInputElement>(null), m = useRef<HTMLInputElement>(null), all = useRef<HTMLFormElement>(null);
  const ms = draft && boxed(draft), off = ms === null ? null : slip(ms, e), guess = counts ? e.aired : guessOf(copy, e);
  const { odd } = reading(copy, len, e, counts);
  const open = () => {
    flushSync(() => (onTyping(true), setDraft(len === null ? { h: "", m: "" } : { h: String(Math.floor(len / 3_600_000) || ""), m: String(Math.round((len % 3_600_000) / 60_000)) }), setTried(false)));
    h.current?.focus();
  };
  /** Counted only once it's read back and it can be right; with nothing in it, our guess again. */
  const keep = () => {
    if (!draft) return;
    if (off) return setTried(true);
    onLen(ms);
    setDraft(null);
    onTyping(false);
  };
  const type = (box: "h" | "m", typed: string) => {
    const { next, ...to } = typedIn(draft!, box, typed, e);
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
            <span data-odd={odd} className="block text-body-small leading-[1.25]"><b className="block whitespace-nowrap font-bold">{odd === "ads" ? "That long, it has ads in it." : "That’s with no ads in it."}</b><span className="block whitespace-nowrap">{odd === "ads" ? "Can you skip them?" : `With them it’s ${long(e.aired)}.`}</span></span>
          ) : (
            <><b className="block text-row font-bold leading-tight">How long is it?</b>{len === null && <span data-counts={counts || undefined} className="block text-detail leading-tight text-muted-foreground">{counts ? "Our guess, ads and all" : "Our guess"}</span>}</>
          )}
        </span>
        <b data-long className="flex-none whitespace-nowrap text-body font-bold">{long(len ?? guess)}</b>
        <Pencil className="size-4 flex-none text-muted-foreground" aria-hidden />
      </button>
    );
  const box = (k: "h" | "m", words: string) => (
    <label className="flex h-[54px] min-w-0 flex-1 items-baseline justify-center gap-1.5 rounded-[3px] bg-background pr-3 leading-[54px] focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-foreground">
      <input ref={k === "h" ? h : m} data-len={k} aria-label={k === "h" ? "Hours" : "Minutes"} inputMode="numeric" autoComplete="off" enterKeyHint={k === "h" ? "next" : "done"} value={draft[k]} placeholder={ms === null ? String(k === "h" ? Math.floor(guess / 3_600_000) : Math.round((guess % 3_600_000) / 60_000)) : ""} onFocus={(x) => x.target.select()} onChange={(x) => type(k, x.target.value)}
        // (Its size inline, as TimeBox's is: the phones' 16px rule for fields is outside Tailwind's layers.)
        style={{ fontSize: 30 }} className="type-num h-[54px] w-full min-w-0 flex-1 bg-transparent text-right outline-none placeholder:text-muted-foreground/60" />
      <span className="flex-none text-row font-bold text-muted-foreground">{words}</span>
    </label>
  );
  return (
    <form ref={all} data-length-open aria-label="How long is it?" onSubmit={(x) => {
      x.preventDefault();
      if (document.activeElement === h.current && draft.h && !draft.m) return m.current?.focus();
      flushSync(keep);
      row.current?.focus({ preventScroll: true });
    }} onBlur={(x) => !x.currentTarget.contains(x.relatedTarget) && keep()} className="relative z-[1] -mt-[57px] flex h-[109px] scroll-mb-3 scroll-mt-10 flex-col justify-between rounded-[4px] bg-secondary px-3 pb-3 pt-2.5">
      <span className="flex h-5 items-center whitespace-nowrap">
        {tried && off ? <b role="alert" data-slip className="text-row font-bold">{off === "short" ? "Too short" : "Too long"}: it was {long(e.aired)} on TV</b> : (
          <span data-reads aria-live="polite" className={ms === null ? "text-row text-muted-foreground" : "text-body font-bold"}>{ms === null ? `Our guess, ${long(guess)}` : long(ms)}</span>
        )}
      </span>
      <span className="flex gap-2">
        {box("h", "hr")}
        {box("m", "min")}
        {/* (Held, so the boxes keep the keyboard till it's counted.) */}
        <button type="submit" data-length-set onMouseDown={(x) => x.preventDefault()} className={`nd-press h-[54px] w-[76px] flex-none rounded-[3px] bg-foreground/[.12] text-row font-bold ${RING}`}>Set</button>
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
export function GameTv({ copy, airing, behind, board, guess = false, onDone, onClose }: { copy: Copy; airing: boolean; behind: number; board: Board; guess?: boolean; onDone: (x: { copy: Copy; behind: number; board: Board | null }) => void; onClose: () => void }) {
  const [b, setB] = useState(board), [c, setC] = useState(copy), [by, setBy] = useState(behind), live = c === "live";
  return (
    // (Done is the only way out that sets it: put away any other way, and it's as it was.)
    <div className="contents" onClickCapture={(e) => (e.target as HTMLElement).closest("[data-sheet-done]") && onDone({ copy: c, behind: by, board: live ? null : b })}>
    <Sheet open onOpenChange={(o) => !o && onClose()} title={live ? "Your TV" : "Your TV says"} done>
      <div data-where>
        {live ? <LiveBy by={by} onBy={setBy} /> : <BoardSet b={b} onBoard={setB} />}
        {guess && !live && <p data-our-guess className="mt-2.5 text-body-small text-muted-foreground">Our guess, if you’ve skipped every break</p>}
        <div className="mt-5"><Copies game copy={c} airing={airing} onCopy={setC} /></div>
      </div>
    </Sheet>
    </div>
  );
}
