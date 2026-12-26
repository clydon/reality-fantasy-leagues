"use client";

// Advanced, at the foot of a game's settings (docs/design-round/game-board-shape.md; the user, 2026-12-25: "Everything the engine can control", then "i like them compact as they are, but if you
// tap it could expand to a control"): one closed line, and open, every thing this game has set that isn't in one of the block's sheets, a compact row each. A row opens its control under itself,
// one at a time; on or off is a switch on the row. What isn't as it came is white, and the closed line says how many. What people's picks have settled is said, and doesn't open. Each of these
// lives here and nowhere else.
//
// What's in it is read off the game (game-levers.ts advancedOf), so it brings the catalogue, and comes with the sheets (part-sheet.tsx). It's handed the game and what a tap does, as they are.
import { useMemo, useState, type ReactNode } from "react";
import { ChevronDown, Undo2 } from "lucide-react";
import * as C from "@/lib/game/start-gallery/index.js";
import type { PageFacts } from "@/lib/game/start-gallery/index.js";
import { cellsOf, type BoardFacts, type BoardSeason } from "@/lib/game/game-board";
import { advancedOf, type AdvancedRow } from "@/lib/game/game-levers";
import { heldTo, tapped, type BoardState, type Edge, type Open, type Tap } from "@/lib/game/game-taps";
import { whyOf } from "@/lib/game/game-why";
import { startOf } from "@/lib/game/spans";
import { Switch } from "../../settings/controls";
import { AdvancedLine } from "./advanced-line";
import { Parts, Picks } from "./controls";
import { useBoard } from "./kit";
import { Lever } from "./levers";
import { useFacts } from "./use-facts";
import { Ask, Said } from "./why";

export interface AdvancedProps {
  b: BoardState;
  se: BoardSeason;
  facts: BoardFacts;
  page: Parameters<typeof C.pageFacts>[0];
  open: Open;
  /** How this game came, where that isn't the catalogue's own default ("waivers.hours": 12): what "changed" and "Reset to default" go by. */
  usual?: Readonly<Record<string, unknown>>;
  /** Some taps, and what they do to a game: a row's one, or everything put back at once. */
  onTap: (taps: { t: Tap; to: (was: BoardState) => BoardState }[]) => void;
  /** It stands open, and which row in it does. */
  start?: boolean;
  one?: string | null;
  /** That row's question mark has been tapped. */
  asked?: boolean;
}
const cap = (w: string) => (w ? w[0].toUpperCase() + w.slice(1) : w);

export function Advanced({ b, se, facts, page, open, usual = {}, onTap, start = false, one = null, asked = false }: AdvancedProps): ReactNode {
  const { words } = useBoard();
  const [shown, setShown] = useState(start || !!one);
  const [at, setAt] = useState(one);
  // The mark's open for the row that is: the next one opened starts without it.
  const [why, setWhy] = useState(asked);
  const go = (key: string | null) => (setAt(key), setWhy(false));
  const pg = useFacts(page, se, b, facts.sport);
  const groups = useMemo(() => advancedOf(C, { spec: b.spec, run: b.run, open, pg, cells: cellsOf(b.spec, se, facts), words, usual }), [b.spec, b.run, open, pg, se, facts, words, usual]);
  const rows = groups.flatMap((g) => g.rows);
  if (!rows.length) return null;
  const changed = rows.filter((r) => r.changed);
  const put = (taps: Tap[]) => onTap(taps.map((t) => ({ t, to: (x) => tapped(C, x, t, pg) })));
  const back = (r: AdvancedRow): Tap => (r.lever ? { set: [r.lever.change, r.lever.c.id, r.came] } : { run: ["hidden", false] });
  return (
    <AdvancedLine n={rows.length} changed={changed.length} open={shown} onOpen={() => setShown(!shown)}>
      {groups.map((g) => (
        <div key={g.name} className="bg-card pb-1.5 pt-3">
          <h3 className="type-label px-3.5 pb-1.5 text-muted-foreground">{g.name}</h3>
          {g.rows.map((r) => <Row key={r.key} r={r} up={at === r.key} onUp={() => go(at === r.key ? null : r.key)} why={why} onWhy={() => setWhy(!why)} b={b} pg={pg} se={se} facts={facts} open={open} put={(t) => put([t])} />)}
        </div>
      ))}
      {changed.length > 0 && (
        <button type="button" data-advanced-reset onClick={() => (put(changed.map(back)), go(null))} className="nd-press flex min-h-12 items-center justify-center gap-2 bg-card text-row font-bold text-muted-foreground">
          <Undo2 className="size-4" strokeWidth={2.75} aria-hidden />
          Reset to default
        </button>
      )}
    </AdvancedLine>
  );
}

/** `ask`: it's one of a question's own, by the question's place (sheets.tsx). */
export function Row({ r, up, onUp, why, onWhy, b, pg, se, facts, open, put, ask = null }: { r: AdvancedRow; up: boolean; onUp: () => void; why: boolean; onWhy: () => void; b: BoardState; pg: PageFacts; se?: BoardSeason; facts?: BoardFacts; open: Open; put: (t: Tap) => void; ask?: number | null }) {
  const { words } = useBoard();
  const own = heldTo(open, r.key);
  // (A switch that can only be as it is has nothing to press.)
  const stuck = useMemo(() => r.can && r.lever?.c.kind === "switch" && !own && !(ask !== null ? C.reachOfQuestion(b.spec, ask, r.lever.c.id, pg) : C.reachOf(b.spec, r.lever.change, r.lever.c.id, pg)), [r, own, ask, b.spec, pg]);
  const row = "flex min-h-11 w-full items-center gap-3 px-3.5 py-1.5 text-left";
  const name = <b className="min-w-0 flex-1 text-row font-semibold leading-tight">{r.name}</b>;
  const said = `max-w-[54%] text-right text-row leading-tight ${r.changed ? "font-bold" : "font-semibold text-muted-foreground"}`;
  // Settled: how it is, and nothing to open.
  if (!r.can || stuck) return <div data-advanced-row={r.key} data-settled className={`${row} text-muted-foreground`}>{name}<span className={said}>{r.value}</span></div>;
  const change = r.lever ? (v: unknown): Tap => (ask !== null ? { ask: [ask, r.lever!.c.id, v] } : { set: [r.lever!.change, r.lever!.c.id, v] }) : null;
  const says = whyOf(r.key, r.lever ? (r.lever.c.value ?? r.lever.c.def) : null, words);
  const lit = up ? "bg-foreground/[.06] shadow-[inset_0_2px_0_#fff]" : "";
  // On or off has nothing to open but what it means: its name says that, its switch does it.
  if (r.key === "hidden" || r.lever?.c.kind === "switch") {
    const on = r.lever ? !!(r.lever.c.value ?? r.lever.c.def) : !!b.run.hidden;
    return (
      <div data-advanced-row={r.key} className={lit}>
        <div className="flex min-h-11 items-center gap-3 pl-3.5 pr-1">
          {says ? <button type="button" data-advanced-name aria-expanded={up} onClick={onUp} className="nd-press min-h-11 min-w-0 flex-1 text-left text-row font-semibold leading-tight">{r.name}</button> : name}
          <button type="button" role="switch" aria-checked={on} aria-label={r.name} onClick={() => put(change ? change(!on) : { run: ["hidden", !on] })} className="nd-press grid min-h-11 flex-none place-items-center px-2.5">
            <span className="flex origin-right scale-[.86]"><Switch on={on} /></span>
          </button>
        </div>
        {up && says && <Said className="px-3.5 pb-3">{says}</Said>}
      </div>
    );
  }
  return (
    <div data-advanced-row={r.key} className={lit}>
      <div className="relative">
        <button type="button" aria-expanded={up} onClick={onUp} className={`nd-press ${row}`}>
          <span className="flex min-w-0 flex-1 items-center gap-1 text-row font-semibold leading-tight">{r.name}{up && says && <span aria-hidden className="w-9 flex-none" />}</span>
          <span className={said}>{r.value}</span>
          <ChevronDown className={`-ml-1.5 size-4 flex-none text-muted-foreground transition-transform ${up ? "rotate-180" : ""}`} strokeWidth={2.75} aria-hidden />
        </button>
        {/* (Beside its name, over the row that's a button itself: one can't be inside the other.) */}
        {up && says && (
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
            <span aria-hidden className="invisible text-row font-semibold leading-tight">{r.name}</span>
            <span className="pointer-events-auto"><Ask about={r.name} on={why} onClick={onWhy} /></span>
          </span>
        )}
      </div>
      {up && (
        <div data-advanced-control className="board-in px-3.5 pb-3.5 pt-1">
          {why && says && <Said className="pb-3">{says}</Said>}
          {r.lever ? <Lever bare s={b.spec} pg={pg} change={r.lever.change} c={r.lever.c} held={own} question={ask} onSet={(v) => put(change!(v))} /> : se && facts ? <Starts b={b} se={se} facts={facts} open={open} part={words.part} put={put} /> : null}
        </div>
      )}
    </div>
  );
}

/** Where it starts: an episode still to come, or with a stage of the season. */
function Starts({ b, se, facts, open, part, put }: { b: BoardState; se: BoardSeason; facts: BoardFacts; open: Open; part: string; put: (t: Tap) => void }) {
  const held = heldTo(open, "span.from")?.only as Edge[] | undefined;
  const from = b.spec.span?.from;
  const at = typeof from === "object" && from ? null : startOf(b.spec);
  const stages = (held ?? []).filter((x): x is { phase: string } => !!x && typeof x === "object");
  const can = (n: number) => (held ? held.includes(n) : n >= se.next);
  return (
    <div data-lever="span.from">
      <Parts name={`First ${part}`} total={se.total} can={can} on={at === null ? [] : [at]} onPick={(n) => n !== at && put({ span: { from: n } })} />
      {stages.length > 0 && (
        <div className="mt-1.5">
          <Picks name="Or with a stage" cols={Math.min(3, Math.max(2, stages.length))} on={typeof from === "object" && from ? from.phase : undefined} onPick={(v) => put({ span: { from: { phase: v } } })} options={stages.map((x) => ({ v: x.phase, says: cap(`at ${facts.phases?.[x.phase] ?? "a later stage"}`) }))} />
        </div>
      )}
    </div>
  );
}
