"use client";

// A game's settings, whole, as they look (docs/design-round/game-board-shape.md): what's waiting on you, the block, who's in it, what else it could have. It's handed a game and asks
// nobody for one, so one that's running, one nobody's made yet and the lab's are all drawn here. What a tap does is whoever draws it's to say (../settings-page.tsx on a real one).
import { useMemo, type ReactNode } from "react";
import { ChevronRight, Lock, Snowflake } from "lucide-react";
import { cellsOf, slotSays, type BoardFacts, type BoardPictures, type BoardSeason, type BoardSeat, type CellId } from "@/lib/game/game-board";
import { canChange, optionOf } from "@/lib/game/game-levers";
import type { BoardState, Open } from "@/lib/game/game-taps";
import { Block } from "./block";
import { Extras } from "./extras";
import { BoardWorld, Num, type Board } from "./kit";
import { WhosHere } from "./people";

/** A game as it's drawn: what it is, the season it's on, who's in the pictures, and what can change. */
export interface Drawn {
  b: BoardState;
  se: BoardSeason;
  facts: BoardFacts;
  pictures: BoardPictures;
  open: Open;
}
/** What every drawing here reads: who's in it, and the show's own words. */
export function useWorld({ se, facts, pictures }: Pick<Drawn, "se" | "facts" | "pictures">): Board {
  const slot = slotSays(facts);
  return useMemo(
    () => ({ p: pictures, sport: !!facts.sport, words: { part: se.part, parts: se.parts, end: se.end, phases: facts.phases, group: facts.group, slot, start: facts.starts?.replace(/^the /i, "") } }),
    [pictures, facts.sport, facts.group, facts.phases, slot, facts.starts, se.part, se.parts, se.end]
  );
}

/** Something waiting on whoever runs it, over everything else: whose or what it is, and what to do about it on the row itself. `must`: the first, the page's one yellow. */
export const TopRow = ({ mark, title, line, must = false, data, children }: { mark: ReactNode; title: string; line?: string | null; must?: boolean; data: string; children: ReactNode }) => (
  <div data-job={data} className={`mb-2 flex min-h-[60px] items-center gap-3 rounded-[4px] bg-card p-2.5 ${must ? "shadow-[inset_0_2px_0_var(--chyron)]" : ""}`}>
    <span className="grid size-10 flex-none place-items-center overflow-hidden rounded-[3px] bg-secondary">{mark}</span>
    <span className="min-w-0 flex-1">
      <b className="block text-balance text-row font-bold leading-tight">{title}</b>
      {line && <small className="mt-0.5 block text-detail font-semibold text-muted-foreground">{line}</small>}
    </span>
    {children}
  </div>
);
/** Nothing in it changes till it's unfrozen. That's for every game of the season at once, so its switch is with the season's own rules: whoever has it goes there from here. */
export const FrozenRow = ({ onOpen }: { onOpen?: () => void }) => {
  const inside = (
    <>
      <Snowflake className="size-5 flex-none" aria-hidden />
      <b className="min-w-0 flex-1 text-left text-row font-bold">Frozen for the season</b>
      {onOpen && <ChevronRight className="-mr-1 size-[18px] flex-none text-muted-foreground" aria-hidden />}
    </>
  );
  const look = "mb-2 flex h-14 w-full items-center gap-3 rounded-[4px] bg-card px-3.5";
  return onOpen ? <button type="button" data-frozen onClick={onOpen} className={`nd-press ${look}`}>{inside}</button> : <div data-frozen className={look}>{inside}</div>;
};

/** A show's last episode has aired and whoever runs the game is still on their way through it: nothing about how it plays can change, and no part of it says why. */
export const SetRow = () => (
  <div data-all-aired className="mb-2 flex min-h-14 w-full items-center gap-3 rounded-[4px] bg-card px-3.5 py-2">
    <Lock className="size-5 flex-none text-muted-foreground" aria-hidden />
    <span className="min-w-0 flex-1">
      <b className="block text-row font-bold leading-tight">These are set now</b>
      <small className="mt-0.5 block text-detail font-semibold text-muted-foreground">Every episode has aired</small>
    </span>
  </div>
);

/** How somebody new comes in, as it's set: "Ask first". */
export const joinsOf = (b: BoardState): string => {
  const own = b.spec.extras?.join ?? "open";
  return optionOf("join", "join", own, String(own), { part: "", parts: "" });
};

const NONE: readonly CellId[] = [];
/** The game itself: whatever head it's under and whatever's pinned to its foot are its page's. */
export function BoardView({ b, se, facts, pictures, open, at, onOpen, seats, joins = joinsOf(b), onPerson, acts, onInvite, extras = [], onAdd, top, advanced, without = NONE, children }: Drawn & { /** The part that's open. */ at?: CellId | "people" | null; /** Parts whoever draws the page has said somewhere else on it (how long, at the top of Start a game). */ without?: readonly CellId[]; onOpen: (id: CellId | "people") => void; seats: BoardSeat[]; joins?: string | null; onPerson?: (s: BoardSeat) => void; acts?: (s: BoardSeat) => boolean; onInvite?: () => void; extras?: string[]; onAdd?: (id: string) => unknown; /** Over the block: what's waiting on somebody, how it's played. */ top?: ReactNode; /** Every other thing it can have (advanced.tsx), which comes with the catalogue. */ advanced?: ReactNode; /** After it all, quiet. */ children?: ReactNode }) {
  const world = useWorld({ se, facts, pictures });
  const cells = useMemo(() => cellsOf(b.spec, se, facts).filter((c) => !without.includes(c.id)), [b.spec, se, facts, without]);
  return (
    <BoardWorld value={world}>
      {top}
      <Block cells={cells} se={se} open={at} fixed={(id) => !canChange(id, open, b.spec)} onOpen={onOpen} />
      <WhosHere seats={seats} joins={joins} onOpen={canChange("people", open, b.spec) ? () => onOpen("people") : undefined} onPerson={onPerson} acts={acts} onInvite={onInvite} />
      {onAdd && <Extras ids={extras} onAdd={onAdd} />}
      {advanced}
      {children}
    </BoardWorld>
  );
}
export { Num };
