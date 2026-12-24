"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Eye } from "lucide-react";
import { Avatar } from "../../ui/bars";

// How we're doing: a line a person, and their numbers (docs/design-round/league-games-spec.md, 3 and 5). It knows nothing of what's counted: a league's
// Games tab hands it picks that came right ("9 of 15"), a show's what its games count. Whoever draws it says the words, the order and where a tap goes.

/** One number of somebody's. */
export interface DoingCell {
  /** The count; null: none (`yet`: there could still be one, so it says so; else the place is left empty, since a nought reads as a bad week). */
  n: number | null;
  /** What it's out of ("of 15"), where it's out of something. */
  of?: number | null;
  yet?: boolean;
  /** Theirs, and nobody's told you yet. */
  held?: boolean;
  /** Stands out: the best of its column. */
  lit?: boolean;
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
}
export interface DoingDoor {
  key: string;
  label: string;
  onOpen: () => void;
}

/** A count nobody's told you yet: the app's still hatch, never a blur. */
export const HeldCount = ({ className = "h-6 w-11" }: { className?: string }) => <span role="img" aria-label="hidden" className={`held-hatch inline-block flex-none rounded-[3px] ${className}`} />;

/** What a cell says to somebody who hears it. */
const said = (c: DoingCell) => (c.held ? "hidden" : c.n === null ? (c.yet ? "not yet" : "none") : c.of != null ? `${c.n} of ${c.of}` : String(c.n));

function Number_({ c, quiet, tight }: { c: DoingCell; quiet?: boolean; tight: boolean }) {
  if (c.held) return <HeldCount />;
  if (c.n === null) return c.yet ? <span className="text-detail text-muted-foreground">Not yet</span> : null;
  const n = <b className={`type-num ${quiet ? "text-num" : "text-num-lead"} ${c.lit ? "text-foreground" : "text-foreground/60"}`}>{c.n.toLocaleString("en-US")}</b>;
  if (c.of == null) return n;
  // Three columns: "9" stands over "of 15", so a name keeps its room.
  if (tight)
    return (
      <span className="flex flex-col items-end">
        {n}
        <span className="mt-1 text-badge leading-none text-muted-foreground">{`of ${c.of}`}</span>
      </span>
    );
  return (
    <span className="whitespace-nowrap">
      {n}
      <span className="text-detail text-muted-foreground">{` of ${c.of}`}</span>
    </span>
  );
}

/**
 * `what`: what the numbers count, over the names ("Picked right"). `most`: past one more than this many, the best few and you stand and the rest are a tap
 * on. `show`: what's held of these numbers, and the one way to see it. `doors`: the ways on, along the foot (two at most).
 */
export function HowWereDoing({ title = "How we’re doing", what, cols, people, most = 5, show, doors = [] }: { title?: string; what: string; cols: DoingColumn[]; people: DoingPerson[]; most?: number; show?: { label: string; onShow: () => void } | null; doors?: DoingDoor[] }) {
  const [all, setAll] = useState(false);
  const top = people.slice(0, most - 1);
  const few = people.length > most + 1 && !all ? [...top, ...(top.some((p) => p.you) ? people.slice(most - 1, most) : people.filter((p) => p.you))] : people;
  const tight = cols.length > 2;
  const wide = (c: DoingColumn) => (tight ? (c.quiet ? 56 : 62) : 84);
  const open = people.some((p) => p.onOpen);
  return (
    <section className="pt-8" data-doing={people.length}>
      <h2 className="type-section">{title}</h2>
      <div className="@container mt-4 overflow-hidden rounded-[4px] bg-card">
        <div className={`flex h-10 items-center font-semibold text-muted-foreground ${open ? "pr-[38px]" : "pr-3.5"} ${tight ? "text-badge" : "text-detail"}`}>
          <span className="min-w-0 flex-1 truncate pl-3.5">{what}</span>
          {cols.map((c) => (
            <span key={c.key} className="flex-none whitespace-nowrap text-right" style={{ width: wide(c) }}>
              {c.label}
            </span>
          ))}
        </div>
        {few.map((p) => {
          const who = (
            <>
              <Avatar id={p.id} name={p.name} size={36} />
              <span className="min-w-0">
                <span data-doing-name className={`block truncate text-body ${p.you ? "font-extrabold" : "font-semibold"}`}>
                  {p.name}
                </span>
                {p.line && <span className="block whitespace-nowrap text-badge text-muted-foreground">{p.line}</span>}
              </span>
            </>
          );
          const row = "flex min-h-[62px] min-w-0 flex-1 items-center gap-3 pl-3.5 text-left";
          return (
            <div key={p.id} data-doing-row={p.id} data-you={p.you || undefined} className={`flex items-stretch border-t border-border ${open ? "pr-2.5" : "pr-3.5"}`}>
              {p.onOpen ? (
                <button type="button" data-doing-open onClick={p.onOpen} className={`nd-press ${row} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground`}>
                  {who}
                </button>
              ) : (
                <span className={row}>{who}</span>
              )}
              {p.cells.map((c, i) => {
                const col = cols[i];
                const cls = "flex flex-none items-center justify-end";
                const label = `${p.name}, ${col.label}: ${said(c)}`;
                const style = { width: wide(col) };
                return c.onOpen ? (
                  <button key={col.key} type="button" data-doing-cell={col.key} aria-label={label} onClick={c.onOpen} className={`nd-press ${cls} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground`} style={style}>
                    <Number_ c={c} quiet={col.quiet} tight={tight} />
                  </button>
                ) : (
                  <span key={col.key} data-doing-cell={col.key} aria-label={label} role="img" className={cls} style={style}>
                    <Number_ c={c} quiet={col.quiet} tight={tight} />
                  </span>
                );
              })}
              {open && (p.onOpen ? <button type="button" tabIndex={-1} aria-hidden onClick={p.onOpen} className="grid w-7 flex-none place-items-center justify-items-end"><ChevronRight className="size-4 text-muted-foreground" /></button> : <span className="w-7 flex-none" />)}
            </div>
          );
        })}
        {few.length < people.length && (
          <button type="button" data-doing-all onClick={() => setAll(true)} className="nd-press flex min-h-12 w-full items-center justify-center gap-1.5 border-t border-border text-row font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
            {`All ${people.length} of you`}
            <ChevronDown className="size-[18px]" aria-hidden />
          </button>
        )}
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
