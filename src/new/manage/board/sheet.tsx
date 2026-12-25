"use client";

// A part of a game, opened (docs/design-round/game-board-shape.md): its picture, what changes it, what's set for good, and the rest of it under "Advanced" at the foot. Everything the
// catalogue knows comes with this file, so it's fetched once somebody's on a game's settings and never before (part-sheet.tsx).
//
// It's handed a game and knows nothing else of it: whose it is, what of it can change (`open`) and what a tap does (`onTap`) are all whoever draws it's to say. So a game that's running,
// one that isn't made yet and the lab's all open the same sheets.
import { useMemo, useState, type ReactNode } from "react";
import * as C from "@/lib/game/start-gallery/index.js";
import { cellsOf, type BoardFacts, type BoardSeason, type CellId } from "@/lib/game/game-board";
import { inSight, leverKey, leversOf, OPENS, PICTURED, TAKES_OUT, unusual, type LeverOf } from "@/lib/game/game-levers";
import { heldTo, isOpen, tapped, type BoardState, type Open, type Tap } from "@/lib/game/game-taps";
import { Sheet } from "../../ui/sheet";
import { Small, Whole } from "./block";
import { AlreadySet, Levers, Toggle } from "./controls";
import { Lever, Rest, useAdvanced } from "./levers";
import { Due, Long, Outs, Questions, TakeOut, Ways, WhosIn } from "./sheets";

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
  /** One of its questions, open already. */
  at?: number | "add" | null;
}
type Lit = { n: number; on: Record<string, number> };

export function PartSheet({ onClose, at = null, ...p }: PartProps) {
  const [one, setOne] = useState<number | "add" | null>(at);
  const title = one === "add" ? "Another question" : one !== null ? "This question" : p.id === "asks" && p.b.spec.score?.bank ? "The chips" : OPENS[p.id].title;
  return (
    <Sheet open done onOpenChange={(o) => !o && onClose()} title={title} subtitle={p.sub} back={one !== null ? { label: "Back", onClick: () => setOne(null) } : undefined}>
      <PartBody {...p} one={one} onOne={setOne} onClose={onClose} />
    </Sheet>
  );
}

export function PartBody({ id, b, se, facts, page, open, airs = null, onTap, onClose, also, one, onOne }: Omit<PartProps, "sub" | "at"> & { one: number | "add" | null; onOne: (to: number | "add" | null) => void }) {
  const s = b.spec;
  const pg = useMemo(() => C.pageFacts(page, {}), [page]);
  const list = useMemo(() => leversOf(C, id, s, pg), [id, s, pg]);
  const sport = !!facts.sport;
  const cell = id === "people" ? null : cellsOf(s, se, facts).find((c) => c.id === id);
  const canPut = (x: LeverOf) => isOpen(open, leverKey(x));
  // Its own ways, where they can change: each drawn, so its picture isn't needed over them.
  const ways = id === "win" && isOpen(open, "win");
  const outs = id === "out" && !sport && isOpen(open, "out");
  const dues = id === "due" && ((!sport && isOpen(open, "pace")) || isOpen(open, "lock"));
  const longs = id === "season" && (isOpen(open, "span.to") || isOpen(open, "span.from"));
  const asks = id === "asks";
  const hides = id === "team" && b.run.hidden !== null && isOpen(open, "hidden");
  const ownWays = ways || outs || dues || longs;
  const still = !list.some(canPut) && !ownWays && !hides;
  const drawn = !!cell && !asks && (still || ["team", "pick", "season", "stages"].includes(id));

  // Its main few in sight, and the rest at its foot. What the picture over them says already isn't one of them.
  const { main, more } = inSight(list.filter((x) => canPut(x) || !(drawn && cell && PICTURED[cell.draw.as]?.includes(leverKey(x)))));
  const inside = (ways ? OPENS.win.changes : outs ? ["replacements", "refill"] : id === "people" ? main.filter(canPut).map((x) => x.change) : []) as string[];
  const can = main.filter((x) => canPut(x) && !inside.includes(x.change));
  const set = main.filter((x) => !canPut(x) && !inside.includes(x.change));
  const [advanced, setAdvanced] = useAdvanced(id, more.some(unusual));

  // What a tap on one moved on another: it's lit for a moment, so nothing changes unseen.
  const [lit, setLit] = useState<Lit>({ n: 0, on: {} });
  const tap = (t: Tap) => {
    const next = tapped(C, b, t, pg);
    if (JSON.stringify([next.spec, next.run]) === JSON.stringify([b.spec, b.run])) return;
    const own = "set" in t ? `${t.set[0]}.${t.set[1]}` : null;
    const was = new Map(list.map((x) => [leverKey(x), JSON.stringify(x.c.value)]));
    const moved = leversOf(C, id, next.spec, pg).flatMap((x) => { const k = leverKey(x); return k !== own && was.has(k) && was.get(k) !== JSON.stringify(x.c.value) ? [k] : []; });
    if (moved.length) setLit(({ n }) => ({ n: n + 1, on: Object.fromEntries(moved.map((k) => [k, n + 1])) }));
    if (more.some((x) => moved.includes(leverKey(x)))) setAdvanced(true);
    onTap(t, (x) => tapped(C, x, t, pg));
  };
  const part = { b, pg, open, tap, hid: new Set(more.map(leverKey)) };
  const draw = (x: LeverOf, alone = false) =>
    canPut(x) ? (
      <Lever key={leverKey(x)} alone={alone} s={s} pg={pg} change={x.change} c={x.c} held={heldTo(open, leverKey(x))} moved={lit.on[leverKey(x)] ?? 0} onSet={(v) => tap({ set: [x.change, x.c.id, v] })} />
    ) : (
      <Lever key={leverKey(x)} s={s} pg={pg} change={x.change} c={x.c} fixed onSet={() => {}} />
    );
  const takes = id === "people" ? [] : (TAKES_OUT[id] ?? []).filter((x) => isOpen(open, x));
  const bank = !!s.score?.bank;
  const page1 = one === null;
  return (
    <div data-board-sheet={id} className="flex flex-col">
      {asks && (!bank || !page1) && <Questions {...part} at={one} onAt={onOne} />}
      {id === "people" && <WhosIn {...part} />}
      {drawn && (
        <div className="mb-2 overflow-hidden rounded-[4px] bg-background/45">
          {cell.whole ? (
            <Whole c={cell} se={se} fixed />
          ) : (
            <span className="flex min-h-[104px] flex-col items-center justify-center gap-2 px-3 py-3 text-center">
              <span className="flex items-center justify-center"><Small d={cell.draw} /></span>
              <b className="text-row font-bold leading-tight">{cell.name}</b>
            </span>
          )}
        </div>
      )}
      {ways && <Ways {...part} />}
      {outs && <Outs {...part} facts={facts} />}
      {dues && <Due {...part} airs={airs} />}
      {longs && <Long {...part} se={se} facts={facts} />}
      {page1 && (can.length > 0 || hides) && (
        <Levers className={ownWays ? "mt-2" : ""}>
          {can.map((x) => draw(x, can.length === 1 && !ownWays && !hides))}
          {hides && <Toggle data="hidden" on={!!b.run.hidden} name="Lineups hidden" onClick={() => tap({ run: ["hidden", !b.run.hidden] })} />}
        </Levers>
      )}
      {asks && bank && page1 && <div className="mt-2"><Questions {...part} at={one} onAt={onOne} /></div>}
      {takes.length > 0 && <TakeOut onClick={() => (tap({ take: takes }), onClose())} />}
      {page1 && also}
      {page1 && set.length > 0 && <AlreadySet>{set.map((x) => draw(x))}</AlreadySet>}
      {page1 && <Rest list={more} open={advanced} onOpen={setAdvanced} draw={(x) => draw(x)} />}
    </div>
  );
}
