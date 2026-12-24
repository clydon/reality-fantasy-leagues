"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePersonColour } from "../../ui/bars";
import { HeldCount, type DoingCell } from "./how-were-doing";
import { Seat } from "./seat";

// You and one friend, side by side: you on the left, always (docs/design-round/league-games-spec.md, 5). It knows nothing of what's counted: whoever
// draws it hands the two counts, the lists under them and what each says.

export interface Who {
  id: string;
  name: string;
}

function Big({ c, word }: { c: DoingCell; word: string }) {
  if (c.held)
    return (
      <span className="flex flex-col items-center">
        <HeldCount className="h-10 w-14" />
        <span className="mt-1.5 text-detail text-muted-foreground">hidden</span>
      </span>
    );
  if (c.n === null) return <span className="pt-3 text-detail text-muted-foreground">{c.yet ? "Not yet" : "No picks"}</span>;
  return (
    <span className="flex flex-col items-center">
      <b className={`type-score text-headline ${c.lit ? "" : "text-foreground/60"}`}>{c.n}</b>
      <span className="mt-1.5 whitespace-nowrap text-detail text-muted-foreground">{[c.of != null && `of ${c.of}`, word].filter(Boolean).join(" ")}</span>
    </span>
  );
}
/** The two of you, and a number each. `word`: what the number is ("right"); `over`: said over the two of them ("Ahead in"); `foot`: under them. `line`: under
 *  their name ("Seen Ep 4"). */
export function YouAndThem({ you, them, yours, theirs, word, over, foot, line }: { you: Who; them: Who; yours: DoingCell; theirs: DoingCell; word: string; over?: string; foot?: ReactNode; line?: string | null }) {
  const face = (p: Who, name: string, mine = false) => (
    <span className="flex w-[72px] flex-none flex-col items-center">
      <Seat id={p.id} name={p.name} you={mine} size={48} />
      <b className="type-row mt-2 max-w-full truncate">{name}</b>
      {!mine && line && <span className="mt-0.5 whitespace-nowrap text-badge text-muted-foreground">{line}</span>}
    </span>
  );
  return (
    <div data-you-and={them.id} className="flex items-center rounded-[4px] bg-card px-3 py-4">
      {face(you, "You", true)}
      <span className="flex min-w-0 flex-1 flex-col items-center">
        {over && <span className="mb-2 text-pretty text-center text-detail font-semibold text-muted-foreground">{over}</span>}
        <span className="flex w-full items-start justify-around gap-2">
          <Big c={yours} word={word} />
          <Big c={theirs} word={word} />
        </span>
        {foot && <span className="mt-2.5 text-pretty text-center text-detail">{foot}</span>}
      </span>
      {face(them, them.name)}
    </div>
  );
}

/** A heading over some of what the two of you did, and how it went in a few words at its end. */
export function PairGroup({ title, aside, data, children }: { title: string; aside?: string | null; data?: string; children: ReactNode }) {
  return (
    <section className="mt-6" data-pair-group={data ?? title}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="type-head">{title}</h3>
        {aside && <span className="text-detail text-muted-foreground">{aside}</span>}
      </div>
      <div className="mt-2 overflow-hidden rounded-[4px] bg-card">{children}</div>
    </section>
  );
}

/** One turn of the season (a week, an episode), and the two counts in it; null: nothing of theirs in it. */
export interface PairTurn {
  key: string;
  /** "Week 14", and under its bars "14". */
  label: string;
  short: string;
  yours: { n: number; of: number } | null;
  theirs: { n: number; of: number } | null;
  /** Nobody's told you how it went yet. */
  held?: boolean;
}
const TALL = 64;
/** The season between the two of you, a pair of bars a turn; the numbers over them while there's room. A tap opens that turn, where it's one to open. */
export function PairSeason({ title, what, them, turns, onOpen }: { title: string; /** What the bars count ("Right picks, week by week"). */ what: string; them: Who; turns: PairTurn[]; onOpen?: (key: string) => void }) {
  const colour = usePersonColour(them.id);
  const strip = useRef<HTMLDivElement>(null);
  // Opened on the latest.
  useEffect(() => {
    if (strip.current) strip.current.scrollLeft = strip.current.scrollWidth;
  }, [turns.length]);
  if (turns.length < 2) return null;
  const top = Math.max(1, ...turns.flatMap((t) => [t.yours?.n ?? 0, t.theirs?.n ?? 0]));
  const said = turns.length < 9;
  const bar = (x: PairTurn["yours"], mine: boolean) => (
    <span className={`flex flex-col items-center gap-1 ${x?.of ? "" : "opacity-0"}`}>
      {said && <b className={`type-num text-num-row ${mine ? "" : "text-foreground/60"}`}>{x?.n ?? 0}</b>}
      <i className={`block rounded-[1px] ${said ? "w-3" : "w-[7px]"} ${mine ? "bg-foreground" : ""}`} style={{ height: Math.max(2, ((x?.n ?? 0) / top) * TALL), ...(mine ? {} : { background: colour }) }} />
    </span>
  );
  const word = (x: PairTurn["yours"]) => (x?.of ? `${x.n} of ${x.of}` : "none");
  return (
    <section className="mt-9" data-pair-season={turns.length}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="type-section">{title}</h2>
        <span className="flex items-center gap-1.5 text-detail text-muted-foreground">
          <i className="size-2.5 rounded-[1px] bg-foreground" aria-hidden />
          You
          <i className="ml-1.5 size-2.5 rounded-[1px]" style={{ background: colour }} aria-hidden />
          {them.name}
        </span>
      </div>
      <div className="mt-4 overflow-hidden rounded-[4px] bg-card">
        <p className="px-3.5 pt-3 text-body-small font-semibold">{what}</p>
        <div ref={strip} className="flex items-end overflow-x-auto px-2 pt-3 [scrollbar-width:none]">
          {turns.map((t, i) => (
            <button key={t.key} type="button" data-pair-turn={t.key} disabled={!onOpen} aria-label={t.held ? `${t.label}: hidden` : `${t.label}: you ${word(t.yours)}, ${them.name} ${word(t.theirs)}`} onClick={() => onOpen?.(t.key)} className={`${onOpen ? "nd-press " : ""}flex min-w-[23px] flex-1 flex-col items-center gap-1.5 pb-2.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground`}>
              <span className={`flex items-end ${said ? "h-[88px] gap-1.5" : "h-[66px] gap-[2px]"}`}>{t.held ? <HeldCount className={said ? "h-16 w-8" : "h-14 w-4"} /> : <>{bar(t.yours, true)}{bar(t.theirs, false)}</>}</span>
              <span className="whitespace-nowrap text-badge text-muted-foreground">{i || turns.length > 6 ? t.short : t.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
