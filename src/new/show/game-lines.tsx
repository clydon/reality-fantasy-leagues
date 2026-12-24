"use client";

import { useState, type ReactNode } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { epName } from "@/lib/game/show-words";
import type { DraftGame, GameView } from "../data";
import type { ShowData } from "../screens/show-space";
import { PlaceChip } from "../ui/place-chip";
import { gameLine } from "./board";

// Your games as a line each, from four of them (docs/design-round/games-due-spec.md; the user, 2026-12-23, on Joanna: "idk what to do, what's
// due, and where to go"). One panel, a row a game: its name, how it stands, and two columns to read down, what the last episode gave and your
// place. One with something due has the needs-you dot and leads its line with the move. A tap opens that game's card under its row, one at a
// time (board.tsx GameCard `under`), so every number the cards had is one tap away and ten games are a screen and a half, not eight.

export interface LineGame {
  g: GameView;
  name: string;
  draft: DraftGame | null;
  /** The move that's due in it, as the strip says it ("Set your lineup"), or null. */
  due: string | null;
}

const GRID = "grid grid-cols-[minmax(0,1fr)_minmax(44px,max-content)_minmax(62px,max-content)_18px] items-center gap-x-2";

function Row({ show, x, open, ep, onToggle, children }: { show: ShowData; x: LineGame; open: boolean; ep: number | null; onToggle: () => void; children: ReactNode }) {
  const l = gameLine(show, x.g, !!x.draft);
  const id = `line-${x.g.leagueId}`;
  // (Open, its move is the first thing under it, with its button.)
  // Its own last episode, where it isn't the column's (a game that ended before it).
  const night = l.night && x.g.through === ep ? l.night : null;
  const label = [x.name, x.due, l.chip === "Won" ? "you won" : l.chip, l.fact, night && ep != null ? `${epName(show.words, ep, "short")}: ${night.say}` : null].filter(Boolean).join(". ");
  return (
    <div id={`game-${x.g.leagueId}`} data-game-line={x.g.leagueId} data-due={x.due ? "yes" : undefined} className="scroll-mt-28 border-t border-border first:border-t-0">
      <button type="button" aria-expanded={open} aria-controls={id} aria-label={label} onClick={onToggle} className="nd-press block min-h-[60px] w-full px-3.5 py-2.5 text-left">
        <span className={GRID}>
          <b className="type-row flex min-w-0 items-baseline gap-2 font-bold">
            {x.due && <i data-line-due className="size-2 flex-none -translate-y-px rounded-full bg-chyron-line" aria-hidden />}
            <span className="min-w-0 [overflow-wrap:anywhere]">{x.name}</span>
          </b>
          <span data-line-night className="flex justify-end">
            {night &&
              (night.mark ? (
                night.mark === "right" ? <Check className="size-[18px] text-good" strokeWidth={3} aria-hidden /> : <X className="size-[18px] text-muted-foreground" strokeWidth={3} aria-hidden />
              ) : (
                <span className={`type-num text-num-row leading-none ${/^(0|–)$/.test(night.text) ? "text-muted-foreground" : "text-foreground"}`}>{night.text}</span>
              ))}
          </span>
          <span className="flex justify-end">{l.chip && <PlaceChip form={l.chip.replace(/^Finished (tied )?/, "")} tone={l.won ? "good" : x.g.archived || l.over ? "muted" : "ink"} />}</span>
          <ChevronDown className={`size-[18px] text-muted-foreground transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
        </span>
        {x.due && !open && <span data-line-verb className="type-row mt-0.5 block text-pretty">{x.due}</span>}
        <small className="type-small mt-0.5 block text-pretty text-muted-foreground">{l.fact}</small>
      </button>
      {open && (
        <div id={id} className="px-3.5 motion-safe:animate-[nd-fade-in_.2s_ease-out_both]">
          {children}
        </div>
      )}
    </div>
  );
}

/** The panel. `ep`: the last episode you've seen, the first column's; `asked`: the game a link named, open; `card`: a game's own card. */
export function GameLines({ show, games, ep, asked, card }: { show: ShowData; games: LineGame[]; ep: number | null; asked: string | null; card: (g: GameView) => ReactNode }) {
  const [open, setOpen] = useState<string | null>(games.some((x) => x.g.leagueId === asked) ? asked : null);
  return (
    <div data-game-lines={games.length} className="rounded-[4px] bg-card outline-1 -outline-offset-1 outline-border">
      <div aria-hidden className={`${GRID} type-label border-b border-border px-3.5 pb-1.5 pt-2.5 text-muted-foreground`}>
        <span />
        <span className="whitespace-nowrap text-right">{ep ? epName(show.words, ep, "short") : ""}</span>
        <span className="text-right">Place</span>
        <span />
      </div>
      {games.map((x) => (
        <Row key={x.g.leagueId} show={show} x={x} ep={ep} open={open === x.g.leagueId} onToggle={() => setOpen(open === x.g.leagueId ? null : x.g.leagueId)}>
          {card(x.g)}
        </Row>
      ))}
    </div>
  );
}
