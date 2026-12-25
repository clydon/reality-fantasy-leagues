"use client";

// The top of a game's settings page, and its shape while it's fetched: all of it that every game's page carries (../settings-page.tsx). The block and what draws it come with what's on the
// page (../settings.tsx), so nothing here leans on them (tests/later.test.js).
import type { ReactNode } from "react";
import { Pencil, Plus } from "lucide-react";
import type { BoardSeat } from "@/lib/game/game-board";
import { Person } from "./kit";

/** The page's head, as Scoring's: the show's picture, the page's name, whose settings they are, with a pencil for whoever can call it something else, and who's in it. A game that's being made
 *  has a head of its own: this one's only its settings'. */
export function Head({ art, kicker, name, seats, onInvite, onRename }: { art: ReactNode; kicker: string; name: string; seats: BoardSeat[]; onInvite?: () => void; onRename?: () => void }) {
  const shown = seats.length > 5 ? seats.slice(0, 3) : seats;
  return (
    <header className="relative isolate flex min-h-[162px] flex-col justify-end overflow-hidden pt-[66px]">
      <span className="absolute inset-0 -z-10">{art}</span>
      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/35 to-transparent" />
      <div className="px-4 pb-2.5">
        <span className="type-kicker mb-1 block">{kicker}</span>
        <h1 tabIndex={-1} className="type-title leading-[.86] outline-none" style={{ fontSize: 42 }}>Settings</h1>
        <div className="mt-2 flex min-h-[26px] items-end justify-between gap-3">
          <span className="flex min-w-0 items-end gap-1">
            <p data-board-name className="line-clamp-2 min-w-0 text-balance text-row font-semibold leading-tight">{name}</p>
            {onRename && (
              <button type="button" data-rename-open aria-label="Change its name" onClick={onRename} className="nd-press relative grid size-[22px] flex-none place-items-center text-muted-foreground after:absolute after:-inset-[11px]">
                <Pencil className="size-4" strokeWidth={2.5} aria-hidden />
              </button>
            )}
          </span>
          <span className="flex flex-none items-center gap-1">
            {shown.map((s) => <Person key={s.id} who={s} size={26} />)}
            {seats.length > shown.length && <b className="type-num grid h-[26px] min-w-[26px] place-items-center rounded-[3px] bg-foreground/20 px-1.5" style={{ fontSize: 15 }}>+{seats.length - shown.length}</b>}
            {onInvite && (
              <button type="button" data-head-invite aria-label="Invite" onClick={onInvite} className="nd-press relative grid size-[26px] place-items-center rounded-[3px] bg-foreground/20 after:absolute after:-inset-[9px]">
                <Plus className="size-4" strokeWidth={3} aria-hidden />
              </button>
            )}
          </span>
        </div>
      </div>
    </header>
  );
}

/** What the block is while it's fetched: its own shape. */
export const Waiting = () => (
  <div aria-busy data-board-waiting className="grid animate-pulse grid-cols-12 gap-px overflow-hidden rounded-[4px] bg-border motion-reduce:animate-none">
    {([[12, 164], [6, 136], [6, 136], [12, 118], [12, 92], [4, 104], [4, 104], [4, 104]] as const).map(([w, h], i) => (
      <span key={i} className="flex flex-col justify-between gap-3 bg-card p-3.5" style={{ gridColumn: `span ${w}`, height: h }}>
        <i className="block min-h-0 flex-1 rounded-[3px] bg-secondary" style={{ width: w === 12 ? "100%" : "70%" }} />
        <i className="block h-3 flex-none rounded-[2px] bg-secondary" style={{ width: w === 12 ? "44%" : "60%" }} />
      </span>
    ))}
  </div>
);
