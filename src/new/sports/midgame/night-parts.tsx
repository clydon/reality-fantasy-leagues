"use client";

// What a game asked about at every ad break needs beside the table itself (docs/design-round/football-questions-spec.md), in a room and alone (play/game.tsx) and on a game with your couch (midgame.tsx):
// what you've something on, in two lines; and being asked less. Every sport's: how many a game and where they come is said by the sport (lib/sports/ask-pace.ts), and football's line on the grass is
// field-line.tsx.
import type { ReactNode } from "react";
import { paceWords, type Often } from "@/lib/sports/ask-pace";

/** One you've something on: the question, how near it is or when it'll be known, and what you said. Its height's the same whatever it says. */
export function RideRow({ id, mark, title, climb, when, said, pays, more = 0, flat = false, onOpen }: { id: string; mark: ReactNode; title: string; climb?: ReactNode; when: string; said: string; pays: string; /** And so many under it that aren't shown. */ more?: number; /** In a panel of its own. */ flat?: boolean; onOpen: () => void }) {
  return (
    <button type="button" data-riding={id} onClick={onOpen} className={`nd-press flex h-[54px] w-full flex-none items-center gap-3 border-border text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground ${flat ? "border-t px-3" : "border-b px-4"}`}>
      {mark}
      <span className="min-w-0 flex-1">
        <b className="type-small block truncate font-semibold leading-tight text-foreground">{title}</b>
        {climb ? <span className="mt-1 block">{climb}</span> : <span className="type-small mt-0.5 block truncate leading-tight text-muted-foreground">{when}</span>}
      </span>
      <span className="flex-none text-right">
        <b className="type-small block font-bold leading-tight text-foreground">{said}</b>
        <small className="type-small mt-0.5 block whitespace-nowrap leading-tight tabular-nums text-muted-foreground">{pays}</small>
      </span>
      {more > 0 && (
        <span data-riding-more={more} className="type-small flex-none text-muted-foreground">
          {more} more
        </span>
      )}
    </button>
  );
}

/** After you've let one go by, once a game: in the question's own place, and gone by itself. */
export function Fewer({ done, league, where, onLess, onUndo }: { done: boolean; league: string; /** Where it's changed back, later: "Ask". */ where?: string; onLess: () => void; onUndo: () => void }) {
  return (
    <div role="status" data-fewer={done ? "done" : "offer"} className="relative flex min-h-[64px] items-center gap-3 bg-plate px-4 py-2 text-plate-foreground">
      <span className="min-w-0 flex-1 leading-snug">
        <b className="block text-row font-bold">{done ? "Only the big ones now" : "Skipped"}</b>
        <span className="block text-body-small text-plate-muted">{done ? `About ${paceWords(league).big} a game${where ? `. Change it in ${where}` : ""}` : "Missing one costs nothing"}</span>
      </span>
      <button type="button" onClick={done ? onUndo : onLess} className="nd-press h-11 flex-none rounded-[3px] px-4 text-row font-bold outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground">
        {done ? "Undo" : "Ask me fewer"}
      </button>
    </div>
  );
}
/** How often you're asked, at the foot of what you've been asked. */
export function OftenPick({ at, league, own = false, onPick }: { at: Often; league: string; /** Anybody can ask one here, and whoever did has it come up whatever they've said. */ own?: boolean; onPick: (x: Often) => void }) {
  const of = paceWords(league);
  const ways: [Often, string, string][] = [["all", of.every, `About ${of.all}`], ["big", "The big ones", `About ${of.big}`], ["none", "None", own ? "Only yours" : ""]];
  return (
    <section className="mt-6">
      <h3 className="type-section">Questions for you</h3>
      <div role="radiogroup" aria-label="Questions for you" className="mt-2 grid grid-cols-[1.25fr_1.1fr_.8fr] gap-1.5">
        {ways.map(([id, name, n]) => (
          <button key={id} type="button" role="radio" aria-checked={at === id} data-often={id} onClick={() => onPick(id)} className={`nd-press min-h-[58px] rounded-[3px] px-1.5 text-center leading-tight focus-visible:outline-2 focus-visible:outline-foreground ${at === id ? "chosen" : "bg-foreground/[.06] text-muted-foreground"}`}>
            <b className="block whitespace-nowrap text-body-small font-bold">{name}</b>
            {n && <span className="mt-0.5 block text-detail">{n}</span>}
          </button>
        ))}
      </div>
    </section>
  );
}
