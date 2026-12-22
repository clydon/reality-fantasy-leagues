"use client";

import { useEffect, useRef, useState } from "react";
import type { DraftFace, DraftGame, DraftSeat } from "../data";
import { Avatar } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { Sheet } from "../ui/sheet";
import { first } from "./moves";
import { Face } from "./parts";

// A draft room with more than five people in it (lane 7 part 20; docs/design-round/l7-p18-twelve-shape.md T12 to T14): up to five, each room
// keeps its row of faces and its board of columns (draft.tsx). Past five a waiting room says how many are in and, once you are, who isn't;
// helping someone is one button and a list; and a board, a finished draft and everyone's teams are a row a person, so names are whole.

/** More people than a row of faces with names holds at 390. */
export const crowded = (game: DraftGame) => game.seats.length > 5;

const called = (s: DraftSeat) => (s.you ? "You" : first(s.name));

/**
 * Who's in: "7 of 12 are in". `names`: whoever isn't, a face and a name each, wrapping, said once your own is in (till then the wait isn't
 * yours); before the start, everyone, you first. It gets shorter as they come in.
 */
export function WaitingOn({ game, verb }: { game: DraftGame; /** "picking", "bidding". */ verb: string }) {
  const live = game.phase === "live";
  const youIn = !!game.you && game.locked.includes(game.you);
  const list = live ? (youIn ? game.seats.filter((s) => !s.you && !game.locked.includes(s.playerId)) : []) : [...game.seats].sort((a, b) => Number(!!b.you) - Number(!!a.you));
  const n = game.locked.length;
  return (
    <section data-waiting-on={live ? list.length : "before"} className="mx-4 mt-4">
      {/* (Once you're in, the count is at the foot, beside Change.) */}
      <p className="type-row">{!live ? `${game.seats.length} people playing` : youIn ? `Still ${verb}` : n ? `${n} of ${game.seats.length} are in` : "Nobody is in yet"}</p>
      {list.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
          {list.map((s) => (
            <li key={s.playerId} data-not-in={live ? called(s) : undefined} className="flex h-7 items-center gap-1.5">
              <Avatar id={s.userId ?? s.playerId} name={s.name} size={24} />
              <span className={`text-body-small ${s.you ? "font-extrabold" : "font-semibold"}`}>{called(s)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Whoever runs it doing it for someone away: past three people one button, then who (T13). `title`: the button and its sheet ("Pick for
 *  someone"). */
export function HelpSomeone({ seats, title, line, onPick }: { seats: DraftSeat[]; title: string; line: string; onPick: (playerId: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="px-4 pb-6 pt-2">
        <button type="button" data-help-someone={seats.length} onClick={() => setOpen(true)} className="nd-press h-11 rounded-[3px] bg-card px-4 text-row font-semibold outline-1 -outline-offset-1 outline-input">
          {title}
        </button>
      </div>
      <Sheet open={open} onOpenChange={setOpen} title={title} subtitle={line}>
        <ul data-help-list>
          {seats.map((s) => (
            <li key={s.playerId} className="border-t border-border first:border-t-0">
              <button
                type="button"
                data-pick-for={s.playerId}
                onClick={() => {
                  setOpen(false);
                  onPick(s.playerId);
                }}
                className="nd-press flex min-h-[52px] w-full items-center gap-3 text-left"
              >
                <Avatar id={s.userId ?? s.playerId} name={s.name} size={32} />
                <span className="type-row">{s.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

export interface TeamCell {
  /** The castaway in it; null where nobody's been picked. */
  face: DraftFace | null;
  /** The pick's number, where it's still to come. */
  n?: number;
  /** On the clock, and whether it's you. */
  now?: boolean;
  yours?: boolean;
  /** Said on the photo's corner, or at the row's end with one or two each: what they cost ("$36", "tie · $36"). */
  tag?: string | null;
}

/** Each round's width, and the names' column: past what fits, the rounds scroll under names that stay, the last one shown cut in half. */
const CELL = 56;

/**
 * Teams as rows (T14): a face and a whole name at the left, then that person's castaways in the order they came. One or two each: the
 * castaway's name stands beside the photo; more: under it. `rounds`: numbers the columns (a board while it's drafted).
 */
export function TeamRows({ rows, name, onFace, rounds = false, at = null, delay = null }: { rows: { seat: DraftSeat; cells: TeamCell[] }[]; name: (n: string) => string; onFace?: (c: DraftFace) => void; rounds?: boolean; /** The round on the clock: scrolled to. */ at?: number | null; /** Each row lands this many seconds after the page, one after the other. */ delay?: number | null }) {
  const most = Math.max(1, ...rows.map((r) => r.cells.length));
  const wide = most <= 2;
  const box = useRef<HTMLDivElement>(null);
  // Opens on the round being picked, the one before it whole.
  useEffect(() => {
    if (at != null && at > 2) box.current?.scrollTo({ left: (at - 1) * CELL });
  }, [at]);
  const cell = (c: TeamCell, k: number) => {
    const f = c.face;
    // Yellow is your move (DESIGN.md): someone else's turn is the quiet outline.
    const ring = c.now ? `outline-2 -outline-offset-2 ${c.yours ? "outline-chyron-line" : "outline-edge"}` : "";
    const photo = f && (
      <span className="relative flex-none">
        <Face src={f.photo} name={f.name} className={`${wide ? "size-9" : "size-11"} rounded-[3px] text-xs`} />
        {c.tag && !wide && <span className="type-num absolute -right-1 -top-1 rounded-[2px] bg-background px-1 text-badge leading-[15px] text-foreground">{c.tag.replace("tie · ", "")}</span>}
      </span>
    );
    return (
      <span key={k} data-pick-cell={c.n} data-now={c.now || undefined} className={`flex min-w-0 items-center rounded-[3px] ${wide ? "" : "justify-center"} ${ring} ${wide ? "min-h-12" : "min-h-[68px]"}`}>
        {f ? (
          <button type="button" data-door-cast={f.name} disabled={!onFace} onClick={() => onFace?.(f)} aria-label={`${f.name}${c.tag ? `, ${c.tag}` : ""}`} className={`nd-press flex h-full min-w-0 ${wide ? "w-full items-center gap-2 pl-1 text-left" : "flex-col items-center justify-center"}`}>
            {photo}
            {wide ? (
              <>
                <span className="min-w-0 flex-1 text-body-small font-semibold leading-tight">
                  <FitName px={14}>{name(f.name)}</FitName>
                </span>
                {c.tag && <b className="type-num flex-none text-num-row">{c.tag}</b>}
              </>
            ) : (
              <small className="mt-0.5 block w-full text-badge leading-tight">
                <FitName px={11}>{name(f.name)}</FitName>
              </small>
            )}
          </button>
        ) : (
          <span className={`type-num text-num-row ${wide ? "pl-3" : ""} ${c.now ? (c.yours ? "text-chyron-line" : "text-foreground") : "text-muted-foreground"}`}>{c.n == null ? "" : wide ? `Pick ${c.n}` : c.n}</span>
        )}
      </span>
    );
  };
  // (In the row's own text size, so a phone's larger text widens the names' column instead of running a name into a photo.)
  const cols = { gridTemplateColumns: wide ? `calc(36px + 6.4em) repeat(${most}, minmax(0, 1fr))` : `calc(52px + 4.8em) repeat(${most}, max(${CELL}px, 3.7em))` };
  return (
    <div ref={box} data-team-rows={rows.length} className={`text-row ${wide ? "px-4" : "overflow-x-auto [scrollbar-width:none]"}`}>
      <div className={wide ? "" : "w-max min-w-full pr-4"}>
        {rounds && most > 2 && (
          <div className="grid" style={cols} aria-hidden>
            <span className="sticky left-0 z-[2] bg-[var(--row-ground,var(--background))]" />
            {Array.from({ length: most }, (_, k) => (
              <span key={k} className="type-num pb-1 text-center text-detail text-muted-foreground">
                R{k + 1}
              </span>
            ))}
          </div>
        )}
        {rows.map(({ seat: s, cells }, i) => (
          <div key={s.playerId} data-team={s.playerId} data-team-you={s.you || undefined} className={`grid items-center border-t border-border ${delay != null ? "nd-team-in" : ""}`} style={{ ...cols, ...(delay != null ? { ["--d" as string]: `${delay + i * 0.1}s` } : {}) }}>
            {/* The name stays put as the rounds go by under it. */}
            <span className={`sticky left-0 z-[2] flex h-full min-w-0 items-center gap-2 bg-[var(--row-ground,var(--background))] ${wide ? "" : "pl-4"}`}>
              <span className={`flex-none rounded-[3px] ${s.you ? "shadow-[0_0_0_2px_var(--foreground)]" : ""}`}>
                <Avatar id={s.userId ?? s.playerId} name={s.name} size={28} />
              </span>
              <b className={`min-w-0 leading-tight [overflow-wrap:anywhere] ${s.you ? "font-extrabold" : "font-semibold"} ${called(s).length > 9 ? "text-detail tracking-[-0.02em]" : "text-row"}`}>{called(s)}</b>
            </span>
            {cells.map(cell)}
          </div>
        ))}
      </div>
    </div>
  );
}
