"use client";

// Who's in a game, on its settings (docs/design-round/game-board-shape.md): everybody's face, you first, then by their seat and never in the order they stand; two rows at most, then how
// many more. Only what they look like: what whoever runs it does with somebody is ../person.tsx.
import { useState } from "react";
import { UserPlus } from "lucide-react";
import type { BoardSeat } from "@/lib/game/game-board";
import { LEVEL_WORDS } from "@/lib/game/computer-players";
import { FitName } from "../../ui/fit-line";
import { Mark } from "./block";
import { Num, Person } from "./kit";

/** Two rows of them on a phone, the last place kept for how many more and for the way in. */
const SHOWN = 10;
const ROLE: Record<NonNullable<BoardSeat["role"]>, string> = { runs: "Runs it", helps: "Helps" };

/** `joins`: how somebody new comes in, opening what changes it. `onPerson`: a face that does something, for whoever runs it; `acts`: which of them do. */
export function WhosHere({ seats, joins, onOpen, onPerson, acts = () => true, onInvite }: { seats: BoardSeat[]; joins: string | null; onOpen?: () => void; onPerson?: (s: BoardSeat) => void; acts?: (s: BoardSeat) => boolean; onInvite?: () => void }) {
  const [all, setAll] = useState(false);
  const long = !all && seats.length > SHOWN + 1;
  const shown = long ? seats.slice(0, SHOWN) : seats;
  const tile = "flex min-w-0 flex-col items-center gap-1.5";
  return (
    <section data-who-plays className="mt-6">
      <h2 className="type-section mb-2 flex items-baseline gap-2">
        Who’s in <Num size={22} className="text-muted-foreground">{seats.length}</Num>
        {joins && (
          <JoinWords onOpen={onOpen}>{joins}</JoinWords>
        )}
      </h2>
      <div className="grid grid-cols-6 gap-x-1 gap-y-3 rounded-[4px] bg-card p-3 max-[359px]:grid-cols-5">
        {shown.map((s) => {
          const note = s.due ? "Not in yet" : s.asked ? "Asked" : s.role ? ROLE[s.role] : s.level ? LEVEL_WORDS[s.level] : null;
          const inside = (
            <>
              <Person who={s} size={44} ring={!!s.you} out={!!s.out} />
              <span className="block w-full min-w-0 text-center font-semibold">
                <FitName px={13}>{s.you ? "You" : s.name}</FitName>
                {note && <small className="mt-0.5 block text-badge font-semibold text-muted-foreground">{note}</small>}
              </span>
            </>
          );
          return onPerson && acts(s) ? (
            <button key={s.id} type="button" data-person={s.name} data-person-role={s.role ?? "plays"} data-person-due={s.due ? "" : undefined} aria-haspopup="dialog" onClick={() => onPerson(s)} className={`nd-press rounded-[3px] ${tile}`}>{inside}</button>
          ) : (
            <span key={s.id} data-person={s.name} data-person-role={s.role ?? "plays"} className={tile}>{inside}</span>
          );
        })}
        {long && (
          <button type="button" data-people-more onClick={() => setAll(true)} className={`nd-press ${tile}`}>
            <b className="type-num grid size-11 place-items-center rounded-[3px] bg-foreground/[.1]" style={{ fontSize: 19 }}>+{seats.length - shown.length}</b>
            <span className="max-w-full truncate text-detail font-semibold text-muted-foreground">All</span>
          </button>
        )}
        {onInvite && (
          <button type="button" data-invite onClick={onInvite} className={`nd-press ${tile}`}>
            <span className="grid size-11 place-items-center rounded-[3px] bg-foreground/[.1]"><UserPlus className="size-5" aria-hidden /></span>
            <span className="max-w-full truncate text-detail font-semibold text-muted-foreground">Invite</span>
          </button>
        )}
      </div>
    </section>
  );
}
/** How somebody new comes in, beside how many there are: with its arrow where it can change. */
const JOIN = "-my-2 ml-auto flex min-h-11 items-center text-row font-bold not-italic normal-case tracking-normal [font-stretch:100%]";
const JoinWords = ({ onOpen, children }: { onOpen?: () => void; children: string }) =>
  onOpen ? (
    <button type="button" data-cell="people" aria-haspopup="dialog" onClick={onOpen} className={`nd-press ${JOIN}`}>{children}<Mark /></button>
  ) : (
    <span data-join-words className={`${JOIN} text-muted-foreground`}>{children}</span>
  );
