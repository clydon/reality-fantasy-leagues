"use client";

// The board round's pictures, one a frame: ?f=<frame>. Shot by scripts/dev-test/board-lab.js. Drawing only: nothing here is kept or sent.
import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, Lock, Plus, Snowflake, UserPlus } from "lucide-react";
import { Board, cellsOf, Mark } from "./board";
import * as C from "@/lib/game/start-gallery/index.js";
import { Advanced } from "./advanced";
import { FAR, GAMES, NFL, NFL_PG, nightDraft, SHOW, SHOW_PG, TONIGHT, type LabGame } from "./games";
import { Levers, optionOf, Toggle } from "./levers";
import { More } from "./more";
import { COUCH, Lab, Num, PEOPLE, TEAMS, You, type Who, type World } from "./kit";
import { CardUp, Deck, Dial, Wall } from "./picker";
import { kindsFor, StartOne, StartWall } from "./start";
import { Cover } from "./covers";
import { teamField } from "../../sports/team-field";
import { FitName } from "../../ui/fit-line";

// ---------- a game's settings page ----------

/** The page's head, as Scoring's: the show's picture, the page's name, whose it is. */
function Head({ world, name, sport, crowd }: { world: World; name: string; sport?: boolean; crowd: number }) {
  return (
    <header className="relative flex min-h-[162px] flex-col justify-end overflow-hidden pt-[66px]">
      {sport ? <span className="absolute inset-0" style={{ background: "linear-gradient(120deg,#16305c,#0b0e15 78%)" }} /> : (
        // eslint-disable-next-line @next/next/no-img-element -- the lab's
        <img src={world.art} alt="" className="absolute inset-0 size-full object-cover object-[50%_24%] opacity-80" />
      )}
      <span className="absolute inset-0 bg-gradient-to-t from-background via-background/35 to-transparent" />
      <button type="button" data-out className="nd-press absolute left-2.5 top-2.5 flex h-11 items-center gap-1 rounded-[4px] bg-background/70 pl-2 pr-3.5 text-row font-bold"><ChevronLeft className="size-5" aria-hidden />Back</button>
      <div className="relative px-4 pb-2.5">
        <span className="type-kicker mb-1 block">{sport ? "NFL" : "Survivor · Season 51"}</span>
        <h1 className="type-title text-[42px] leading-[.86]">Settings</h1>
        <div className="mt-2 flex items-end justify-between gap-3">
          <p className="line-clamp-2 min-w-0 text-balance text-row font-semibold leading-tight">{name}</p>
          <span className="flex flex-none items-center gap-1">
            {COUCH.slice(0, crowd > COUCH.length ? 3 : crowd).map((w) => <You key={w} who={w} size={26} />)}
            {crowd > COUCH.length && <b className="type-num grid h-[26px] min-w-[26px] place-items-center rounded-[3px] bg-foreground/20 px-1.5 text-[15px]">+{crowd - 3}</b>}
            <span className="grid size-[26px] place-items-center rounded-[3px] bg-foreground/20"><Plus className="size-4" strokeWidth={3} aria-label="Invite" /></span>
          </span>
        </div>
      </div>
    </header>
  );
}
/** Everybody in it, you first: two rows of them at most, then how many more. */
const People = ({ n, runs = "sam", onOpen, joins = "Ask first" }: { n: number; /** How somebody new comes in. */ joins?: string; /** Whoever runs it. */ runs?: Who; /** Who can come in, sides: its own sheet. */ onOpen?: () => void }) => {
  const shown = n > 11 ? 10 : n;
  const name = "min-w-0 max-w-full truncate text-detail font-semibold";
  return (
    <section className="mt-6">
      <h2 className="type-section mb-2 flex items-baseline gap-2">
        Who’s in <Num size={22} className="text-muted-foreground">{n}</Num>
        {onOpen && <button type="button" data-cell="people" onClick={onOpen} className="nd-press -my-2 ml-auto flex min-h-11 items-center text-row font-bold not-italic normal-case tracking-normal [font-stretch:100%]">{joins}<Mark /></button>}
      </h2>
      <div className="grid grid-cols-6 gap-x-1 gap-y-3 rounded-[4px] bg-card p-3 max-[359px]:grid-cols-5">
        {Array.from({ length: shown }, (_, i) => COUCH[i % COUCH.length]).map((w, i) => (
          <span key={i} className="flex min-w-0 flex-col items-center gap-1.5">
            <You who={w} size={44} ring={i === 0} />
            <span className="block w-full min-w-0 text-center font-semibold"><FitName px={13}>{i === 0 ? "You" : i > 4 && i % 3 === 0 ? "Christopher" : PEOPLE[w].name}</FitName>{w === runs && i < COUCH.length && <small className="mt-0.5 block text-badge font-semibold text-muted-foreground">Runs it</small>}</span>
          </span>
        ))}
        {n > shown && (
          <button type="button" className="nd-press flex min-w-0 flex-col items-center gap-1.5">
            <b className="type-num grid size-11 place-items-center rounded-[3px] bg-foreground/[.1] text-[19px]">+{n - shown}</b>
            <span className={`${name} text-muted-foreground`}>All</span>
          </button>
        )}
        <button type="button" className="nd-press flex min-w-0 flex-col items-center gap-1.5">
          <span className="grid size-11 place-items-center rounded-[3px] bg-foreground/[.1]"><UserPlus className="size-5" aria-hidden /></span>
          <span className={`${name} text-muted-foreground`}>Invite</span>
        </button>
      </div>
    </section>
  );
};
/** Set for good once people have picked: how the draft ran, how many each, whether two can have the same one. */
const FIXED = /^(draft\.|size\.each|spread\.|keepers\.|pool\.|cap\.total)/;
type State = "on" | "before" | "start" | "over" | "theirs" | "frozen" | "asks" | "loading";
/** What the page is while it's fetched: the block's own shape. */
const Waiting = () => (
  <div aria-busy className="grid animate-pulse grid-cols-12 gap-px overflow-hidden rounded-[4px] bg-border motion-reduce:animate-none">
    {([[12, 164], [6, 136], [6, 136], [12, 118], [12, 92], [4, 104], [4, 104], [4, 104]] as const).map(([w, h], i) => (
      <span key={i} className="flex flex-col justify-between gap-3 bg-card p-3.5" style={{ gridColumn: `span ${w}`, height: h }}>
        <i className="block min-h-0 flex-1 rounded-[3px] bg-secondary" style={{ width: w === 12 ? "100%" : "70%" }} />
        <i className="block h-3 flex-none rounded-[2px] bg-secondary" style={{ width: w === 12 ? "44%" : "60%" }} />
      </span>
    ))}
  </div>
);
/** Somebody's asking to join: the one thing on the page that's waiting on you, over everything else. */
const Asks = () => (
  <div className="mb-2 flex items-center gap-3 rounded-[4px] bg-card p-2.5 shadow-[inset_0_2px_0_var(--color-chyron)]">
    <You who="dev" size={40} />
    <b className="min-w-0 flex-1 text-row font-bold">Dev wants in</b>
    <button type="button" className="nd-press h-11 rounded-[3px] bg-foreground/[.12] px-3.5 text-row font-bold">No</button>
    <button type="button" className="nd-press h-11 rounded-[3px] bg-chyron px-4 text-row font-bold text-chyron-foreground">Let in</button>
  </div>
);
const Frozen = () => (
  <div className="mb-2 flex h-14 items-center gap-3 rounded-[4px] bg-card px-3.5">
    <Snowflake className="size-5 flex-none" aria-hidden />
    <b className="min-w-0 flex-1 text-row font-bold">Frozen for the season</b>
    <Toggle on name="Frozen for the season" />
  </div>
);
export function Settings({ world, id, open = null, live = false, state = "on", one = null, game, top, mid, foot, keep, all = false, asked = false }: { /** The open sheet's question mark has been tapped. */ asked?: boolean; one?: number | "add" | null; world: World; id: string; open?: string | null; /** It can be tapped through. */ live?: boolean; state?: State; /** Start a game's: a kind that isn't one of the lab's games, what stands where the page's head does, over the block, and pinned to the foot; and what's been set, handed on. */ game?: LabGame; top?: ReactNode; mid?: (spec: unknown) => ReactNode; foot?: ReactNode; keep?: (spec: unknown) => void; /** Advanced stands open, and which of its rows does. */ all?: boolean | string }) {
  const g = game ?? [...GAMES, ...FAR].find((x) => x.id === id) ?? GAMES[0];
  const [spec, setSpec] = useState(() => g.spec());
  const [at, setAt] = useState(open);
  const pg = g.pg ?? (g.sport ? NFL_PG : SHOW_PG);
  const se = g.se ?? (g.sport ? NFL : SHOW);
  const still = state === "over" || state === "theirs" || state === "frozen";
  const cells = useMemo(() => {
    const at = state === "over" ? { ...se, next: se.total + 1 } : state === "before" ? { ...se, next: 1 } : se;
    return cellsOf(spec, at, g.sport, state === "over" ? "rose" : null).filter((c) => !(spec.span?.to != null && spec.span.from === spec.span.to && ["season", "out"].includes(c.id))).map((c) => (state === "before" || state === "start" ? { ...c, fixed: false } : c));
  }, [spec, se, g.sport, state]);
  const change = (f: (s: typeof spec) => typeof spec) => {
    const next = C.fitToLimits(f(spec), pg).spec;
    setSpec(next);
    keep?.(next);
  };
  const cell = cells.find((c) => c.id === at);
  return (
    <Lab world={world} sport={g.sport}>
      <div className={at && !live ? "h-dvh overflow-hidden" : ""}>
        {top ?? <Head world={world} name={g.name} sport={g.sport} crowd={g.crowd ?? COUCH.length} />}
        <main className={`px-4 pt-1 ${foot ? "pb-6" : "pb-14"}`}>
          {mid?.(spec)}
          {state === "asks" && <Asks />}
          {state === "frozen" && <Frozen />}
          {state === "loading" ? <Waiting /> : <Board cells={cells} open={at} still={still} onOpen={setAt} />}
          <People n={g.crowd ?? COUCH.length} runs={state === "theirs" ? "mo" : "sam"} joins={optionOf("join", "join", C.controlsFor(spec, "join", pg)[0]?.value ?? "ask", "Ask first")} onOpen={still || state === "loading" ? undefined : () => setAt("people")} />
          {!still && state !== "loading" && <More s={spec} pg={pg} onAdd={(ch) => change((s) => C.applyChange(s, ch, pg) as typeof spec)} />}
          {!still && state !== "loading" && <Advanced going={state === "on" || state === "asks"} s={spec} se={se} sport={g.sport} start={!!all} one={typeof all === "string" ? all.replace("?", "") : null} asked={typeof all === "string" && all.endsWith("?")} changed={typeof all === "string" ? { late: { k: "choice", of: ["Too late", "2 hours’ grace", "A day’s grace"], v: 2 } } : {}} />}
        </main>
        {foot && <div className="sticky bottom-0 z-10 border-t border-border bg-background px-4 pb-4 pt-3">{foot}</div>}
      </div>
      {at && (
        <div className={live ? "fixed inset-0 z-50" : "absolute inset-x-0 top-0 z-50 h-dvh"} onClick={(e) => { if ((e.target as HTMLElement).closest("[aria-label=Close]") || !(e.target as HTMLElement).closest("[role=dialog]")) setAt(null); }}>
          <Levers
            id={at}
            asked={asked}
            at={one}
            s={spec}
            pg={pg}
            se={se}
            art={cell?.whole ? cell.art : <span className="flex h-[92px] items-center justify-center">{cell?.art}</span>}
            sub={state === "on" ? `From ${g.sport ? "Week" : "Episode"} ${se.next}` : null}
            fixed={(k) => state !== "before" && state !== "start" && (still || FIXED.test(k))}
            onSet={(ch, c, v) => change((s) => C.setControl(s, ch, c, v, pg) as typeof spec)}
            onSpec={(f) => change(f as (x: typeof spec) => typeof spec)}
            onChange={(ch) => change((s) => C.applyChange(s, ch, pg) as typeof spec)}
          />
        </div>
      )}
    </Lab>
  );
}

// ---------- tonight, behind the picker ----------

function Behind({ sport, world }: { sport: boolean; world: World }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-background">
      <div className="flex h-14 items-center justify-between px-4 pt-3">
        <b className="type-caption text-[19px]">{sport ? "Vikings at Lions" : "Survivor 51 · Ep 8"}</b>
        <b className="type-caption text-[17px]">{sport ? "1:00 PM" : "8:00 PM"}</b>
      </div>
      <div className="relative mx-4 mt-3 h-[190px] overflow-hidden rounded-[4px]" style={{ background: sport ? `linear-gradient(100deg, ${teamField(TEAMS.MIN.color, "lit")} 46%, ${teamField(TEAMS.DET.color, "lit")} 54%)` : undefined }}>
        {!sport && (
          // eslint-disable-next-line @next/next/no-img-element -- the lab's
          <img src={world.art} alt="" className="absolute inset-0 size-full object-cover object-[50%_24%]" />
        )}
        <span className="absolute inset-x-0 top-6 flex items-baseline justify-center gap-2"><b className="type-score text-[64px]">14</b><b className="type-caption text-[22px]">minutes</b></span>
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
export const Night = ({ sport = false }: { sport?: boolean }) => (
  <div className="mt-2">
    <Board cells={cellsOf(nightDraft(sport), TONIGHT, sport).filter((c) => !["season", "out"].includes(c.id)).map((c) => (c.id === "team" ? { id: "team", w: 4 as const, name: sport ? "Players each" : "People each", art: <Num size={40}>3</Num> } : { ...c, fixed: false })).sort((a, b) => Number(a.w !== 4) - Number(b.w !== 4))} />
  </div>
);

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
  "start-open": ({ world }) => <StartOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === "outlast")!} len="all" open="team" />,
  "start-night-draft": ({ world }) => <StartOne world={world} k={kindsFor(false, "one").kinds.find((k) => k.id === "draft")!} len="one" live />,
  "start-sp-league": ({ world }) => <StartOne world={world} sport k={kindsFor(true, "season").kinds.find((k) => k.id === "sp-league")!} len="season" live />,
  "start-sp-draft": ({ world }) => <StartOne world={world} sport k={kindsFor(true, "game").kinds.find((k) => k.id === "sp-game-draft")!} len="game" live />,
  "start-sp-few": ({ world }) => <StartOne world={world} sport k={kindsFor(true, "game").kinds.find((k) => k.id === "sp-pick-a-few")!} len="game" live />,
  "start-sp-td": ({ world }) => <StartOne world={world} sport k={kindsFor(true, "game").kinds.find((k) => k.id === "sp-scorer-pool")!} len="game" live />,
  "open-points-show": ({ world }) => <Settings world={world} id="league" open="points" />,
  "open-points": ({ world }) => <Settings world={world} id="nfl" open="points" />,
  "start-sp-pickem": ({ world }) => <StartOne world={world} sport k={kindsFor(true, "week").kinds.find((k) => k.id === "sp-pickem")!} len="week" live />,
  "covers-show": ({ world }) => <Covers world={world} />,
  "covers-sport": ({ world }) => <Covers world={world} sport />,
  "set-advanced": ({ world }) => <Settings world={world} id="league" all live />,
  ...Object.fromEntries((["double", "swaps", "playoffs"] as const).map((r) => [`adv-${r}`, ({ world }: { world: World }) => <Settings world={world} id="league" all={r} live />])),
  ...Object.fromEntries((["pool", "must", "day"] as const).map((r) => [`adv-${r}`, ({ world }: { world: World }) => <StartOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === "h2h")!} len="all" all={r} live />])),
  "why-forget": ({ world }) => <StartOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === "h2h")!} len="all" all="forget?" live />,
  "why-odd": ({ world }) => <StartOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === "h2h")!} len="all" all="odd?" live />,
  "why-hidden": ({ world }) => <StartOne world={world} k={kindsFor(false, "all").kinds.find((k) => k.id === "h2h")!} len="all" all="hidden" live />,
  "why-team": ({ world }) => <Settings world={world} id="league" open="team" asked />,
  "why-points": ({ world }) => <Settings world={world} id="nfl" open="points" asked />,
  "why-off": ({ world }) => <Settings world={world} id="nfl" open="points" />,
  "adv-lineup": ({ world }) => <StartOne world={world} sport k={kindsFor(true, "season").kinds.find((k) => k.id === "sp-league")!} len="season" all="lineup" live />,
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
  "pick-card": ({ world }) => <Tonight world={world} sport><CardUp id="draft"><Night sport /></CardUp></Tonight>,
  "pick-squares": ({ world }) => <Tonight world={world} sport><CardUp id="squares" /></Tonight>,
  "pick-show-dial": ({ world }) => <Tonight world={world} sport={false}><Dial start="traitors" /></Tonight>,
  "pick-show-wall": ({ world }) => <Tonight world={world} sport={false}><Wall /></Tonight>,
  "pick-show-deck": ({ world }) => <Tonight world={world} sport={false}><Deck /></Tonight>,
};
export function BoardLab({ world, f }: { world: World; f: string }) {
  const Frame = FRAMES[f] ?? FRAMES["set-league"];
  return <div data-ready={f} className="min-h-dvh bg-background text-foreground"><Frame world={world} /></div>;
}
export { Lock, Num };
