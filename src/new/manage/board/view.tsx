"use client";

// A game's settings, whole, as they look (docs/design-round/game-board-shape.md): what's waiting on you, the block, who's in it, what else it could have. It's handed a game and asks
// nobody for one, so one that's running, one nobody's made yet and the lab's are all drawn here. What a tap does is whoever draws it's to say (../settings-page.tsx on a real one).
import { useMemo, type ReactNode } from "react";
import { Pencil, Plus, Snowflake } from "lucide-react";
import { cellsOf, type BoardFacts, type BoardPictures, type BoardSeason, type BoardSeat, type CellId } from "@/lib/game/game-board";
import { canChange, optionOf } from "@/lib/game/game-levers";
import type { BoardState, Open } from "@/lib/game/game-taps";
import { Switch } from "../../settings/controls";
import { Block } from "./block";
import { Extras } from "./extras";
import { BoardWorld, Num, Person, type Board } from "./kit";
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
  return useMemo(() => ({ p: pictures, sport: !!facts.sport, words: { part: se.part, parts: se.parts, group: facts.group, start: facts.starts?.replace(/^the /i, "") } }), [pictures, facts.sport, facts.group, facts.starts, se.part, se.parts]);
}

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
/** Nothing in it changes till the season's over. Whoever froze it has the switch. */
export const FrozenRow = ({ onThaw }: { onThaw?: () => void }) => {
  const inside = (
    <>
      <Snowflake className="size-5 flex-none" aria-hidden />
      <b className="min-w-0 flex-1 text-left text-row font-bold">Frozen for the season</b>
      {onThaw && <Switch on />}
    </>
  );
  const look = "mb-2 flex h-14 w-full items-center gap-3 rounded-[4px] bg-card px-3.5";
  return onThaw ? <button type="button" role="switch" aria-checked data-freeze="on" onClick={onThaw} className={`nd-press ${look}`}>{inside}</button> : <div data-freeze="on" className={look}>{inside}</div>;
};

/** How somebody new comes in, as it's set: "Ask first". */
export const joinsOf = (b: BoardState): string => {
  const own = b.spec.extras?.join ?? (b.spec.get?.by === "draft" && b.spec.get.own === "exclusive" ? "ask" : "open");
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
