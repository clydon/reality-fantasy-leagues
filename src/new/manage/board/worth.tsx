"use client";

// What scores, in a game's settings (docs/design-round/game-board-shape.md): the named scorings it could be on, and what the most telling things are worth in the one it is. The rest, and
// changing a number, is the Scoring page's (`onAll`, `sets.own`: whoever draws these says what they do), or here under them for a game that hasn't got one yet (`sets.each`). No server
// here: a show's sets are handed in by name.
import { useState } from "react";
import { ArrowRight, Check, ChevronDown, Pencil, Plus, Repeat, X } from "lucide-react";
import type { BoardFacts, BoardWorth } from "@/lib/game/game-board";
import { MOMENT_POINTS } from "@/lib/game/moment-points.js";
import { pts } from "@/lib/game/scoring-words";
import type { OwnMoment, PointLine } from "@/lib/game/start-board";
import { Step } from "./controls";
import { Num } from "./kit";

/** The scorings by name, in the order they're wanted: the show's own, none that take any off, each one saved. Your own numbers are always last: `own` goes to the page that changes them,
 *  under everything that scores (`PointLines`) each can be changed here. */
export interface PointSets {
  on: string | null;
  list: { key: string; name: string }[];
  pick: (key: string) => void;
  own?: () => void;
}
/** Everything that scores, each number to change here: for a game that hasn't got a Scoring page yet. */
export interface PointLines {
  rows: PointLine[];
  /** What one tap makes it; null where it goes no further. */
  next: (line: PointLine, dir: 1 | -1) => number | null;
  set: (id: string, points: number) => void;
  /** Only some of them count, and which is said here: one ticked, or not. */
  tick?: (id: string) => void;
  /** Each counts for one: there's no number to change. */
  still?: boolean;
  /** Their own, scoring for whoever has the person it happens to. */
  own?: { list: OwnMoment[]; most: number; hints: string[]; put: (list: OwnMoment[]) => void };
}
export function Sets({ s, onOwn }: { s: PointSets; /** Where there's no page of them to go to. */ onOwn: () => void }) {
  const tile = (on: boolean) => `nd-press flex min-h-[52px] min-w-0 items-center justify-center gap-2 rounded-[3px] px-2 py-1.5 text-center text-row font-bold leading-tight ${on ? "chosen" : "bg-foreground/[.06]"}`;
  return (
    <div data-point-sets role="group" aria-label="Which points" className="mb-2 grid grid-cols-2 gap-1.5">
      {s.list.map((x) => <button key={x.key} type="button" data-set={x.key} aria-pressed={s.on === x.key} onClick={() => s.on !== x.key && s.pick(x.key)} className={tile(s.on === x.key)}>{x.name}</button>)}
      <button type="button" data-set="own" aria-pressed={s.on === "own"} onClick={s.own ?? onOwn} className={`${tile(s.on === "own")} ${s.list.length % 2 ? "" : "col-span-2"}`}>
        <Pencil className="size-4 flex-none" strokeWidth={2.5} aria-hidden />
        Your own
      </button>
    </div>
  );
}

/** A game that's won stat by stat: each by its letters, as the block has them, and what they stand for. */
export const Stats = ({ rows }: { rows: NonNullable<BoardFacts["table"]> }) => (
  <div data-points-table className="overflow-hidden rounded-[4px] bg-card">
    {rows.map((r) => (
      <div key={r.n} className="flex min-h-11 items-center gap-3 border-t border-border px-3.5 first:border-t-0">
        <span className="w-[62px] flex-none"><b className="type-caption inline-block rounded-[3px] bg-foreground/[.16] px-2 py-1.5 text-body leading-none">{r.n}</b></span>
        <span className="min-w-0 flex-1 text-row font-semibold">{r.says}</span>
        {r.least && <span className="flex-none text-detail font-semibold text-muted-foreground">Least wins</span>}
      </div>
    ))}
  </div>
);

/** One of them: its tick where only some count, its name, and its number between minus and plus. */
function Line({ says, n, down, up, ticked, onTick, quiet = false, children, data }: { says: string; n: string | null; down?: () => void; up?: () => void; ticked?: boolean; onTick?: () => void; quiet?: boolean; children?: React.ReactNode; data: string }) {
  return (
    <div data-each={data} className="flex min-h-[54px] items-center gap-2.5 border-t border-border py-1 pl-3.5 pr-1.5">
      {onTick && (
        <button type="button" role="checkbox" aria-checked={!!ticked} aria-label={says} onClick={onTick} className="nd-press -my-1 -ml-3.5 grid h-[52px] w-[46px] flex-none place-items-center">
          <span aria-hidden className={`grid size-[22px] place-items-center rounded-[3px] ${ticked ? "bg-good text-good-foreground" : "shadow-[inset_0_0_0_2px_var(--edge)]"}`}>{ticked && <Check className="size-4" strokeWidth={3.25} />}</span>
        </button>
      )}
      <span className={`min-w-0 flex-1 text-row font-semibold leading-tight ${quiet ? "text-muted-foreground" : ""}`}>{says}{children}</span>
      {n !== null && (
        <span className="flex flex-none items-center">
          <Step dir={-1} off={!down} what={says} onClick={() => down?.()} />
          <output aria-label={says} className="grid w-[62px] place-items-center"><Num key={n} size={n.length > 6 ? 17 : 24} className="board-in whitespace-nowrap text-center">{n}</Num></output>
          <Step dir={1} off={!up} what={says} onClick={() => up?.()} />
        </span>
      )}
    </div>
  );
}
const Under = ({ children }: { children: string }) => <h4 className="type-label border-t border-border px-3.5 pb-1 pt-3.5 text-muted-foreground">{children}</h4>;
/** Everything that scores, each with its number to change, in the order they were in when it was opened: a row that moved as its number did would be another's by the next tap. A long list is
 *  by its parts, and what pays nothing is under it all, a tap away. */
function Every({ p }: { p: PointLines }) {
  const [came] = useState(() => new Map(p.rows.map((r, i) => [r.id, { i, off: !!r.of && !r.v }])));
  const [more, setMore] = useState(false);
  const rows = [...p.rows].sort((a, b) => (came.get(a.id)?.i ?? 999) - (came.get(b.id)?.i ?? 999));
  const [on, off] = [rows.filter((r) => !came.get(r.id)?.off), rows.filter((r) => came.get(r.id)?.off)];
  const list = (xs: PointLine[]) =>
    xs.map((r, i) => {
      const [down, up] = [p.next(r, -1), p.next(r, 1)];
      const out = r.counts === false;
      return (
        <div key={r.id} className="contents">
          {r.of && r.of !== xs[i - 1]?.of && <Under>{r.of}</Under>}
          <Line data={r.id} says={r.says} quiet={out || !r.v} n={p.still || out ? null : r.n} down={down === null ? undefined : () => p.set(r.id, down)} up={up === null ? undefined : () => p.set(r.id, up)} ticked={r.counts} onTick={p.tick && r.counts !== undefined ? () => p.tick!(r.id) : undefined} />
        </div>
      );
    });
  return (
    <div data-points-each className="board-in bg-background/45">
      {p.own && <Own o={p.own} />}
      {list(on)}
      {off.length > 0 && (
        <button type="button" data-points-rest aria-expanded={more} onClick={() => setMore(!more)} className="nd-press flex min-h-12 w-full items-center gap-2 border-t border-border px-3.5 text-left text-row font-bold">
          <span className="flex-1">Worth nothing <Num size={19} className="ml-1 text-muted-foreground">{off.length}</Num></span>
          <ChevronDown className={`size-4 text-muted-foreground transition-transform ${more ? "rotate-180" : ""}`} strokeWidth={2.75} aria-hidden />
        </button>
      )}
      {more && list(off)}
    </div>
  );
}
const OFTEN: Record<OwnMoment["counted"], string> = { yesNo: "Once an episode", eachTime: "Every time" };
/** Something of their own, in their words: a line to say it on, and each one said with its number, how often it counts, and a way to take it off. */
function Own({ o }: { o: NonNullable<PointLines["own"]> }) {
  const [text, setText] = useState("");
  const full = o.list.length >= o.most;
  const add = (words: string) => {
    const label = words.trim().replace(/\s+/g, " ").slice(0, 60);
    if (label.length < 3 || full || o.list.some((m) => m.label.toLowerCase() === label.toLowerCase())) return;
    o.put([...o.list, { label, counted: "yesNo", points: MOMENT_POINTS.start }]);
    setText("");
  };
  const put = (i: number, m: Partial<OwnMoment>) => o.put(o.list.map((x, k) => (k === i ? { ...x, ...m } : x)));
  const hints = o.hints.filter((h) => !o.list.some((m) => m.label === h)).slice(0, 3);
  return (
    <>
      <Under>Your own</Under>
      {o.list.map((m, i) => (
        <div key={m.label} className="relative">
          <Line data={`own-${i}`} says={m.label} n={pts(m.points)} down={m.points > 1 ? () => put(i, { points: m.points - 1 }) : undefined} up={m.points < MOMENT_POINTS.limit / 2 ? () => put(i, { points: m.points + 1 }) : undefined}>
            <span className="mt-0.5 flex items-center gap-1">
              <button type="button" data-own-often={m.counted} onClick={() => put(i, { counted: m.counted === "yesNo" ? "eachTime" : "yesNo" })} className="nd-press -my-1.5 flex min-h-9 items-center gap-1.5 text-detail font-semibold text-muted-foreground"><Repeat className="size-3.5" aria-hidden />{OFTEN[m.counted]}</button>
              <button type="button" aria-label={`Take off: ${m.label}`} data-own-off={i} onClick={() => o.put(o.list.filter((_, k) => k !== i))} className="nd-press -my-1.5 grid size-9 place-items-center text-muted-foreground"><X className="size-4" strokeWidth={2.5} aria-hidden /></button>
            </span>
          </Line>
        </div>
      ))}
      {!full && (
        <form data-own-add className="flex items-center gap-1.5 border-t border-border px-3.5 py-2.5" onSubmit={(e) => (e.preventDefault(), add(text))}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={60} enterKeyHint="done" aria-label="Something of your own that scores" placeholder={hints[0] ?? "Somebody cries"} className="h-11 min-w-0 flex-1 rounded-[3px] bg-foreground/[.07] px-3 text-body font-semibold placeholder:text-muted-foreground" />
          <button type="submit" aria-label="Add it" disabled={text.trim().length < 3} className="nd-press grid size-11 flex-none place-items-center rounded-[3px] bg-foreground/[.1] disabled:opacity-25"><Plus className="size-5" strokeWidth={2.75} aria-hidden /></button>
        </form>
      )}
      {!full && !o.list.length && hints.length > 1 && (
        <div className="flex flex-wrap gap-1.5 px-3.5 pb-3.5">
          {hints.slice(1).map((h) => <button key={h} type="button" onClick={() => add(h)} className="nd-press flex min-h-10 items-center gap-1.5 rounded-[3px] bg-foreground/[.07] px-2.5 text-body-small font-bold"><Plus className="size-3.5" strokeWidth={2.75} aria-hidden />{h}</button>)}
        </div>
      )}
    </>
  );
}
/** Six of them, each where it stays whichever scoring is tried, and the way to all of them: their page (`onAll`), or here under them, to read (`rest`) or to change (`each`). */
export function Worth({ things, all, onAll, rest = null, each = null, open, onOpen }: { things: BoardWorth[]; all: number; onAll?: () => void; rest?: { n: string; says: string }[] | null; each?: PointLines | null; open: boolean; onOpen: (open: boolean) => void }) {
  const foot = "nd-press flex min-h-12 w-full items-center gap-2 border-t border-border px-3.5 text-left text-row font-bold";
  return (
    <div data-worth className="overflow-hidden rounded-[4px] bg-card">
      <div className={`grid gap-px bg-border ${things.length === 2 || things.length === 4 ? "grid-cols-2" : things.length === 1 ? "" : "grid-cols-3"}`}>
        {things.map((x, i) => (
          <span key={x.id} className={`flex min-w-0 flex-col items-center gap-1 bg-card px-1 pb-2.5 pt-3 text-center ${things.length === 5 && i === 4 ? "col-span-2" : ""}`}>
            <Num size={28} className={x.v < 0 ? "text-live" : x.v ? "" : "text-muted-foreground"}>{x.n}</Num>
            <span className="text-balance text-detail font-semibold leading-tight text-muted-foreground">{x.says}</span>
          </span>
        ))}
      </div>
      {onAll ? (
        <button type="button" data-all-points onClick={onAll} className={foot}><span className="flex-1">All {all}</span><ArrowRight className="size-5 text-muted-foreground" aria-hidden /></button>
      ) : each ? (
        <>
          <button type="button" data-all-points aria-expanded={open} onClick={() => onOpen(!open)} className={foot}><span className="flex-1">All {all}</span><ChevronDown className={`size-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2.75} aria-hidden /></button>
          {open && <Every p={each} />}
        </>
      ) : rest && rest.length > things.length ? (
        <>
          <button type="button" data-all-points aria-expanded={open} onClick={() => onOpen(!open)} className={foot}><span className="flex-1">All {rest.length}</span><ChevronDown className={`size-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2.75} aria-hidden /></button>
          {open && (
            <div data-points-table className="board-in bg-background/45">
              {rest.map((r) => (
                <div key={r.says} className="flex min-h-11 items-center justify-between gap-3 border-t border-border px-3.5">
                  <span className="min-w-0 text-row font-semibold">{r.says}</span>
                  <Num size={20}>{r.n}</Num>
                </div>
              ))}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
