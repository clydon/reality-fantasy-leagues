"use client";

// A part of a game, opened (docs/design-round/game-board-shape.md): its picture, the main few things that change it, and what's set for good. The rarer ones are Advanced's (advanced.tsx) and
// aren't here. Everything the catalogue knows comes with this file, so it's fetched once somebody's on a game's settings and never before (part-sheet.tsx).
//
// It's handed a game and knows nothing else of it: whose it is, what of it can change (`open`) and what a tap does (`onTap`) are all whoever draws it's to say. So a game that's running,
// one that isn't made yet and the lab's all open the same sheets.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import * as C from "@/lib/game/start-gallery/index.js";
import { factsFor, turnsOn } from "@/lib/game/block-facts";
import { cellsOf, holdsPaid, lineOf, mostOf, type BoardFacts, type BoardSeason, type CellId, type Spec } from "@/lib/game/game-board";
import { leverKey, leversOf, OPENS, partTitle, pictured, sayOf, takesOut, valueOf, type LeverOf } from "@/lib/game/game-levers";
import { heldTo, isOpen, tapped, type BoardState, type Open, type Tap } from "@/lib/game/game-taps";
import { whyOf, whyPart } from "@/lib/game/game-why";
import { Sheet } from "../../ui/sheet";
import { Small, Whole } from "./block";
import { AlreadySet, Frame, Label, Levers } from "./controls";
import { useBoard } from "./kit";
import { Lever } from "./levers";
import { Due, Long, Outs, Questions, TakeOut, Ways, WhosIn } from "./sheets";
import { useFacts } from "./use-facts";
import { Ask, Said } from "./why";
import { Sets, Stats, Worth, type PointLines, type PointSets } from "./worth";

export interface PartProps {
  id: CellId | "people";
  /** The game with what's been tapped on it so far. */
  b: BoardState;
  se: BoardSeason;
  facts: BoardFacts;
  /** What the catalogue reads of the season and the couch. */
  page: Parameters<typeof C.pageFacts>[0];
  open: Open;
  /** When the next one airs ("8 PM"). */
  airs?: string | null;
  /** From when what's changed here counts, or how the saving went. */
  sub?: ReactNode;
  /** A tap, and what it does to a game. */
  onTap: (t: Tap, to: (was: BoardState) => BoardState) => void;
  onClose: () => void;
  /** What else is in this part that isn't a control: a sport's week, a stage's own settings. */
  also?: ReactNode;
  /** The scorings a show's game could be on, where that can change; and the way to everything that scores. */
  sets?: PointSets | null;
  onAllPoints?: () => void;
  /** Everything that scores, where it's changed here and not on a page of its own. */
  lines?: PointLines | null;
  /** Its questions as a game like it comes (sheets.tsx Part). */
  came?: readonly Spec[] | null;
  /** One of its questions, open already; its question mark tapped already. */
  at?: number | "add" | null;
  asked?: boolean;
}
type StatLines = typeof import("@/lib/sports/stat-lines");
type Lit = { n: number; on: Record<string, number> };
/** What a tap that isn't one of a sheet's own does to a game (an extra put in, whose players a sport's picks from): the catalogue's own way, as a sheet's are. */
export const doneTo =
  (t: Tap, page: PartProps["page"], se: BoardSeason, sport: string | null = null, teams: readonly string[] | null = null) =>
  (was: BoardState): BoardState =>
    tapped(C, was, t, factsFor(C, page, se, { sport, on: turnsOn(was.spec, sport), pace: was.run.pace, teams }));

export function PartSheet({ onClose, at = null, asked = false, ...p }: PartProps) {
  const { words } = useBoard();
  const [one, setOne] = useState<number | "add" | null>(at);
  const [help, setHelp] = useState(asked);
  const { spec, run } = p.b;
  // Whether anything's been written of what's in it.
  const some = useMemo(() => !!whyPart(p.id, { spec, run, facts: p.facts, words }) || leversOf(C, p.id, spec, C.pageFacts(p.page, { line: lineOf(p.se) })).some((x) => whyOf(leverKey(x), x.c.value ?? x.c.def, words, spec)), [p.id, spec, run, p.facts, p.page, p.se, words]);
  const score = p.b.spec.score ?? {};
  const title = one === "add" ? "Another question" : one !== null ? "This question" : p.id === "asks" && score.bank ? "The chips" : p.id === "points" && Array.isArray(score.categories) ? "The stats" : p.id === "points" && p.facts.points && ["moments", "stats"].includes(score.by) ? "Fantasy points" : partTitle(p.id, !!p.facts.sport, words, p.b.spec);
  return (
    <Sheet open done onOpenChange={(o) => !o && onClose()} title={title} subtitle={p.sub} back={one !== null ? { label: "Back", onClick: () => setOne(null) } : undefined} ask={some && one === null ? <Ask about={title} on={help} onClick={() => setHelp(!help)} /> : undefined}>
      <PartBody {...p} one={one} onOne={setOne} onClose={onClose} help={help} />
    </Sheet>
  );
}

export function PartBody({ id, b, se, facts, page, open, airs = null, onTap, onClose, also, sets = null, onAllPoints, lines = null, came, one, onOne, help = false }: Omit<PartProps, "sub" | "at" | "asked"> & { one: number | "add" | null; onOne: (to: number | "add" | null) => void; /** Its question mark's been tapped: what each thing in it does, as it's set. */ help?: boolean }) {
  const { words } = useBoard();
  const s = b.spec;
  const pg = useFacts(page, se, b, facts.sport);
  // (Which of them count is ticked on the list of them all, where that's here.)
  const list = useMemo(() => leversOf(C, id, s, pg).filter((x) => !(lines && leverKey(x) === "only.of")), [id, s, pg, lines]);
  const sport = !!facts.sport;
  const cell = id === "people" ? null : cellsOf(s, se, facts).find((c) => c.id === id);
  const canPut = (x: LeverOf) => isOpen(open, leverKey(x));
  // Its own ways, where they can change: each drawn, so its picture isn't needed over them.
  const ways = id === "win" && isOpen(open, "win");
  const outs = id === "out" && !sport && !holdsPaid(s) && isOpen(open, "out");
  const dues = id === "due" && ((!sport && isOpen(open, "pace")) || isOpen(open, "byhand"));
  const longs = id === "season" && isOpen(open, "span.to");
  const asks = id === "asks";
  // What scores has its numbers over its controls, or under the one that decides them (what a catch is worth).
  const worth = id === "points" && cell?.draw.as === "points" ? cell.draw.points : null;
  const stats = id === "points" && cell?.draw.as === "stats" ? (facts.table ?? null) : null;
  const ownWays = ways || outs || dues || longs || !!worth;
  const still = !list.some(canPut) && !ownWays;
  // (When it's due is still said over the lock on the one that's on, for whoever can only shut that.)
  const ruled = id === "due" && !(!sport && isOpen(open, "pace"));
  const drawn = !!cell && !asks && !worth && !stats && (still || ruled || ["team", "pick", "season", "stages"].includes(id));

  // What the picture over them says already isn't one of them, nor is one this game isn't on any choice of.
  const said = drawn && cell ? pictured(cell.draw) : [];
  const inside = ways ? OPENS.win.changes : outs ? ["replacements", "refill"] : id === "people" ? ["join", "teams", "handicap"] : [];
  const rest = list.filter((x) => !inside.includes(x.change));
  const can = rest.filter(canPut);
  const set = rest.filter((x) => !canPut(x) && !said.includes(leverKey(x)) && valueOf(x, words));

  // A sport's own numbers are changed here, whoever draws the sheet: it has no page of them. (Its stats come once they're wanted: every sport's do, and most of these are a show's.)
  const counts = id === "points" && sport && isOpen(open, "stats.points");
  const [statsOf, setStats] = useState<StatLines | null>(null);
  useEffect(() => {
    if (counts) void import("@/lib/sports/stat-lines").then((m) => setStats(() => m)).catch(() => {});
  }, [counts]);
  const sports = useMemo<PointLines | null>(() => {
    if (!counts || !statsOf) return null;
    const rows = statsOf.statLines(facts.sport!, s.score);
    const fine = new Set(rows.filter((r) => r.fine).map((r) => r.id));
    return rows.length ? { rows: rows.map(({ id, of, says, v }) => ({ id, of, says, v, n: statsOf.linePoints(v) })), next: (x, dir) => statsOf.nextPoints({ v: x.v, fine: fine.has(x.id) }, dir), set: () => {} } : null;
  }, [counts, statsOf, facts.sport, s.score]);
  // Everything that scores, open under the six of them; and which six: the ones there were when it was opened, each where it was whatever its number's put to.
  const [every, setEvery] = useState(false);
  const [six] = useState(() => (worth ? mostOf(worth).map((x) => x.id) : null));
  // What a tap on one moved on another: it's lit for a moment, so nothing changes unseen.
  const [lit, setLit] = useState<Lit>({ n: 0, on: {} });
  const tap = (t: Tap) => {
    const next = tapped(C, b, t, pg);
    if (JSON.stringify([next.spec, next.run]) === JSON.stringify([b.spec, b.run])) return;
    const own = "set" in t ? `${t.set[0]}.${t.set[1]}` : null;
    const was = new Map(list.map((x) => [leverKey(x), JSON.stringify(x.c.value)]));
    const moved = leversOf(C, id, next.spec, pg).flatMap((x) => { const k = leverKey(x); return k !== own && was.has(k) && was.get(k) !== JSON.stringify(x.c.value) ? [k] : []; });
    if (moved.length) setLit(({ n }) => ({ n: n + 1, on: Object.fromEntries(moved.map((k) => [k, n + 1])) }));
    onTap(t, (x) => tapped(C, x, t, pg));
  };
  const part = { b, pg, open, tap, help, came };
  const whyIt = (x: LeverOf) => whyOf(leverKey(x), x.c.value ?? x.c.def, words, s);
  // What the whole of it is; where that's its one thing, already said by the picture, that.
  const about = help && one === null ? (whyPart(id, { spec: s, run: b.run, facts, words }) ?? (rest.filter((x) => !canPut(x) && said.includes(leverKey(x))).flatMap((x) => whyIt(x) ?? []).join(" ") || null)) : null;
  /** The sheet's title has said its name ("Captain", "The draft"): by itself in there, it needn't again. */
  const titled = (x: LeverOf) => partTitle(id, !!sport, words, s).toLowerCase().includes(sayOf(x.change, x.c, words, s).toLowerCase());
  const draw = (x: LeverOf, alone = false) => {
    const why = help ? whyIt(x) : null;
    const it = control(x, alone);
    return why ? <div key={leverKey(x)} className="border-t border-border first:border-t-0">{it}<Said className="-mt-1 px-3.5 pb-3.5">{why}</Said></div> : it;
  };
  const control = (x: LeverOf, alone: boolean) =>
    canPut(x) ? (
      <Lever key={leverKey(x)} alone={alone} s={s} pg={pg} change={x.change} c={x.c} held={heldTo(open, leverKey(x))} moved={lit.on[leverKey(x)] ?? 0} onSet={(v) => tap({ set: [x.change, x.c.id, v] })} />
    ) : (
      <Lever key={leverKey(x)} s={s} pg={pg} change={x.change} c={x.c} fixed onSet={() => {}} />
    );
  // (A show has no waivers to take out: its swaps are a number, and nobody replaced is one of its ways.)
  const takes = id === "people" || (id === "out" && !sport) ? [] : takesOut(id, s).filter((x) => isOpen(open, x));
  const bank = !!s.score?.bank;
  const page1 = one === null;
  const levers = page1 && can.length > 0 && <Levers className={worth && sport ? "mb-2" : ownWays ? "mt-2" : ""}>{can.map((x) => draw(x, can.length === 1 && !ownWays && titled(x)))}</Levers>;
  return (
    <div data-board-sheet={id} className="flex flex-col">
      {about && <Said className="mb-3">{about}</Said>}
      {asks && (!bank || !page1) && <Questions {...part} at={one} onAt={onOne} />}
      {id === "people" && <WhosIn {...part} />}
      {drawn && (
        <div className="mb-2 overflow-hidden rounded-[4px] bg-background/45">
          {cell.whole ? (
            <Whole c={cell} se={se} fixed />
          ) : (
            <span className="flex min-h-[104px] flex-col items-center justify-center gap-2 px-3 py-3 text-center">
              {/* (As wide as its cell on the block, for one with a line across it.) */}
              <span className="flex w-[168px] items-center justify-center"><Small d={cell.draw} /></span>
              <b className="text-row font-bold leading-tight">{cell.name}</b>
            </span>
          )}
        </div>
      )}
      {ways && <Ways {...part} />}
      {outs && <Outs {...part} facts={facts} />}
      {dues && <Due {...part} airs={airs} />}
      {longs && <Long {...part} se={se} facts={facts} />}
      {stats && <Stats rows={stats} />}
      {worth && sport && levers}
      {worth && sets && <Sets s={sets} onOwn={() => setEvery(true)} />}
      {worth && <Worth things={mostOf(sport ? worth : { ...worth, six: worth.six ?? six ?? undefined })} all={worth.all} onAll={onAllPoints} rest={facts.table} each={sports ? { ...sports, set: (key, n) => tap({ set: ["stats", "points", statsOf!.lineTap(key, n)] }) } : lines} open={every} onOpen={setEvery} />}
      {!(worth && sport) && levers}
      {asks && bank && page1 && <div className="mt-2"><Questions {...part} at={one} onAt={onOne} /></div>}
      {takes.length > 0 && <TakeOut onClick={() => (tap({ take: takes }), onClose())} />}
      {page1 && also}
      {page1 && (set.length > 0 || (worth && !sets && !sport && worth.name)) && (
        <AlreadySet>
          {worth && !sets && !sport && worth.name && <Frame data="points"><Label fixed>Scoring</Label><b className="max-w-[58%] flex-none text-right text-row font-bold">{worth.name}</b></Frame>}
          {set.map((x) => draw(x))}
        </AlreadySet>
      )}
    </div>
  );
}
