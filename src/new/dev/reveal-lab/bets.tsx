"use client";

// One way of betting, before an episode, during one and on a game on TV (docs/design-round/reveal-and-bets-spec.md, "Betting"): a question, its answers, and
// a tray of chips under them. Tap an answer, then chips onto it; they add up, and a tap on the pile takes the last one back. What's on the table is the bet.
import { Minus } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Btn } from "../../ui/parts";
import { FitName } from "../../ui/fit-line";
import { Face } from "../../show/parts";
import { Disc } from "../../ui/chip-tray";
import { slideChip, type ChipKind } from "../../ui/chip";
import { addedUp, all, back, profit, put, staked, type Bets, type Question } from "./bet-model";

const KIND: Record<number, ChipKind> = { 10: 0, 20: 0, 50: 1, 100: 2 };
const kindOf = (chips: number[], i: number, small: boolean): ChipKind => (small ? (chips[i] === 20 ? 2 : 0) : (KIND[chips[i]] ?? 2));

/** What you've put down on one answer: the chips, and what they come to. Its own button: a tap takes the last one back. */
function Pile({ chips, small, faces, onBack, label }: { chips: number[]; small: boolean; faces: boolean; onBack: () => void; label: string }) {
  const sum = addedUp(chips);
  const shown = chips.slice(-4);
  return (
    <button type="button" onClick={onBack} aria-label={label} data-pile={sum} className={`nd-press absolute right-0 grid h-[58px] w-[54px] place-items-end justify-center ${faces ? "bottom-[22px]" : "bottom-1/2 translate-y-1/2"}`}>
      <span className="relative block" style={{ width: 40, height: 38 + (shown.length - 1) * 5 }}>
        {shown.map((_, i) => (
          <span key={i} data-chip-at={i === shown.length - 1 ? "top" : undefined} className="absolute left-1/2 -translate-x-1/2" style={{ bottom: i * 5 + 3 }}>
            <Disc size={34} kind={kindOf(chips, chips.length - shown.length + i, small)} />
          </span>
        ))}
        <b className="type-num absolute inset-x-[-14px] top-[7px] text-center text-num text-white" style={{ textShadow: "0 0 3px #05070c, 0 1px 6px #05070c, 0 0 9px #05070c" }}>{sum.toLocaleString("en-US")}</b>
        <span aria-hidden className="absolute -right-1.5 -top-1.5 grid size-4 place-items-center rounded-full bg-foreground text-background"><Minus className="size-3" strokeWidth={3.5} /></span>
      </span>
    </button>
  );
}

function Answers({ q, bets, on, small = false, onPick, onBack }: { q: Question; bets: Bets; on: string | null; small?: boolean; onPick: (id: string) => void; onBack: (id: string) => void }) {
  const faces = q.answers.some((a) => a.photo);
  const across = small || q.answers.length > 12 ? 5 : 4;
  // As large as the room there is, so nobody has to scroll to find who they want.
  const tall = small ? 56 : `clamp(56px, calc((100dvh - 452px) / ${Math.ceil(q.answers.length / across)} - 31px), 104px)`;
  return (
    <div className={`grid gap-[5px] ${!faces ? (q.answers.length > 1 ? "grid-cols-2" : "") : across === 5 ? "grid-cols-5" : "grid-cols-4"}`} data-answers={q.id}>
      {q.answers.map((a) => {
        const chips = bets[q.id]?.[a.id] ?? [];
        const lit = on === a.id || chips.length > 0;
        return (
          <div key={a.id} className={`relative min-w-0 ${lit ? "chosen" : "bg-card"}`} data-answer={a.id} data-on={on === a.id || undefined}>
            <button type="button" aria-pressed={on === a.id} onClick={() => onPick(a.id)} className="nd-press block w-full">
              {faces ? (
                <>
                  <Face src={a.photo ?? null} name={a.name} style={{ height: tall }} className="block w-full object-[center_15%]" />
                  {lit && <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-foreground" />}
                  <span className="flex h-[26px] items-center justify-center px-0.5 text-center text-detail font-semibold leading-none"><FitName px={13} least={10}>{a.name}</FitName></span>
                </>
              ) : a.legs ? (
                <span className="flex items-center gap-3 p-3 text-left">
                  <span className="flex flex-none gap-[3px]">{a.legs.map((l) => <Face key={l.says} src={l.photo ?? null} name={l.name} className="h-[76px] w-[60px]" />)}</span>
                  <span className="min-w-0 flex-1 pr-12">
                    {a.legs.map((l) => <b key={l.says} className="type-row block leading-tight">{`${l.name} ${l.says}`}</b>)}
                    <span className="mt-1.5 block text-detail text-muted-foreground">{every(a.pays ?? q.pays)}</span>
                  </span>
                </span>
              ) : (
                <span className={`flex flex-col items-start justify-center gap-1 pl-4 ${small ? "h-[76px]" : "h-[104px]"}`}>
                  <b className="type-caption text-num-lead">{a.name}</b>
                  <span className="text-detail text-muted-foreground">{every(a.pays ?? q.pays)}</span>
                </span>
              )}
            </button>
            {chips.length > 0 && <Pile chips={chips} small={small} faces={faces} onBack={() => onBack(a.id)} label={`Take ${chips[chips.length - 1]} back off ${a.name}`} />}
          </div>
        );
      })}
    </div>
  );
}

/** The chips you have, what you've left, and everything in one. What there isn't enough for is dimmed in its place. */
function Tray({ sizes, left, free = 0, on, full, onChip, onAll, note }: { sizes: number[]; left: number; free?: number; on: string | null; full?: string | null; onChip: (n: number, from: DOMRect | null) => void; onAll?: () => void; note: ReactNode }) {
  const small = sizes.length < 3;
  return (
    <div className="border-t border-border bg-plate px-4 pb-3 pt-2.5" data-tray>
      <p className="min-h-[22px] text-center text-row font-semibold" aria-live="polite" data-tray-says>{full ?? note}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="min-w-[74px] leading-none max-[375px]:min-w-[64px]">
          <b className="type-num block text-num-lead" data-left>{left.toLocaleString("en-US")}</b>
          <span className="mt-1 block text-detail text-plate-muted">{free > 0 ? `${free} free` : "left"}</span>
        </span>
        <span className="flex items-center gap-2.5 max-[375px]:gap-1">
          {sizes.map((n, i) => {
            const can = !!on && left >= n && !full;
            return (
              <button key={n} type="button" disabled={!can} data-chip-home={n} aria-label={`Put ${n} on it`} onClick={(e) => onChip(n, e.currentTarget.getBoundingClientRect())} className="nd-press grid size-[54px] place-items-center disabled:opacity-40">
                <Disc size={48} kind={small ? (i ? 2 : 0) : (i as ChipKind)} n={n} />
              </button>
            );
          })}
          {onAll && (
            <button type="button" disabled={!on || left <= 0} onClick={onAll} data-all-in className="nd-press type-caption h-[48px] whitespace-nowrap bg-card px-3.5 text-num max-[375px]:px-2 italic outline-1 -outline-offset-1 outline-edge disabled:opacity-40">All in</button>
          )}
        </span>
      </div>
    </div>
  );
}

/** A bet placed: the state of a table, whoever's drawing it. */
export function useTable(start: Bets, bank: number, first: string | null = null) {
  const [bets, setBets] = useState(start);
  const [on, setOn] = useState<string | null>(first);
  const last = useRef(0);
  /** A second tap as quick as a slip is the first one's. */
  const slip = () => {
    const now = Date.now(), was = last.current;
    last.current = now;
    return now - was < 120;
  };
  const fly = (q: Question, answer: string, from: DOMRect | null) => requestAnimationFrame(() => slideChip(document.querySelector(`[data-bets="${q.id}"] [data-answer="${answer}"] [data-chip-at=top] .chip-land > span`), from));
  return {
    bets, on, setOn,
    left: bank - staked(bets),
    chip: (q: Question, n: number, from: DOMRect | null) => on && !slip() && (setBets(put(bets, q, on, n, bank)), fly(q, on, from)),
    all: (q: Question, from: DOMRect | null = null) => on && !slip() && (setBets(all(bets, q, on, bank)), fly(q, on, from)),
    back: (q: Question, a: string) => !slip() && (setBets(back(bets, q, a)), setOn(a)),
  };
}

/** The odds, said in chips. */
const every = (pays: number) => `20 wins ${profit(20, pays)}`;
const wins = (q: Question, bets: Bets, on: string | null) => {
  const a = q.answers.find((x) => x.id === on);
  if (!a) return q.answers.some((x) => x.photo) ? "Tap who you think it is" : "Tap your answer";
  const sum = addedUp(bets[q.id]?.[a.id] ?? []);
  return sum ? `${sum.toLocaleString("en-US")} on ${a.legs ? "both" : a.name} wins ${profit(sum, a.pays ?? q.pays).toLocaleString("en-US")}` : `Now put chips on ${a.legs ? "it" : a.name}`;
};

/** Before an episode: all of its questions, a tab each, every one saying what you've on it. The button under them is the next question, or Done on the last one and
 *  whenever you've nothing left to bet: all in is never a dead end. The tabs still go anywhere, and a chip taken back makes room. `under`: the page it closes onto. */
export function BetSheet({ title, until, questions, bank, free, start = {}, at = 0, on = null, under }: { title: string; until: string; questions: Question[]; bank: number; free: number; start?: Bets; at?: number; on?: string | null; under: ReactNode }) {
  const t = useTable(start, bank, on);
  const [k, setK] = useState(at);
  const q = questions[k];
  const go = (i: number) => { setK(i); t.setOn(Object.keys(t.bets[questions[i].id] ?? {})[0] ?? null); };
  const done = t.left <= 0 || k === questions.length - 1;
  const [shut, setShut] = useState<"open" | "going" | "shut">("open");
  const close = () => setShut(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "shut" : "going");
  const note = t.left <= 0 && !addedUp(t.bets[q.id]?.[t.on ?? ""] ?? []) ? "Nothing left. Take some back first." : wins(q, t.bets, t.on);
  const sheet = (
    <div className={`absolute inset-0 z-10 flex flex-col bg-background ${shut === "going" ? "rv-down" : ""}`} onAnimationEnd={(e) => e.target === e.currentTarget && setShut("shut")} data-bets={q.id}>
      <header className="flex flex-none items-start justify-between gap-3 px-4 pb-3 pt-4">
        <span className="min-w-0">
          <h1 className="type-section text-num-lead">{title}</h1>
          <span className="type-sub mt-1 block text-muted-foreground">{until}</span>
        </span>
        <button type="button" onClick={close} className="-mr-2 -mt-2 h-11 flex-none px-2 text-row font-bold">Close</button>
      </header>
      <div role="tablist" aria-label="Bets" className="mx-4 grid flex-none gap-[3px]" style={{ gridTemplateColumns: `repeat(${questions.length}, minmax(0,1fr))` }}>
        {questions.map((x, i) => {
          const sum = Object.values(t.bets[x.id] ?? {}).reduce((s, c) => s + addedUp(c), 0);
          return (
            <button key={x.id} type="button" role="tab" aria-selected={i === k} onClick={() => go(i)} className={`nd-press h-[54px] min-w-0 px-1 text-center ${i === k ? "chosen" : "bg-card text-muted-foreground"}`}>
              <span className="block text-detail font-bold leading-none"><FitName px={13} least={11}>{x.short}</FitName></span>
              <b className={`type-num mt-1.5 block text-body ${sum ? "text-foreground" : "text-muted-foreground"}`}>{sum.toLocaleString("en-US")}</b>
            </button>
          );
        })}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-5">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="type-caption text-balance text-headline-card italic leading-[.95] [word-spacing:.12em]">{q.ask}</h2>
          {q.answers.some((a) => a.photo) && <span className="flex-none text-row text-muted-foreground">{every(q.pays)}</span>}
        </div>
        <Answers q={q} bets={t.bets} on={t.on} onPick={t.setOn} onBack={(a) => t.back(q, a)} />
      </div>
      <Tray
        sizes={[20, 50, 100]}
        left={t.left}
        free={Math.max(0, free - staked(t.bets))}
        on={t.on}
        onChip={(n, from) => t.chip(q, n, from)}
        onAll={() => t.all(q)}
        note={note}
      />
      <div className="flex-none bg-plate px-4 pb-4">
        <Btn wide data-bets-next onClick={() => (done ? close() : go(k + 1))}>{done ? "Done" : `Next · ${questions[k + 1].ask}`}</Btn>
      </div>
    </div>
  );
  return (
    <div className="relative h-dvh overflow-hidden">
      {shut !== "open" && <div inert={shut === "going"}>{under}</div>}
      {shut !== "shut" && sheet}
    </div>
  );
}
/** While it's on, and on a game on TV: one question on the same table, with its own clock, never more than `cap` on it. */
export function LiveTable({ q, bank, start = {}, on = null, cap = 40, secs, of = 30, top }: { q: Question; bank: number; start?: Bets; on?: string | null; cap?: number; secs: number; of?: number; top: ReactNode }) {
  const t = useTable(start, bank, on);
  const capped = { ...q, cap };
  const full = staked(t.bets) >= cap ? `${wins(q, t.bets, t.on)} · that’s the most` : null;
  return (
    <section className="bg-background" data-bets={q.id}>
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-3">
        <h2 className="type-caption min-w-0 text-balance text-headline-card italic leading-[.95] [word-spacing:.12em]">{q.ask}</h2>
        {top}
      </div>
      <span className="mx-4 mb-2.5 block h-1 bg-card" role="timer" aria-label={`${secs} seconds left`}><i className="block h-full bg-foreground" style={{ width: `${(secs / of) * 100}%` }} /></span>
      <div className="px-4 pb-3"><Answers q={q} bets={t.bets} on={t.on} small onPick={t.setOn} onBack={(a) => t.back(q, a)} /></div>
      <Tray sizes={[10, 20]} left={t.left} on={t.on} full={full} onChip={(n, from) => t.chip(capped, n, from)} note={wins(q, t.bets, t.on)} />
    </section>
  );
}
