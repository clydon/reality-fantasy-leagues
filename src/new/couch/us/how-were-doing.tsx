"use client";

import { useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, Eye, X } from "lucide-react";
import { FitLine } from "../../ui/fit-line";
import { Seat } from "./seat";

// How we're doing: a line a person, and their numbers (docs/design-round/league-games-spec.md, 3 and 5). It knows nothing of what's counted: a league's
// Games tab hands it picks that came right ("9 of 15"), a show's what its games count. Whoever draws it says the words, the order and where a tap goes.

/** One number of somebody's. */
export interface DoingCell {
  /** The count, or a word that stands for one ("1st", "Out"); null: none (`yet`: there could still be one, so it says so; else the place is left empty,
   *  since a nought reads as a bad week). */
  n: number | string | null;
  /** What it's out of ("of 15"), where it's out of something. */
  of?: number | null;
  /** A few words under it, where it isn't: what a place was won with ("22 points"). */
  note?: string;
  yet?: boolean;
  /** Theirs, and nobody's told you yet. */
  held?: boolean;
  /** Stands out: the best of its column. */
  lit?: boolean;
  /** It's won, for good: green, the only colour there is in it. */
  won?: boolean;
  /** A tick or a cross, where that's all there is to it: a pick that stayed, or went. `n` is still what it says to somebody who hears it. */
  mark?: "right" | "wrong";
  onOpen?: () => void;
}
export interface DoingPerson {
  id: string;
  /** Their first name; "You" is yours. */
  name: string;
  you?: boolean;
  /** A word under the name ("6 left to pick"). */
  line?: ReactNode;
  /** One a column, in the columns' order. */
  cells: DoingCell[];
  /** A tap on the person; none: the line isn't a way in. */
  onOpen?: () => void;
}
export interface DoingColumn {
  key: string;
  label: string;
  /** Its numbers a size down, where it's a long run beside weeks (the season). */
  quiet?: boolean;
  /** A name somebody gave it (a game's), in up to three short lines over its numbers, its longest word whole. */
  named?: boolean;
  /** What one night gave each of us, beside a column that's named: as narrow as "+12.5". */
  night?: boolean;
}
export interface DoingDoor {
  key: string;
  label: string;
  onOpen: () => void;
}

/** A column's room. Where there are three of them, or the phone's a narrow one, "9" stands over "of 15" and the columns close up: a name keeps its room,
 *  and is never cut to a letter. */
const roomOf = (tight: boolean, c: DoingColumn) =>
  c.night ? "w-[54px]" : c.named ? "w-[68px] @max-[350px]:w-[60px] @max-[300px]:w-[58px]" : tight ? (c.quiet ? "w-14 @max-[340px]:w-11" : "w-[62px] @max-[340px]:w-12") : "w-[84px] @max-[340px]:w-[62px]";
/** A count nobody's told you yet: the app's still hatch, never a blur. */
export const HeldCount = ({ className = "h-6 w-11" }: { className?: string }) => <span role="img" aria-label="hidden" className={`held-hatch inline-block flex-none rounded-[3px] ${className}`} />;

/** What a cell says to somebody who hears it. */
const said = (c: DoingCell) => (c.held ? "hidden" : c.n === null ? (c.yet ? "not yet" : "none") : c.of != null ? `${c.n} of ${c.of}` : [c.n, c.note].filter((x) => x != null).join(", "));

function Number_({ c, quiet, tight }: { c: DoingCell; quiet?: boolean; tight: boolean }) {
  if (c.held) return <HeldCount />;
  if (c.n === null) return c.yet ? <span className="text-detail text-muted-foreground">Not yet</span> : null;
  if (c.mark) return c.mark === "right" ? <Check className="size-[22px] text-good" strokeWidth={3} aria-hidden /> : <X className="size-[22px] text-muted-foreground" strokeWidth={3} aria-hidden />;
  // (A word is as wide at the smaller size as a place is at its own.)
  const word = typeof c.n === "string" && !/^[+−]?\d/.test(c.n);
  const n = <b className={`type-num whitespace-nowrap ${quiet || word ? "text-num" : "text-num-lead"} ${c.won ? "text-good" : c.lit ? "text-foreground" : "text-foreground/60"}`}>{typeof c.n === "number" ? c.n.toLocaleString("en-US") : c.n}</b>;
  if (c.of == null && !c.note) return n;
  if (tight || c.note)
    return (
      <span className="flex max-w-full flex-col items-end">
        {/* (Its words on one line across the row, whichever size the number's in.) */}
        {c.note ? <span className="flex h-[26px] items-end">{n}</span> : n}
        <span className="mt-1 max-w-full truncate text-badge leading-none text-muted-foreground">{c.note ?? `of ${c.of}`}</span>
      </span>
    );
  return (
    <span className="flex items-baseline gap-1 whitespace-nowrap @max-[340px]:flex-col @max-[340px]:items-end">
      {n}
      <span className="text-detail text-muted-foreground @max-[340px]:text-badge @max-[340px]:leading-none">{`of ${c.of}`}</span>
    </span>
  );
}

/**
 * `aside`: beside the heading, as of when ("After Episode 3"). `under`: under it, in a line or two. `what`: what the numbers count, over the names ("Picked right"). `most`: past one more than
 * this many, the best few and you stand and the rest are a tap on. `order`: how the list goes, under `what`, where a column could mislead. `foot`: a line under them all. `show`: what's held of these numbers, and the one way to
 * see it. `doors`: the ways on, along the foot (two at most).
 */
export function HowWereDoing({ title = "How we’re doing", aside, under, what, order, cols, people, most = 5, foot, show, doors = [] }: { title?: string; aside?: ReactNode; under?: ReactNode; foot?: ReactNode; what: string; order?: string | null; cols: DoingColumn[]; people: DoingPerson[]; most?: number; show?: { label: string; onShow: () => void } | null; doors?: DoingDoor[] }) {
  const [all, setAll] = useState(false);
  const top = people.slice(0, most - 1);
  const few = people.length > most + 1 && !all ? [...top, ...(top.some((p) => p.you) ? people.slice(most - 1, most) : people.filter((p) => p.you))] : people;
  const tight = cols.length > 2;
  const open = people.some((p) => p.onOpen);
  return (
    <section className="pt-8" data-doing={people.length}>
      <div className="flex items-end justify-between gap-3">
        <h2 className="type-section">{title}</h2>
        {aside && <span className="flex-none text-detail text-muted-foreground">{aside}</span>}
      </div>
      {under}
      <div className="@container mt-4 overflow-hidden rounded-[4px] bg-card">
        <div className={`flex min-h-10 ${cols.some((c) => c.named) ? "items-end" : "items-center"} py-1.5 font-semibold text-muted-foreground ${open ? `pr-[38px] ${tight ? "@max-[300px]:pr-3.5" : ""}` : "pr-3.5"} ${tight ? "text-badge" : "text-detail @max-[340px]:text-badge"}`}>
          <span className="min-w-0 flex-1 pl-3.5 leading-tight">
            <span className="block truncate">{what}</span>
            {order && (
              <span data-doing-order className="block text-badge font-medium @max-[340px]:text-balance">
                {order}
              </span>
            )}
          </span>
          {cols.map((c) => (
            // eslint-disable-next-line design-system/no-hand-typed-size -- on a narrow phone, three columns of people's own words: "Elimination" is whole at these and cut at 11
            <span key={c.key} className={`flex-none text-right ${c.named ? "pl-1.5 text-badge leading-[1.15] [overflow-wrap:normal] @max-[350px]:text-[10.5px] @max-[300px]:pl-1 @max-[300px]:text-[10px]" : `whitespace-nowrap ${tight ? "@max-[340px]:whitespace-normal @max-[340px]:leading-tight @max-[340px]:pl-2" : ""}`} ${roomOf(tight, c)}`}>
              {c.label}
            </span>
          ))}
        </div>
        {few.map((p) => {
          const who = (
            <>
              <Seat id={p.id} name={p.name} you={p.you} size={36} />
              <span className="min-w-0 flex-1">
                {/* Never cut: a long one steps down, then takes two lines. */}
                <span data-doing-name className={`block text-body ${p.you ? "font-extrabold" : "font-semibold"}`}>
                  <FitLine two least={11} sizes={[16, 15, 14, 13]}>
                    {p.name}
                  </FitLine>
                </span>
                {p.line && <span className="block whitespace-nowrap text-badge text-muted-foreground @max-[300px]:whitespace-normal @max-[300px]:leading-tight">{p.line}</span>}
              </span>
            </>
          );
          const row = "flex min-h-[62px] min-w-0 flex-1 items-center gap-3 pl-3.5 text-left";
          return (
            <div key={p.id} data-doing-row={p.id} data-you={p.you || undefined} className={`flex items-stretch border-t border-border ${open ? `pr-2.5 ${tight ? "@max-[300px]:pr-3.5" : ""}` : "pr-3.5"}`}>
              {p.onOpen ? (
                <button type="button" data-doing-open onClick={p.onOpen} className={`nd-press ${row} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground`}>
                  {who}
                </button>
              ) : (
                <span className={row}>{who}</span>
              )}
              {p.cells.map((c, i) => {
                const col = cols[i];
                const cls = `flex flex-none items-center justify-end ${roomOf(tight, col)}`;
                const label = `${p.name}, ${col.label}: ${said(c)}`;
                return c.onOpen ? (
                  <button key={col.key} type="button" data-doing-cell={col.key} aria-label={label} onClick={c.onOpen} className={`nd-press ${cls} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground`}>
                    <Number_ c={c} quiet={col.quiet} tight={tight} />
                  </button>
                ) : (
                  <span key={col.key} data-doing-cell={col.key} aria-label={label} role="img" className={cls}>
                    <Number_ c={c} quiet={col.quiet} tight={tight} />
                  </span>
                );
              })}
              {open && (p.onOpen ? <button type="button" tabIndex={-1} aria-hidden onClick={p.onOpen} className={`grid w-7 flex-none place-items-center justify-items-end ${tight ? "@max-[300px]:hidden" : ""}`}><ChevronRight className="size-4 text-muted-foreground" /></button> : <span className={`w-7 flex-none ${tight ? "@max-[300px]:hidden" : ""}`} />)}
            </div>
          );
        })}
        {few.length < people.length && (
          <button type="button" data-doing-all onClick={() => setAll(true)} className="nd-press flex min-h-12 w-full items-center justify-center gap-1.5 border-t border-border text-row font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
            {`All ${people.length} of you`}
            <ChevronDown className="size-[18px]" aria-hidden />
          </button>
        )}
        {foot && <p className="border-t border-border px-3.5 py-2.5 text-pretty text-detail text-muted-foreground">{foot}</p>}
        {show && (
          <button type="button" data-doing-show onClick={show.onShow} className="nd-press flex min-h-12 w-full items-center justify-center gap-2 border-t border-border text-row font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
            <Eye className="size-[18px]" aria-hidden />
            {show.label}
          </button>
        )}
        {doors.length > 0 && (
          <div className="flex border-t border-border">
            {doors.map((d, i) => (
              <button key={d.key} type="button" data-doing-door={d.key} onClick={d.onOpen} className={`nd-press flex min-h-12 min-w-0 flex-1 items-center justify-between gap-1 px-3.5 py-1.5 text-left text-row font-semibold leading-tight focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${i ? "border-l border-border" : ""}`}>
                {d.label}
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
