"use client";
/* eslint-disable design-system/no-hand-typed-size -- the wall as it was drawn, for the lab alone: the app's own covers and wall have the app's own type */

// Start a game (docs/design-round/game-board-shape.md): every kind there is as a picture, how long it runs over them, and one place to find one or say your own. The one you tap opens
// on the very block its settings are (src/new/manage/board), so making a game and changing it later are the same page. The kinds, their groups and lines are the catalogue's.
import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, Pencil, Play, Search, Shuffle, X } from "lucide-react";
import * as C from "@/lib/game/start-gallery/index.js";
import * as Menu from "@/lib/game/start-gallery/menu.js";
import * as SP from "@/lib/game/start-gallery/sports.js";
import { kindOf, winOf, type BoardSeason, type CellId, type Spec } from "@/lib/game/game-board";
import { Cover, GAMES as NIGHT } from "./covers";
import { NFL, PAGES, SHOW, SHOW_PG, type LabGame } from "./games";
import { FitLine } from "../../ui/fit-line";
import { Go, Lab, Num, type World } from "./kit";
import { Settings } from "./lab";

/* eslint-disable @typescript-eslint/no-explicit-any -- the lab reads the catalogue loosely */
export interface Kind {
  id: string;
  name: string;
  line: string;
  /** How often it wants you. */
  often: string;
  group: string;
  cover: string;
  /** The number its cover has, where it's the game's own (chips to start with). */
  n?: number;
}
type Range = { groups: [string, string][]; kinds: Kind[] };

/** How often a kind wants something of you, in a word: what decides it for somebody who forgets, and for somebody who can't get enough. */
const oftenOf = (effort = "", len = "") => (/^nothing/i.test(effort) ? "Never" : /just watch|^once|^1 guess, /i.test(effort) ? "Once" : /tonight|1 game|1 episode/i.test(len) ? "Tonight" : "Weekly");
/** The ones people reach for first; the rest follow by group. */
const FIRST = ["fantasy", "outlast", "draft", "pool", "sheet", "few", "bank", "traitors", "h2h", "seasonpred", "lives", "bestball", "coop", "cap", "guillotine", "hat", "auction", "bounty", "teams", "race", "confidence", "majority"];

const LINES: Record<string, string> = {
  "sp-league": "Head to head", "sp-points": "Fantasy points", "sp-bestball": "No lineup to set", "sp-cats": "Win the most stats", "sp-roto": "Ranked in every stat", "sp-guillotine": "Lowest is out", "sp-keeper": "Keep your stars", "sp-auction": "Bid for players",
  "sp-week-draft": "3 players each", "sp-game-draft": "3 players each", "sp-playoff-draft": "8 for the playoffs", "sp-pickem": "Every game’s winner", "sp-pickem-team": "Pick a side", "sp-confidence": "Rank your picks", "sp-h2h-pickem": "Your picks vs theirs", "sp-pick-a-few": "Fantasy points",
  "sp-scorer-pool": "Who’ll score?", "sp-props": "Winner, star, total", "sp-ou": "Total points", "sp-totals": "Every game’s total", "sp-margin": "Closest wins", "sp-squares": "Pure luck", "sp-bank": "Bet on anything", "sp-parlay": "All right: ×3", "sp-bracket": "Pick every round", "sp-weeks": "Best week wins",
};
const CALL: Record<string, string> = { "sp-league": "Fantasy league", "sp-points": "Season points", "sp-cats": "Categories", "sp-guillotine": "Guillotine", "sp-keeper": "Keeper league", "sp-h2h-pickem": "Pick’em duel", "sp-props": "Three picks", "sp-totals": "Every total", "sp-margin": "By how much", "sp-scorer-pool": "Touchdowns", "sp-pickem-team": "Who wins", "sp-game-draft": "Fantasy draft", "sp-week-draft": "Fantasy draft" };

const WORDS: Record<string, string> = { traitors: "Two have a secret", calls: "Who goes, who’s safe", split: "How the jury votes", market: "Trade people", halves: "New team halfway" };
/** How long one takes you, where it's over in a night or a week. */
const MINS: Record<string, string> = { "sp-pickem-team": "10 sec", "sp-game-draft": "5 min", "sp-week-draft": "5 min", "sp-ou": "10 sec", "sp-margin": "10 sec", "sp-bank": "2 min", "sp-pickem": "2 min", "sp-confidence": "3 min", "sp-h2h-pickem": "2 min" };

/** Every kind that can be started here, for this long. */
export function kindsFor(sport: boolean, len: string): Range {
  if (sport) {
    const lens = { game: ["1 game", "Their games"], week: ["This week"], season: ["Season", "Playoffs"] }[len] ?? [];
    const also = len === "week" ? ["sp-pickem", "sp-confidence", "sp-h2h-pickem"] : [];
    const kinds = ((SP as any).SPORT_BASES as any[])
      .filter((b) => b.spec && !b.coming && !b.noScreen && !b.needs && (!b.sports || b.sports.includes("football")) && !["sp-hr-pool"].includes(b.id) && !(b.on ?? []).includes("event") && (lens.includes(b.len) || also.includes(b.id)))
      .map((b) => ({ id: b.id, name: CALL[b.id] ?? b.name, line: LINES[b.id] ?? b.plain, often: len === "season" ? (/bestball/.test(b.id) ? "Once" : "Weekly") : MINS[b.id] ?? "1 min", group: b.cat, cover: b.id }));
    const names: [string, string][] = [["fantasy", "Pick players"], ["pools", "Picks"], ["predict", "Guesses"], ["bets", "Bets"], ["versus", "Duels"]];
    return { groups: names.filter(([g]) => kinds.some((k) => k.group === g)), kinds };
  }
  if (len === "one") return { groups: NIGHT.show.groups, kinds: NIGHT.show.games.map((g) => ({ id: g.id, name: g.name, line: g.line, often: g.mins, group: g.group, cover: g.id })) };
  const state = new Map(C.galleryFor(SHOW_PG).map((x: any) => [x.id, x.state]));
  const groups = Menu.kindGroups({ bases: C.BASES as any, state: (id: string) => state.get(id) as any });
  const kinds = groups.flatMap((g: any) => g.bases.map((b: any) => ({ id: b.id, name: NAMES[b.id] ?? Menu.wayName(b.id) ?? b.name, line: WORDS[b.id] ?? (Menu as any).KIND_LINES[b.id] ?? b.plain, often: oftenOf(b.effort, b.len), group: g.id, cover: b.id === "parlay" ? "both" : b.id, n: b.spec?.score?.bank?.start })));
  // The same two a sport has, for a season as for a night (the user, 2026-12-25: "retitle pick a few for shows to be fantasy draft too").
  kinds.push({ id: "draft", name: "Fantasy draft", line: "3 people each", often: "Once", group: "team", cover: "draft" }, { id: "few", name: "Pick a few", line: "Fantasy points", often: "Once", group: "team", cover: "few" });
  const at = (k: Kind) => (FIRST.includes(k.id) ? FIRST.indexOf(k.id) : 99);
  return { groups: groups.map((g: any) => [g.id, g.name] as [string, string]), kinds: [...kinds].sort((a, b) => at(a) - at(b)) };
}

/** What one-night kinds are made of, in the catalogue. */
const NIGHTS: Record<string, string> = { out: "calls", draft: "bestball", few: "bestball", three: "sheet", own: "sheet", host: "sheet", bets: "bank", ou: "overunder" };
export function gameOf(k: Kind, sport: boolean, len: string): LabGame {
  const se: BoardSeason = sport ? NFL : SHOW;
  const one = len === "one" || len === "game" || (len === "week" && k.id !== "sp-pickem");
  const span = { from: se.next, to: one ? se.next : null };
  const spec = () => {
    // (Pick a few adds up, as it will: anybody's any three, on fantasy points.)
    const few = k.id === "sp-pick-a-few";
    const s: Spec = sport ? { ...(SP as any).sportSpec((SP as any).sportBase(few ? "sp-game-draft" : k.id), "football/nfl"), ...(few ? { get: { by: "draft", each: 3, order: "blind", own: "shared" } } : {}) } : C.baseSpec(C.baseById(NIGHTS[k.id] ?? k.id)!, span, SHOW_PG);
    return { ...s, span, ...(k.id === "draft" || k.id === "few" ? { get: { ...s.get, each: 3, ...(k.id === "few" ? { order: "blind", own: "shared" } : { order: "snake", own: "exclusive" }) }, count: { all: true } } : {}) };
  };
  return { id: k.id, name: k.name, sport, se, page: sport ? PAGES.sport : PAGES.show, spec };
}

/** Where a base's own name is long for a cover, or it goes by another at a watch along: one name a kind, wherever it is. */
export const NAMES: Record<string, string> = { h2h: "Head to head", h2hpicks: "Pick duel", sheet: "Three guesses", majority: "Read each other", coop: "All together", cap: "On a budget", redraft: "Redraft", callearly: "Call it early", race: "Race to 50", onemoment: "One thing only", seasonpred: "Season guesses", overunder: "Over or under", parlay: "Parlay" };

/** How it goes, in three: what you do, what happens, how it's won. Read off the game, so a change to it shows here too. */
export function stepsOf(s: Spec, sport = false): string[] {
  const k = kindOf(s);
  const each = s.get?.each ?? 1;
  const once = s.span?.from === s.span?.to;
  const first =
    k === "draft" && s.get.own === "shared" && !s.get.budget ? `Pick any ${each}`
    : k === "draft" ? `${s.get.budget ? (s.get.order === "auction" ? "Bid for" : "Buy") : s.get.order === "draw" ? "Get dealt" : s.get.order === "blind" ? "Pick" : "Draft"} ${each}`
    : k === "pick" ? `Pick ${each}${once ? "" : " a week"}`
    : k === "squares" ? "Take squares"
    : k === "stages" ? "Play each part"
    : `${(s.ask ?? []).length === 1 ? "One guess" : `${Math.min(3, (s.ask ?? []).length)} guesses`}`;
  const st = s.score ?? {};
  const then =
    s.count?.start && s.count.start < each ? `Play ${s.count.start}` : s.count?.best && s.count.best < each ? `Best ${s.count.best} count`
    : st.bank ? "Bet on them" : st.lives ? "Miss, lose a life" : st.roles ? "Find the traitor" : st.by === "place" ? "They stay in" : st.by === "stats" ? (Object.keys(st.points ?? {}).length > 2 ? "Fantasy points" : "Touchdowns") : k === "draft" ? "Fantasy points" : "Watch";
  const won = winOf(s).name;
  const win = s.rank?.by === "matchups" ? "Beat a friend" : s.rank?.by === "coop" ? "Beat the show" : s.rank?.cut ? "Don’t be last" : /^Most (points|chips)$/.test(won) ? `${won} wins` : won;
  return [first, then, win];
}
const Steps = ({ of }: { of: string[] }) => (
  <div className="mb-2 grid grid-cols-3 gap-px overflow-hidden rounded-[4px] bg-border">
    {of.map((x, i) => (
      <span key={i} className="flex min-h-[62px] flex-col gap-1.5 bg-card px-3 py-2.5">
        <Num size={22} className="text-muted-foreground">{i + 1}</Num>
        <b className="text-balance text-row font-bold leading-tight">{x}</b>
      </span>
    ))}
  </div>
);

// ---------- the wall ----------

/** How long it runs, drawn: the season's bars from here on, or just the one. */
function Length({ of, at, onPick }: { of: { id: string; name: string; from: number; to: number; total: number }[]; at: string; onPick: (id: string) => void }) {
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${of.length}, minmax(0, 1fr))` }}>
      {of.map((o) => (
        <button key={o.id} type="button" data-length={o.id} aria-pressed={o.id === at} onClick={() => onPick(o.id)} className={`nd-press flex h-[60px] min-w-0 flex-col justify-center gap-2 rounded-[4px] px-3 text-left max-[359px]:px-2 ${o.id === at ? "chosen" : "bg-card"}`}>
          <span aria-hidden className="flex h-3 items-end gap-[2px]">
            {Array.from({ length: o.total }, (_, i) => <i key={i} className={`max-w-[9px] flex-1 rounded-[1px] ${i + 1 >= o.from && i + 1 <= o.to ? "h-3 bg-foreground" : "h-1.5 bg-foreground/25"}`} />)}
          </span>
          <b className="whitespace-nowrap text-row font-bold leading-none max-[359px]:text-detail">{o.name}</b>
        </button>
      ))}
    </div>
  );
}
const Chip = ({ on, children, n, onClick, id }: { on: boolean; children: ReactNode; n: number; onClick: () => void; id: string }) => (
  <button type="button" data-group={id} aria-pressed={on} onClick={onClick} className={`nd-press flex h-10 flex-none items-center gap-1.5 whitespace-nowrap rounded-[4px] px-3 text-row font-bold ${on ? "chosen" : "bg-card"}`}>
    {children}
    <span className="type-num text-row font-semibold text-muted-foreground">{n}</span>
  </button>
);
const Often = ({ children }: { children: string }) => <span className="flex-none text-body-small font-bold leading-tight">{children}</span>;
/** The same, said whole where there's room. */
const HOW: Record<string, string> = { Once: "Pick once", Weekly: "Every week", Never: "Nothing to do", Tonight: "Tonight" };
const Tile = ({ k, big = false, onClick }: { k: Kind; big?: boolean; onClick?: () => void }) => (
  <button type="button" data-kind={k.id} onClick={onClick} className={`nd-press relative flex min-w-0 flex-col justify-start overflow-hidden rounded-[4px] bg-card text-left ${big ? "col-span-2" : ""}`}>
    <span className={`relative block w-full flex-none ${big ? "h-[156px]" : "h-[112px]"}`}><Cover id={k.cover} k={big ? 1.9 : 1.35} n={k.n} /></span>
    <b className={`type-caption block w-full px-3 pt-2.5 leading-[.95] ${big ? "text-[27px]" : "text-[20px]"} italic`}><span className="block"><FitLine two sizes={big ? [27, 25, 23] : [20, 19, 18, 17]} leading={0.95} className="name-gap">{k.name}</FitLine></span></b>
    <span className="flex w-full flex-wrap items-baseline justify-between gap-x-2 gap-y-1 px-3 pb-3 pt-1.5">
      <span data-line className="text-body-small font-semibold leading-tight text-muted-foreground">{k.line}</span>
      <Often>{k.often}</Often>
    </span>
  </button>
);

/** The page's head: the show's own picture, as on its settings. */
const Top = ({ world, sport, onBack }: { world: World; sport: boolean; onBack?: () => void }) => (
  <header className="relative flex min-h-[148px] flex-col justify-end overflow-hidden pt-[60px]">
    {sport ? <span className="absolute inset-0" style={{ background: "linear-gradient(120deg,#16305c,#0b0e15 78%)" }} /> : (
      // eslint-disable-next-line @next/next/no-img-element -- the lab's
      <img src={world.art} alt="" className="absolute inset-0 size-full object-cover object-[50%_24%] opacity-80" />
    )}
    <span className="absolute inset-0 bg-gradient-to-t from-background via-background/35 to-transparent" />
    <button type="button" onClick={onBack} className="nd-press absolute left-2.5 top-2.5 flex h-11 items-center gap-1 rounded-[4px] bg-background/70 pl-2 pr-3.5 text-row font-bold"><ChevronLeft className="size-5" aria-hidden />Back</button>
    <div className="relative px-4 pb-3">
      <span className="type-kicker mb-1 block">{sport ? "NFL · Week 12" : "Survivor · Season 51"}</span>
      <h1 className="type-title text-[42px] leading-[.86]">Start a game</h1>
    </div>
  </header>
);
const LENGTHS = {
  show: [{ id: "all", name: "All season", from: SHOW.next, to: SHOW.total, total: SHOW.total }, { id: "one", name: `Just Episode ${SHOW.next}`, from: SHOW.next, to: SHOW.next, total: SHOW.total }],
  sport: [{ id: "season", name: "The season", from: NFL.next, to: NFL.total, total: NFL.total }, { id: "week", name: "This week", from: NFL.next, to: NFL.next, total: NFL.total }, { id: "game", name: "One game", from: 1, to: 1, total: 1 }],
};

export function StartWall({ world, sport = false, len: len0, group: group0 = "all", typed = "", onPick, onBack, onAt }: { /** Where it stands, for Back to come back to. */ onAt?: (len: string, group: string) => void; world: World; sport?: boolean; len?: string; group?: string; /** What's been typed at the foot. */ typed?: string; onPick?: (k: Kind, len: string) => void; onBack?: () => void }) {
  const [len, setLen] = useState(len0 ?? (sport ? "season" : "all"));
  const [group, setGroup] = useState(group0);
  const [q, setQ] = useState(typed);
  const { groups, kinds } = useMemo(() => kindsFor(sport, len), [sport, len]);
  const go = (g: string, l = len) => (setGroup(g), onAt?.(l, g));
  const words = q.trim().toLowerCase();
  const list = words ? kinds.filter((k) => `${k.name} ${k.line}`.toLowerCase().includes(words)) : group === "all" ? kinds : kinds.filter((k) => k.group === group);
  return (
    <Lab world={world} sport={sport}>
      <div className="flex min-h-dvh flex-col [[data-try]_&]:min-h-full">
      <Top world={world} sport={sport} onBack={onBack} />
      <main className="flex-1 px-4 pb-4 pt-0.5">
        <Length of={LENGTHS[sport ? "sport" : "show"]} at={len} onPick={(x) => (setLen(x), go("all", x))} />
        {!words && (
          <div className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
            <Chip id="all" on={group === "all"} n={kinds.length} onClick={() => go("all")}>All</Chip>
            {groups.map(([id, name]) => <Chip key={id} id={id} on={group === id} n={kinds.filter((k) => k.group === id).length} onClick={() => go(id)}>{name}</Chip>)}
          </div>
        )}
        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          {list.map((k, i) => <Tile key={k.id} k={k} big={!words && i === 0} onClick={() => onPick?.(k, len)} />)}
          {words && <OwnTile q={q.trim()} first={!list.length} />}
        </div>
      </main>
      <div className="sticky bottom-0 z-10 flex gap-1.5 border-t border-border bg-background px-4 pb-4 pt-2.5">
        <label className="flex h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-[4px] bg-secondary px-3.5">
          <Search className="size-5 flex-none text-muted-foreground" strokeWidth={2.5} aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find or make your own" aria-label="Find a game, or make your own" className="min-w-0 flex-1 bg-transparent text-body font-semibold outline-none placeholder:text-muted-foreground" />
          {q && <button type="button" aria-label="Clear" onClick={() => setQ("")} className="-mr-2 grid size-11 place-items-center"><X className="size-5" aria-hidden /></button>}
        </label>
        <button type="button" aria-label="Surprise us" onClick={() => onPick?.(kinds[Math.floor(Math.random() * kinds.length)], len)} className="nd-press grid size-[52px] flex-none place-items-center rounded-[4px] bg-secondary"><Shuffle className="size-5" strokeWidth={2.5} aria-hidden /></button>
      </div>
      </div>
    </Lab>
  );
}
/** What was typed, made into a game: beside whatever it found, and on its own when it found nothing. */
const OwnTile = ({ q, first }: { q: string; first: boolean }) => (
  <button type="button" data-own className={`nd-press col-span-2 flex items-center gap-3.5 rounded-[4px] bg-card p-3.5 text-left ${first ? "min-h-[104px]" : "min-h-[72px]"}`}>
    <span className="grid size-12 flex-none place-items-center rounded-[4px] bg-chyron text-chyron-foreground"><Pencil className="size-6" strokeWidth={2.5} aria-hidden /></span>
    <span className="min-w-0">
      <b className="type-caption block text-[22px] italic leading-none">Make it</b>
      <span className="mt-1.5 line-clamp-2 block text-row font-semibold leading-tight text-muted-foreground">“{q}”</span>
    </span>
  </button>
);

// ---------- the one you tapped ----------

export function StartOne({ world, sport = false, k, len, open = null, live = false, all = false, onBack, onStart }: { world: World; sport?: boolean; k: Kind; len: string; open?: CellId | "people" | null; live?: boolean; all?: boolean | string; onBack?: () => void; onStart?: (g: LabGame) => void }) {
  const game = useMemo(() => gameOf(k, sport, len), [k, sport, len]);
  const [set, setSet] = useState<Spec | null>(null);
  const part = sport ? "Week" : "Episode";
  const n = (sport ? NFL : SHOW).next;
  const one = len === "one" || len === "game" || len === "week";
  return (
    <Settings
      world={world}
      id={k.id}
      game={game}
      state="start"
      live={live}
      open={open}
      all={all}
      keep={setSet}
      top={
        <header className="relative overflow-hidden">
          <span className="relative block h-[232px]"><Lab world={world} sport={sport}><Cover id={k.cover} k={2} n={k.n} from={64} /></Lab></span>
          <button type="button" data-back onClick={onBack} className="nd-press absolute left-2.5 top-2.5 flex h-11 items-center gap-1 rounded-[4px] bg-background/80 pl-2 pr-3.5 text-row font-bold"><ChevronLeft className="size-5" aria-hidden />All games</button>
          <button type="button" data-preview className="nd-press absolute right-2.5 top-2.5 flex h-11 items-center gap-1.5 rounded-[4px] bg-background/80 px-3.5 text-row font-bold"><Play className="size-4 fill-current" aria-hidden />Preview</button>
          <div className="relative px-4 pb-3 pt-3.5">
            <span className="flex items-center gap-1">
              <h1 className="type-title min-w-0 text-balance text-[42px] leading-[.86]">{k.name}</h1>
              <button type="button" aria-label="Change its name" className="nd-press -my-1 grid size-11 flex-none place-items-center text-muted-foreground"><Pencil className="size-5" strokeWidth={2.5} aria-hidden /></button>
            </span>
            <p className="mt-2 flex items-center justify-between gap-3 text-row font-semibold"><span>{k.line}</span><span className="text-muted-foreground">{HOW[k.often] ?? k.often}</span></p>
          </div>
        </header>
      }
      mid={(s) => <Steps of={stepsOf(s, sport)} />}
      foot={<Go line={one ? `${len === "week" ? "This week" : len === "game" ? "Tonight" : `Episode ${n}`}` : `From ${part} ${n}`} onClick={() => onStart?.({ ...game, spec: () => set ?? game.spec() })}>Start it</Go>}
    />
  );
}
