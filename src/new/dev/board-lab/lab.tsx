"use client";

// The board round's pictures, one a frame: ?f=<frame>. Shot by scripts/dev-test/board-lab.js. A game's settings here are the app's own drawings (src/new/manage/board), on games nobody's
// made and a couch that isn't: nothing is kept or sent. Tonight's picker (picker.tsx, covers.tsx) is only drawn here.
import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import * as C from "@/lib/game/start-gallery/index.js";
import { cellsOf, type Cell, type CellId, type Spec } from "@/lib/game/game-board";
import { extrasOf } from "@/lib/game/game-levers";
import { tapped, type BoardState, type Open } from "@/lib/game/game-taps";
import { Block } from "../../manage/board/block";
import { BoardWorld } from "../../manage/board/kit";
import { PartBody, PartSheet } from "../../manage/board/sheet";
import { BoardView, FrozenRow, Head, TopRow, useWorld, Waiting } from "../../manage/board/view";
import { teamField } from "../../sports/team-field";
import { Btn } from "../../ui/parts";
import { FAR, GAMES, NFL, nightDraft, PAGES, SHOW, TONIGHT, type LabGame } from "./games";
import { COUCH, Lab, TEAMS, You, type World } from "./kit";
import { factsOf, picturesOf, seatsOf } from "./made";
import { CardUp, Deck, Dial, Wall } from "./picker";

// ---------- a game's settings page ----------

/** Set for good once people have picked: how the draft ran, how many each, whether two can have the same one. */
const ON: Open = { "*": true, draft: false, room: false, "size.each": false, spread: false, keepers: false, pool: false, "cap.total": false };
type State = "on" | "before" | "over" | "theirs" | "frozen" | "asks" | "loading";
const find = (id: string): LabGame => [...GAMES, ...FAR].find((x) => x.id === id) ?? GAMES[0];

export function Settings({ world, id, open = null, live = false, state = "on", one = null }: { one?: number | "add" | null; world: World; id: string; open?: CellId | "people" | null; /** It can be tapped through. */ live?: boolean; state?: State }) {
  const g = find(id);
  const sport = !!g.sport;
  const [b, setB] = useState<BoardState>(() => {
    const spec = g.spec() as Spec;
    return { spec, run: { pace: "live", lock: { says: sport ? "Week 12" : "Episode 8", state: "auto", aired: false, late: !sport }, hidden: spec.count?.start ? false : null }, offered: [] };
  });
  const [at, setAt] = useState(open);
  const still = state === "over" || state === "theirs" || state === "frozen";
  const can: Open = still ? {} : state === "before" ? { "*": true } : ON;
  const page = g.page ?? (sport ? PAGES.sport : PAGES.show);
  const base = g.se ?? (sport ? NFL : SHOW);
  const se = useMemo(() => (state === "over" ? { ...base, next: base.total + 1 } : state === "before" ? { ...base, next: 1 } : base), [base, state]);
  const seats = useMemo(() => seatsOf(g.crowd ?? COUCH.length, state === "theirs" ? "mo" : "sam"), [g.crowd, state]);
  const facts = useMemo(() => factsOf(world, b.spec, sport ? (g.league ?? "football/nfl") : null, se, state === "over"), [world, b.spec, sport, g.league, se, state]);
  const pictures = useMemo(() => picturesOf(world, b.spec, sport, seats), [world, b.spec, sport, seats]);
  const pg = useMemo(() => C.pageFacts(page, {}), [page]);
  const extras = useMemo(() => (still ? [] : extrasOf(C, b.spec, pg)), [b.spec, pg, still]);
  const drawn = { b, se, facts, pictures, open: can };
  const part = at && { id: at, ...drawn, page, airs: "8 PM", sub: state === "on" ? `From ${sport ? "Week" : "Episode"} ${se.next}` : null, onTap: (_: unknown, to: (was: BoardState) => BoardState) => setB(to), onClose: () => setAt(null) };
  const art = sport ? (
    <span className="absolute inset-0" style={{ background: "linear-gradient(120deg,#16305c,#0b0e15 78%)" }} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- the lab's
    <img src={world.art} alt="" className="absolute inset-0 size-full object-cover object-[50%_24%] opacity-80" />
  );
  return (
    <Lab world={world} sport={sport}>
      <span className="absolute left-2.5 top-2.5 z-10 flex h-11 items-center gap-1 rounded-[4px] bg-background/70 pl-2 pr-3.5 text-row font-bold"><ChevronLeft className="size-5" aria-hidden />Back</span>
      <div className={at && !live ? "h-dvh overflow-hidden" : ""}>
        <Head art={art} kicker={sport ? "NFL" : "Survivor · Season 51"} name={g.name} seats={seats} onInvite={still ? undefined : () => {}} />
        <main className="px-4 pb-14 pt-1">
          {state === "loading" ? (
            <Waiting />
          ) : (
            <BoardView
              {...drawn}
              at={at}
              onOpen={(x) => x !== "points" && setAt(x)}
              seats={seats}
              onInvite={still ? undefined : () => {}}
              extras={extras}
              onAdd={still ? undefined : (ch) => setB((x) => tapped(C, x, { put: ch }, pg))}
              top={state === "asks" ? <Asks /> : state === "frozen" ? <FrozenRow onThaw={() => {}} /> : null}
            >
              {part && (typeof window === "undefined" ? <PartBody {...part} one={one} onOne={() => {}} /> : <PartSheet {...part} at={one} />)}
            </BoardView>
          )}
        </main>
      </div>
    </Lab>
  );
}
/** Somebody's asking to join: the one thing on the page that's waiting on you, over everything else. */
const Asks = () => (
  <TopRow data="request" mark={<You who="dev" size={40} />} title="Dev wants in" must>
    <Btn small tone="optional" className="flex-none">No</Btn>
    <Btn small tone="must" className="flex-none">Let in</Btn>
  </TopRow>
);

// ---------- tonight, behind the picker ----------

function Behind({ sport, world }: { sport: boolean; world: World }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-background">
      <div className="flex h-14 items-center justify-between px-4 pt-3">
        <b className="type-caption" style={{ fontSize: 19 }}>{sport ? "Vikings at Lions" : "Survivor 51 · Ep 8"}</b>
        <b className="type-caption" style={{ fontSize: 17 }}>{sport ? "1:00 PM" : "8:00 PM"}</b>
      </div>
      <div className="relative mx-4 mt-3 h-[190px] overflow-hidden rounded-[4px]" style={{ background: sport ? `linear-gradient(100deg, ${teamField(TEAMS.MIN.color, "lit")} 46%, ${teamField(TEAMS.DET.color, "lit")} 54%)` : undefined }}>
        {!sport && (
          // eslint-disable-next-line @next/next/no-img-element -- the lab's
          <img src={world.art} alt="" className="absolute inset-0 size-full object-cover object-[50%_24%]" />
        )}
        <span className="absolute inset-x-0 top-6 flex items-baseline justify-center gap-2"><b className="type-score" style={{ fontSize: 64 }}>14</b><b className="type-caption" style={{ fontSize: 22 }}>minutes</b></span>
      </div>
      <div className="mt-[-46px] flex justify-center gap-2.5">{(["sam", "mo", "rose", "kim"] as const).map((w) => <You key={w} who={w} size={62} ring={w === "sam"} />)}</div>
    </div>
  );
}
export const Tonight = ({ world, sport, children }: { world: World; sport: boolean; children: ReactNode }) => (
  <Lab world={world} sport={sport}>
    <div className="relative h-dvh overflow-hidden [[data-try]_&]:h-full">
      <Behind sport={sport} world={world} />
      {children}
    </div>
  </Lab>
);

/** The same block as a game's settings, for the one that's about to go in: only what one night has. */
export function Night({ sport = false, world }: { sport?: boolean; world: World }) {
  const spec = useMemo(() => nightDraft(sport), [sport]);
  const facts = factsOf(world, spec, sport ? "football/nfl" : null, TONIGHT, false);
  const seats = seatsOf(COUCH.length, "sam");
  const board = useWorld({ se: TONIGHT, facts, pictures: picturesOf(world, spec, sport, seats) });
  const each: Cell = { id: "team", w: 4, name: sport ? "Players each" : "People each", draw: { as: "keep", n: 3 } };
  const cells = cellsOf(spec, TONIGHT, facts).filter((c) => !["season", "out"].includes(c.id)).map((c) => (c.id === "team" ? each : c)).sort((a, z) => Number(a.w !== 4) - Number(z.w !== 4));
  return (
    <div className="mt-2">
      <BoardWorld value={board}><Block cells={cells} se={TONIGHT} fixed={() => false} /></BoardWorld>
    </div>
  );
}

// ---------- the frames ----------

type F = (p: { world: World }) => ReactNode;
export const FRAMES: Record<string, F> = {
  ...Object.fromEntries(GAMES.map((g) => [`set-${g.id}`, ({ world }: { world: World }) => <Settings world={world} id={g.id} live />])),
  ...Object.fromEntries(FAR.map((g) => [g.id, ({ world }: { world: World }) => <Settings world={world} id={g.id} live />])),
  "open-far-team": ({ world }) => <Settings world={world} id="far-team" open="team" />,
  "open-far-bank": ({ world }) => <Settings world={world} id="far-bank" open="asks" />,
  "open-far-lives": ({ world }) => <Settings world={world} id="far-lives" open="lives" />,
  "open-far-win": ({ world }) => <Settings world={world} id="far-team" open="win" />,
  "open-mlb": ({ world }) => <Settings world={world} id="far-mlb" open="team" />,
  "is-before": ({ world }) => <Settings world={world} id="outlast" live state="before" />,
  "is-over": ({ world }) => <Settings world={world} id="league" live state="over" />,
  "is-theirs": ({ world }) => <Settings world={world} id="lives" live state="theirs" />,
  "is-frozen": ({ world }) => <Settings world={world} id="bank" live state="frozen" />,
  "is-asked": ({ world }) => <Settings world={world} id="league" live state="asks" />,
  "is-loading": ({ world }) => <Settings world={world} id="league" live state="loading" />,
  "open-before": ({ world }) => <Settings world={world} id="outlast" open="team" state="before" />,
  "open-over": ({ world }) => <Settings world={world} id="league" open="team" state="over" />,
  "open-team": ({ world }) => <Settings world={world} id="league" open="team" />,
  "open-win": ({ world }) => <Settings world={world} id="league" open="win" />,
  "open-out": ({ world }) => <Settings world={world} id="league" open="out" />,
  "open-lives": ({ world }) => <Settings world={world} id="lives" open="lives" />,
  "open-bank": ({ world }) => <Settings world={world} id="bank" open="asks" />,
  "open-asks": ({ world }) => <Settings world={world} id="sheet" open="asks" />,
  "open-ask-one": ({ world }) => <Settings world={world} id="sheet" open="asks" one={2} />,
  "open-ask-add": ({ world }) => <Settings world={world} id="sheet" open="asks" one="add" />,
  "open-people": ({ world }) => <Settings world={world} id="league" open="people" />,
  "open-lock": ({ world }) => <Settings world={world} id="nfl" open="due" />,
  "open-captain": ({ world }) => <Settings world={world} id="league" open="captain" />,
  "open-season": ({ world }) => <Settings world={world} id="league" open="season" />,
  "open-due": ({ world }) => <Settings world={world} id="league" open="due" />,
  "open-cap": ({ world }) => <Settings world={world} id="cap" open="cap" />,
  "open-roles": ({ world }) => <Settings world={world} id="traitors" open="roles" />,
  "open-way": ({ world }) => <Settings world={world} id="outlast" open="way" />,
  "open-pick": ({ world }) => <Settings world={world} id="pool" open="pick" />,
  "pick-dial": ({ world }) => <Tonight world={world} sport><Dial /></Tonight>,
  "pick-wall": ({ world }) => <Tonight world={world} sport><Wall /></Tonight>,
  "pick-deck": ({ world }) => <Tonight world={world} sport><Deck /></Tonight>,
  "pick-card": ({ world }) => <Tonight world={world} sport><CardUp id="draft"><Night sport world={world} /></CardUp></Tonight>,
  "pick-squares": ({ world }) => <Tonight world={world} sport><CardUp id="squares" /></Tonight>,
  "pick-show-dial": ({ world }) => <Tonight world={world} sport={false}><Dial start="traitors" /></Tonight>,
  "pick-show-wall": ({ world }) => <Tonight world={world} sport={false}><Wall /></Tonight>,
  "pick-show-deck": ({ world }) => <Tonight world={world} sport={false}><Deck /></Tonight>,
};
export function BoardLab({ world, f }: { world: World; f: string }) {
  const Frame = FRAMES[f] ?? FRAMES["set-league"];
  return <div data-ready={f} className="min-h-dvh bg-background text-foreground"><Frame world={world} /></div>;
}
