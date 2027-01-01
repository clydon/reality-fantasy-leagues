"use client";

// What a tap opens over the watch along (docs/design-round/watch-along-one-spec.md): your games, a face's card, where you are, who's with you.
import { useState } from "react";
import { Check, ChevronRight, GlassWater, Pencil, Plus } from "lucide-react";
import { Sheet } from "../../ui/sheet";
import { Moments, Photo, Who } from "./parts";
import { CAST, castOf, clock, LENGTHS, likely, momentOf, nameOf, signed, th, type Call, type GameRow, type Moment } from "./world";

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
export function Card({ who, t, calls, start = null, onScore, onClose }: { who: string | null; t: number; calls: Call[]; start?: { what: string; whose: string[] } | null; onScore: (m: Moment, whose: string[]) => void; onClose: () => void }) {
  const [all, setAll] = useState(!who);
  const [what, setWhat] = useState<string | null>(start?.what ?? null);
  const [whose, setWhose] = useState<string[]>(start?.whose ?? []);
  const c = who ? castOf(who) : null;
  const m = what ? momentOf(what) : null;
  return (
    <Sheet
      open
      onOpenChange={onClose}
      title={c ? <span className="flex items-center gap-3"><Photo c={c} className="size-[56px]" /><span>What did {c.name} do?<span className="mt-1.5 block font-sans text-detail font-normal not-italic normal-case tracking-normal text-muted-foreground [font-stretch:100%]">At {clock(t)}</span></span></span> : m ? m.card : "What happened?"}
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

const secsOf = (digits: string) => ((n) => Math.floor(n / 10000) * 3600 + (Math.floor(n / 100) % 100) * 60 + (n % 100))(Number(digits));
/** Where you are, and how long it is. */
export function Where({ t, length, onMove, onLength, onClose }: { t: number; length: number; onMove: (by: number) => void; onLength: (secs: number) => void; onClose: () => void }) {
  const [typed, setTyped] = useState("");
  return (
    <Sheet open onOpenChange={onClose} title="Where are you?" done>
      <div data-where>
        {/* The digits go in from the right, the way a microwave takes them: 1834 is 18:34. */}
        <label className={`relative flex h-[104px] w-full items-center justify-center gap-3 rounded-[4px] bg-background focus-within:outline-2 focus-within:outline-ring`}>
          {/* eslint-disable-next-line design-system/no-hand-typed-size -- read from where the phone's lying while it's set against the television */}
          <b className="type-num text-[72px]">{typed ? clock(secsOf(typed)) : clock(t)}</b>
          <Pencil className="size-5 text-muted-foreground" aria-hidden />
          <input data-where-at aria-label="The time on your screen" inputMode="numeric" enterKeyHint="done" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, "").slice(0, 5))} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} onBlur={() => typed && (onMove(secsOf(typed) - t), setTyped(""))} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
        <div className="mt-2 grid grid-cols-4 gap-px overflow-hidden rounded-[4px] bg-border">
          {([[-60, "−1 min"], [-10, "−10 sec"], [10, "+10 sec"], [60, "+1 min"]] as const).map(([n, words]) => (
            <button key={n} type="button" data-move={n} onClick={() => onMove(n)} className={`nd-press h-14 whitespace-nowrap bg-secondary text-row font-bold ${RING}`}>{words}</button>
          ))}
        </div>
        <b className="mt-5 block text-row font-bold">How long is it?</b>
        <div role="radiogroup" aria-label="How long is it?" className="mt-2"><Lengths length={length} onLength={onLength} /></div>
      </div>
    </Sheet>
  );
}
/** Each answer is its own length. */
export function Lengths({ length, onLength }: { length: number; onLength: (secs: number) => void }) {
  return (
    <span className="grid grid-cols-3 gap-px overflow-hidden rounded-[4px] bg-border">
      {[...LENGTHS, ["Another", 0] as [string, number]].map(([name, secs]) => (
        <button key={name} type="button" role="radio" aria-checked={length === secs} data-length={secs} onClick={() => secs && onLength(secs)} className={`nd-press h-[60px] bg-secondary text-center ${length === secs ? "chosen" : ""} ${RING}`}>
          <b className="type-num grid h-[22px] place-items-center text-num">{secs ? clock(secs).replace(/:00$/, "") : <Pencil className="size-5" aria-hidden />}</b>
          <span className={`mt-1 block text-detail leading-none ${length === secs ? "" : "text-muted-foreground"}`}>{name}</span>
        </button>
      ))}
    </span>
  );
}

/** Who's with you, where each of them is, and whether anybody can come in. */
export function WithYou({ t, here, can, onCan, onGo, onClose }: { t: number; here: { who: string; t: number }[]; can: boolean; onCan: () => void; onGo: (t: number) => void; onClose: () => void }) {
  return (
    <Sheet open onOpenChange={onClose} title="Who’s with you">
      <div data-with className="-mx-4">
        {[{ who: "jo", t }, ...here].map((x) => {
          const off = Math.round((t - x.t) / 60);
          return (
            <div key={x.who} className="flex min-h-[64px] items-center gap-3 border-t border-border px-4 first:border-t-0">
              <Who id={x.who} size={40} />
              <span className="min-w-0 flex-1">
                <b className="block text-body font-bold leading-tight">{x.who === "jo" ? "You" : nameOf(x.who)}</b>
                <span className="block text-row text-muted-foreground">{x.who === "jo" ? "Episode 9" : off > 0 ? `${off} min behind you` : off < 0 ? `${-off} min ahead of you` : "With you"}</span>
              </span>
              <b className="type-num flex-none text-num">{clock(x.t)}</b>
              {off > 0 && <button type="button" data-go-to={x.who} onClick={() => onGo(x.t)} className={`nd-press h-11 flex-none rounded-[3px] bg-secondary px-3.5 text-row font-bold ${RING}`}>Go back to {nameOf(x.who)}</button>}
            </div>
          );
        })}
        <button type="button" className={`${ROW} h-[60px] !border-t text-body font-bold`}><span className="grid size-10 place-items-center rounded-[3px] bg-secondary"><Plus className="size-5" strokeWidth={2.5} aria-hidden /></span>Invite somebody</button>
        <button type="button" role="switch" aria-checked={can} data-can onClick={onCan} className={`${ROW} h-[64px]`}>
          <b className="min-w-0 flex-1 text-body font-bold">Friends can join you</b>
          <span aria-hidden className={`relative h-8 w-[52px] flex-none rounded-full transition-colors duration-200 ${can ? "bg-foreground" : "bg-edge/60"}`}>
            <i className={`absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-[#06080c] transition-transform duration-200 ${can ? "translate-x-5" : ""}`}>{can && <Check className="size-4 text-foreground" strokeWidth={3} />}</i>
          </span>
        </button>
      </div>
    </Sheet>
  );
}
