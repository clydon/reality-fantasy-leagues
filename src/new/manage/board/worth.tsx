"use client";

// What scores, in a game's settings (docs/design-round/game-board-shape.md): the named scorings it could be on, and what the most telling things are worth in the one it is. The rest, and
// changing a number, is the Scoring page's (`onAll`, `sets.own`: whoever draws these says what they do), or here under them for a game that hasn't got one yet (`sets.each`). No server
// here: a show's sets are handed in by name.
import { useState } from "react";
import { ArrowRight, ChevronDown, Pencil } from "lucide-react";
import type { BoardFacts, BoardWorth } from "@/lib/game/game-board";
import { pts } from "@/lib/game/scoring-words";
import { LEAST, MOST, STEP } from "@/lib/game/scoring-worth";
import { Stepped } from "./controls";
import { Num } from "./kit";

/** The scorings by name, in the order they're wanted: the show's own, none that take any off, each one saved. Your own numbers are always last: `own` goes to the page that changes them,
 *  `each` changes one of them here. */
export interface PointSets {
  on: string | null;
  list: { key: string; name: string }[];
  pick: (key: string) => void;
  own?: () => void;
  each?: (id: string, points: number) => void;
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

/** Everything that scores, each with its number to change, in the order they were in when it was opened: a row that moved as its number did would be another's by the next tap. */
function Every({ rows, each }: { rows: BoardWorth[]; each: (id: string, points: number) => void }) {
  const [order] = useState(() => rows.map((r) => r.id));
  const at = new Map(rows.map((r) => [r.id, r]));
  return (
    <div data-points-each className="board-in bg-background/45">
      {[...order, ...rows.map((r) => r.id).filter((id) => !order.includes(id))].flatMap((id) => {
        const r = at.get(id);
        return r ? [
          <div key={id} data-each={id} className="flex min-h-[54px] items-center gap-3 border-t border-border py-1 pl-3.5 pr-2">
            <span className={`min-w-0 flex-1 text-row font-semibold leading-tight ${r.v ? "" : "text-muted-foreground"}`}>{r.says}</span>
            <Stepped n={r.v / STEP} min={LEAST / STEP} max={MOST / STEP} what={r.says} shown={<span style={{ fontSize: 24 }}>{pts(r.v)}</span>} onSet={(n) => each(id, n * STEP)} />
          </div>,
        ] : [];
      })}
    </div>
  );
}
/** Six of them, each where it stays whichever scoring is tried, and the way to all of them: their page (`onAll`), or here under them, to read (`rest`) or to change (`each`). */
export function Worth({ things, all, onAll, rest = null, each = null, open, onOpen }: { things: BoardWorth[]; all: number; onAll?: () => void; rest?: { n: string; says: string }[] | null; each?: { rows: BoardWorth[]; set: (id: string, points: number) => void } | null; open: boolean; onOpen: (open: boolean) => void }) {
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
          {open && <Every rows={each.rows} each={each.set} />}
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
