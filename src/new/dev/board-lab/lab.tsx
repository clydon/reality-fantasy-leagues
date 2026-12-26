"use client";

// The board round's pictures, one a frame: ?f=<frame>. Shot by scripts/dev-test/board-lab.js. A game's settings here are the app's own drawings (src/new/manage/board), on games nobody's
// made and a couch that isn't: nothing is kept or sent. Tonight's picker (picker.tsx, covers.tsx) is only drawn here.
import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import * as C from "@/lib/game/start-gallery/index.js";
import { withSet } from "@/lib/game/board-points";
import { cellsOf, type BoardPoints, type BoardSeason as Season, type Cell, type CellId, type Spec } from "@/lib/game/game-board";
import { extrasOf, FROM_NEXT, usualOf } from "@/lib/game/game-levers";
import { countsAgain } from "@/lib/game/scoring-words";
import { POINTS_NAMES } from "@/lib/game/scoring-worth";
import { tapped, type BoardState, type Open } from "@/lib/game/game-taps";
import { Advanced } from "../../manage/board/advanced";
import { Block } from "../../manage/board/block";
import { BoardWorld } from "../../manage/board/kit";
import { PartBody, PartSheet } from "../../manage/board/sheet";
import { Head, Waiting } from "../../manage/board/head";
import { BoardView, FrozenRow, TopRow, useWorld } from "../../manage/board/view";
import { teamField } from "../../sports/team-field";
import { Btn } from "../../ui/parts";
import { Cover } from "./covers";
import { FAR, GAMES, NFL, nightDraft, PAGES, SHOW, TONIGHT, type LabGame } from "./games";
import { COUCH, Lab, TEAMS, You, type World } from "./kit";
import { factsOf, picturesOf, seatsOf } from "./made";
import { CardUp, Deck, Dial, Wall } from "./picker";
import { MADE, MakeOne } from "./make";
import { kindsFor, StartOne, StartWall } from "./start";

// ---------- a game's settings page ----------

/** Set for good once people have picked: how the draft ran, how many each, whether two can have the same one. */
const ON: Open = { "*": true, draft: false, room: false, "size.each": false, spread: false, keepers: false, pool: false, "cap.total": false, "span.from": false };
type State = "on" | "before" | "start" | "over" | "theirs" | "frozen" | "asks" | "loading";
const find = (id: string): LabGame => [...GAMES, ...FAR].find((x) => x.id === id) ?? GAMES[0];
/** The scorings a show's game could be on: the app's own two and one this couch saved. */
const COUCH_RULES = { id: "couch", name: "Couch rules", base: "show" as const, points: { Immunity: 5, Idol: 4, "Voted out": -4 } };

export interface SettingsProps {
  world: World;
  id: string;
  open?: CellId | "people" | null;
  one?: number | "add" | null;
  /** It can be tapped through. */
  live?: boolean;
  state?: State;
  /** Start a game's: a kind that isn't one of the lab's games; what stands where the page's head does, over the block, and pinned to the foot; and what's been set, handed on. */
  game?: LabGame;
  top?: ReactNode;
  mid?: (spec: Spec) => ReactNode;
  foot?: ReactNode;
  keep?: (spec: Spec) => void;
  /** Advanced stands open, and which of its rows does ("knockouts.tie?": with its question mark tapped). */
  all?: boolean | string;
  /** The open sheet's question mark has been tapped. */
  asked?: boolean;
}
export function Settings({ world, id, open = null, live = false, state = "on", one = null, game, top, mid, foot, keep, all = false, asked = false }: SettingsProps) {
  const g = game ?? find(id);
  const sport = !!g.sport;
  const [came] = useState(() => g.spec() as Spec);
  const [b, setB] = useState<BoardState>(() => ({ spec: came, run: { pace: "live", lock: null, hidden: came.count?.start ? false : null }, offered: [] }));
  const [set, setSet] = useState<BoardPoints["set"]>("show");
  const [at, setAt] = useState(open);
  const still = state === "over" || state === "theirs" || state === "frozen";
  const fresh = state === "before" || state === "start";
  const can: Open = still ? {} : fresh ? { "*": true } : ON;
  const page = g.page ?? (sport ? PAGES.sport : PAGES.show);
  const base = g.se ?? (sport ? NFL : SHOW);
  const se = useMemo(() => (state === "over" ? { ...base, next: base.total + 1 } : state === "before" ? { ...base, next: 1 } : base), [base, state]);
  const seats = useMemo(() => seatsOf(g.crowd ?? COUCH.length, state === "theirs" ? "mo" : "sam"), [g.crowd, state]);
  const facts = useMemo(() => {
    const f = factsOf(world, b.spec, sport ? (g.league ?? "football/nfl") : null, se, state === "over");
    return !sport && f.points && set !== "show" ? { ...f, points: withSet(f.points, set === "nominus" ? "nominus" : COUCH_RULES, set, set === "nominus" ? POINTS_NAMES.nominus : COUCH_RULES.name) } : f;
  }, [world, b.spec, sport, g.league, se, state, set]);
  const pictures = useMemo(() => picturesOf(world, b.spec, sport, seats), [world, b.spec, sport, seats]);
  const pg = useMemo(() => C.pageFacts(page, {}), [page]);
  const usual = useMemo(() => usualOf(C, came, pg), [came, pg]);
  const extras = useMemo(() => (still ? [] : extrasOf(C, b.spec, pg)), [b.spec, pg, still]);
  const put = (to: (was: BoardState) => BoardState) => {
    const next = to(b);
    setB(next);
    keep?.(next.spec);
  };
  const drawn = { b, se, facts, pictures, open: can };
  const sets = !still && !sport ? { on: set ?? null, list: [{ key: "show", name: POINTS_NAMES.show }, { key: "nominus", name: POINTS_NAMES.nominus }, { key: `saved:${COUCH_RULES.id}`, name: COUCH_RULES.name }], pick: (k: string) => setSet(k as BoardPoints["set"]), own: () => {} } : null;
  const part = at && { id: at, ...drawn, page, airs: "8 PM", sets, onAllPoints: sport ? undefined : () => {}, sub: state !== "on" ? null : at === "points" && !sport ? countsAgain(se.part) : FROM_NEXT.includes(at) ? `From ${sport ? "Week" : "Episode"} ${se.next}` : null, onTap: (_: unknown, to: (was: BoardState) => BoardState) => put(to), onClose: () => setAt(null) };
  const art = sport ? (
    <span className="absolute inset-0" style={{ background: "linear-gradient(120deg,#16305c,#0b0e15 78%)" }} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- the lab's
    <img src={world.art} alt="" className="absolute inset-0 size-full object-cover object-[50%_24%] opacity-80" />
  );
  return (
    <Lab world={world} sport={sport}>
      <div className={at && !live ? "h-dvh overflow-hidden" : ""}>
        {top ?? (
          <div className="relative">
            <button type="button" data-out className="nd-press absolute left-2.5 top-2.5 z-10 flex h-11 items-center gap-1 rounded-[4px] bg-background/70 pl-2 pr-3.5 text-row font-bold"><ChevronLeft className="size-5" aria-hidden />Back</button>
            <Head art={art} kicker={sport ? "NFL" : "Survivor · Season 51"} name={g.name} seats={seats} onInvite={still ? undefined : () => {}} onRename={still ? undefined : () => {}} />
          </div>
        )}
        <main className={`px-4 pt-1 ${foot ? "pb-6" : "pb-14"}`}>
          {mid?.(b.spec)}
          {state === "loading" ? (
            <Waiting />
          ) : (
            <BoardView
              {...drawn}
              at={at}
              onOpen={setAt}
              without={b.spec.span?.to != null && b.spec.span.from === b.spec.span.to ? ["season"] : []}
              seats={seats}
              onInvite={still ? undefined : () => {}}
              extras={extras}
              onAdd={still ? undefined : (ch) => put((x) => tapped(C, x, { put: ch }, pg))}
              advanced={<Advanced b={b} se={se} facts={facts} page={page} open={can} usual={usual} start={!!all} one={typeof all === "string" ? all.replace("?", "") : null} asked={typeof all === "string" && all.endsWith("?")} onTap={(taps) => put((x) => taps.reduce((y, t) => t.to(y), x))} />}
              top={state === "asks" ? <Asks /> : state === "frozen" ? <FrozenRow onOpen={() => {}} /> : null}
            >
              {part && (typeof window === "undefined" ? <PartBody {...part} one={one} onOne={() => {}} help={asked} /> : <PartSheet {...part} at={one} asked={asked} />)}
            </BoardView>
          )}
        </main>
        {foot && <div className="sticky bottom-0 z-10 border-t border-border bg-background px-4 pb-4 pt-3">{foot}</div>}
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

/** Every cover there is at the wall's size, for looking them over. */
const Covers = ({ world, sport = false }: { world: World; sport?: boolean }) => {
  const all = sport ? ["season", "week", "game"].flatMap((l) => kindsFor(true, l).kinds) : kindsFor(false, "all").kinds;
  return (
    <Lab world={world} sport={sport}>
      <div className="grid grid-cols-2 gap-1.5 p-3">
        {all.filter((k, i) => all.findIndex((x) => x.id === k.id) === i).map((k) => <span key={k.id} className="block overflow-hidden rounded-[4px] bg-card"><span className="relative block h-[112px]"><Cover id={k.cover} k={1.35} /></span><b className="block px-2 py-1 text-detail">{k.name}</b></span>)}
      </div>
    </Lab>
  );
};
/** The season's line where everything on it comes together: near its end, whoever plays for it and the trophy beside the week that's next, and what counts double. */
function OneLine({ world, says, se, spec, sport = false }: { world: World; says: string; se: Season; spec: Spec; sport?: boolean }) {
  const facts = factsOf(world, spec, sport ? "football/nfl" : null, se, se.next > se.total);
  const board = useWorld({ se, facts, pictures: picturesOf(world, spec, sport, seatsOf(COUCH.length, "sam")) });
  return (
    <div className="px-4 pt-3" data-line={says}>
      <span className="type-label text-muted-foreground">{says}</span>
      <div className="mt-1.5"><BoardWorld value={board}><Block cells={cellsOf(spec, se, facts).filter((c) => c.id === "season")} se={se} fixed={() => false} /></BoardWorld></div>
    </div>
  );
}
const Lines = ({ world, late = false }: { world: World; late?: boolean }) => {
  const week = (next: number, teams = 2, over = {}): Omit<Parameters<typeof OneLine>[0], "world" | "says"> => ({ sport: true, se: { part: "week", parts: "weeks", total: 22, next, end: null }, spec: { ...find("nfl").spec(), span: { from: next, to: 18 }, rank: { by: "headToHead", playoffs: { teams } }, ...over } as Spec });
  const show = (next: number, id: string, times: unknown[] = [], total = 13): Omit<Parameters<typeof OneLine>[0], "world" | "says"> => {
    const spec = find(id).spec() as Spec;
    return { se: { ...SHOW, total, next }, spec: { ...spec, score: { ...spec.score, times } } as Spec };
  };
  const all: [string, Omit<Parameters<typeof OneLine>[0], "world" | "says">][] = late
    ? [
        ["The next one counts double, and the finale", show(11, "outlast", [{ episode: 11, times: 2 }, { finale: true, times: 2 }])],
        ["The last three before the finale, on a long one", show(26, "league", [{ from: 27, to: 29, times: 2 }], 30)],
        ["From episode 8 on", show(5, "league", [{ from: 8, times: 2 }])],
        ["Two side by side, on a long one", show(12, "outlast", [{ episode: 13, times: 2 }, { episode: 14, times: 2 }], 24)],
        ["A race", show(12, "race", [{ episode: 13, times: 2 }])],
        ["It's over", show(14, "league")],
        ["Every game, four left", { sport: true, se: { part: "game", parts: "games", total: 162, next: 159, end: null }, spec: find("pickem").spec() as Spec }],
        ["Every game, halfway", { sport: true, se: { part: "game", parts: "games", total: 162, next: 71, end: null }, spec: find("pickem").spec() as Spec }],
      ]
    : [
        ["Three weeks left", week(16)],
        ["Two weeks left", week(17)],
        ["One week left", week(18)],
        ["Two left, four play for it", week(17, 4)],
        ["A show, three left", show(11, "league")],
        ["A show, two left", show(12, "outlast")],
        ["A show, one left", show(13, "outlast")],
        ["A show, one left, two play for it", show(13, "league")],
      ];
  return <Lab world={world} sport={false}><div className="pb-6">{all.map(([says, x]) => <OneLine key={says} world={world} says={says} {...x} />)}</div></Lab>;
};
type F = (p: { world: World }) => ReactNode;
export const FRAMES: Record<string, F> = {
  "start-wall": ({ world }) => <StartWall world={world} />,
  "start-one-night": ({ world }) => <StartWall world={world} len="one" />,
  "start-bets": ({ world }) => <StartWall world={world} group="bets" />,
  "start-find": ({ world }) => <StartWall world={world} typed="draft" />,
  "start-own": ({ world }) => <StartWall world={world} typed="Pick two people, lose one a week" />,
  "start-nfl": ({ world }) => <StartWall world={world} sport />,
  "start-nfl-week": ({ world }) => <StartWall world={world} sport len="week" />,
  "start-nfl-game": ({ world }) => <StartWall world={world} sport len="game" />,
  ...Object.fromEntries(["outlast", "h2h", "bank", "lives", "traitors", "sheet", "cap", "coop", "seasonpred", "hat"].map((id) => [`start-${id}`, ({ world }: { world: World }) => <StartOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === id)!} len="all" live />])),
  ...Object.fromEntries(["fantasy", "outlast", "h2h", "bank", "lives", "sheet", "redraft"].map((id) => [`make-${id}`, ({ world }: { world: World }) => <MakeOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === id)!} len="all" />])),
  ...Object.fromEntries(Object.entries(MADE).map(([id, m]) => [`row-${id}`, ({ world }: { world: World }) => <MakeOne world={world} sport={!!m.sport} k={kindsFor(!!m.sport, m.sport ?? "all").kinds.find((k) => k.id === m.k)!} len={m.sport ?? "all"} starts={m.starts} made={m.made} />])),
  "make-sp-league": ({ world }) => <MakeOne world={world} sport k={kindsFor(true, "season").kinds.find((k) => k.id === "sp-league")!} len="season" />,
  "make-sp-draft": ({ world }) => <MakeOne world={world} sport k={kindsFor(true, "game").kinds.find((k) => k.id === "sp-game-draft")!} len="game" />,
  "start-open": ({ world }) => <StartOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === "outlast")!} len="all" open="team" />,
  "start-night-draft": ({ world }) => <StartOne world={world} k={kindsFor(false, "one").kinds.find((k) => k.id === "draft")!} len="one" live />,
  "start-sp-league": ({ world }) => <StartOne world={world} sport k={kindsFor(true, "season").kinds.find((k) => k.id === "sp-league")!} len="season" live />,
  "start-sp-draft": ({ world }) => <StartOne world={world} sport k={kindsFor(true, "game").kinds.find((k) => k.id === "sp-game-draft")!} len="game" live />,
  "start-sp-few": ({ world }) => <StartOne world={world} sport k={kindsFor(true, "game").kinds.find((k) => k.id === "sp-pick-a-few")!} len="game" live />,
  "start-sp-td": ({ world }) => <StartOne world={world} sport k={kindsFor(true, "game").kinds.find((k) => k.id === "sp-scorer-pool")!} len="game" live />,
  "open-points-show": ({ world }) => <Settings world={world} id="league" open="points" />,
  "open-points": ({ world }) => <Settings world={world} id="nfl" open="points" />,
  "start-sp-pickem": ({ world }) => <StartOne world={world} sport k={kindsFor(true, "week").kinds.find((k) => k.id === "sp-pickem")!} len="week" live />,
  "lines-end": ({ world }) => <Lines world={world} />,
  "lines-double": ({ world }) => <Lines world={world} late />,
  "covers-show": ({ world }) => <Covers world={world} />,
  "covers-sport": ({ world }) => <Covers world={world} sport />,
  "set-advanced": ({ world }) => <Settings world={world} id="league" all live />,
  "adv-odd": ({ world }) => <StartOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === "h2h")!} len="all" all="matchups.odd" live />,
  "adv-tie": ({ world }) => <StartOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === "guillotine")!} len="all" all="knockouts.tie" live />,
  "adv-starts": ({ world }) => <StartOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === "h2h")!} len="all" all="span.from" live />,
  "adv-hours": ({ world }) => <StartOne world={world} sport k={kindsFor(true, "season").kinds.find((k) => k.id === "sp-league")!} len="season" all="waivers.hours" live />,
  "why-odd": ({ world }) => <StartOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === "h2h")!} len="all" all="matchups.odd?" live />,
  "why-hidden": ({ world }) => <StartOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === "h2h")!} len="all" all="hidden" live />,
  "why-team": ({ world }) => <Settings world={world} id="league" open="team" asked />,
  "why-points": ({ world }) => <Settings world={world} id="nfl" open="points" asked />,
  "why-points-show": ({ world }) => <Settings world={world} id="league" open="points" asked />,
  "why-off": ({ world }) => <Settings world={world} id="nfl" open="points" />,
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
