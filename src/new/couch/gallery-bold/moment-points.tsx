"use client";

import { useState } from "react";
import { Check, ChevronDown, Minus, Plus } from "lucide-react";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { PageFacts, Spec } from "@/lib/game/start-gallery/index.js";
import { MOMENT_POINTS } from "@/lib/game/moment-points.js";
import { toast } from "../../ui/toast";
import { FOCUS } from "./parts";
import { Group, PartLabel } from "./setup";

// What scores, on Start a game's Scoring (docs/design-round/first-card-shape.md, the data lover): every moment this season's research
// answers, with what it's worth in this game, best first and the setbacks after; − and + change one (the rulebook's own value said once
// it's been moved), and in a game of only some moments each has a tick, so which ones count is chosen, not the first three. The values
// are the catalog's ("What's worth points": start-gallery's `shows`), written to the spec's score.points and score.only.

type GM = typeof GalleryModule;
interface Row {
  id: string;
  label: string;
  points: number;
  rule: number;
}

const pts = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n * 100) / 100)}`;
const SHOWN = 6;

/** Every moment with its points here and in the rulebook, best first. */
export function momentRows(gm: GM, spec: Spec, pg: PageFacts): Row[] {
  const change = gm.CHANGES.find((c) => c.id === "shows") as unknown as { controls: { read: (s: Spec, pg: PageFacts) => Record<string, number>; optionsFor: (pg: PageFacts, s: Spec) => [string, string, number][] }[] } | undefined;
  const k = change?.controls[0];
  if (!k) return [];
  const now = k.read(spec, pg);
  return k
    .optionsFor(pg, spec)
    .map(([id, label, rule]) => ({ id, label, points: now[id] ?? rule, rule }))
    .sort((a, b) => b.points - a.points);
}

/** A game's scoring in a few words, for the setup's row: "18 moments, +3 to −2", "3 of 18 moments, +3 to +1". */
export function momentsLine(gm: GM, spec: Spec, pg: PageFacts): string | null {
  const all = momentRows(gm, spec, pg);
  const only = (spec.score as { only?: string[] } | undefined)?.only;
  const rows = all.filter((r) => (Array.isArray(only) ? only.includes(r.id) : true) && r.points !== 0);
  if (!rows.length) return null;
  const top = rows[0].points;
  const low = rows[rows.length - 1].points;
  const n = Array.isArray(only) ? `${rows.length} of ${all.length} moments` : `${rows.length} ${rows.length === 1 ? "moment" : "moments"}`;
  return `${n}, ${top === low ? pts(top) : `${pts(top)} to ${pts(low)}`}`;
}

export function MomentPoints({ gm, spec, pg, onSpec }: { gm: GM; spec: Spec; pg: PageFacts; onSpec: (s: Spec) => void }) {
  // The order as it was when the page opened: a row never jumps from under the finger that's changing it.
  const [order] = useState(() => momentRows(gm, spec, pg).map((r) => r.id));
  const [all, setAll] = useState(false);
  const rows = momentRows(gm, spec, pg);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const list = [...order.filter((id) => byId.has(id)), ...rows.filter((r) => !order.includes(r.id)).map((r) => r.id)].map((id) => byId.get(id)!);
  const only = (spec.score as { only?: string[] } | undefined)?.only;
  const some = Array.isArray(only);
  if (!list.length) return null;
  const set = (id: string, points: number) => onSpec(gm.setControl(spec, "shows", "points", { id, points }, pg));
  const tick = (r: Row) => {
    const has = only!.includes(r.id);
    if (has && only!.length === 1) return toast.quiet("One moment has to count");
    onSpec({ ...spec, score: { ...spec.score, only: has ? only!.filter((x) => x !== r.id) : list.filter((x) => only!.includes(x.id) || x.id === r.id).map((x) => x.id) } } as Spec);
  };
  // Choosing which count, the whole list is what's being chosen from.
  const shown = all || some || list.length <= SHOWN + 1 ? list : list.slice(0, SHOWN);
  const { step, limit } = MOMENT_POINTS;
  return (
    <section data-moment-points={list.length} className="mt-[22px]">
      <PartLabel aside={some ? `${only!.length} of ${list.length} count` : undefined}>{some ? "Which moments count" : "What each moment scores"}</PartLabel>
      <Group data="moment-points">
        {shown.map((r) => {
          const off = some && !only!.includes(r.id);
          const words = (
            <span className="min-w-0 flex-1 py-2">
              <b className={`block text-row font-semibold leading-snug ${off ? "text-muted-foreground" : ""}`}>{r.label}</b>
              {r.points !== r.rule && <small className="block text-detail text-muted-foreground">The show&rsquo;s is {pts(r.rule)}</small>}
            </span>
          );
          return (
            <div key={r.id} data-moment={r.id} data-points={r.points} data-off={off ? "" : undefined} className="flex min-h-[56px] items-center gap-2 pl-3.5 pr-1.5">
              {some ? (
                <button type="button" role="checkbox" aria-checked={!off} aria-label={r.label} onClick={() => tick(r)} className={`nd-press flex min-w-0 flex-1 items-center gap-3 text-left ${FOCUS}`}>
                  <span aria-hidden className={`grid size-6 flex-none place-items-center rounded-[4px] ${off ? "outline-[1.5px] -outline-offset-[1.5px] outline-edge" : "bg-foreground/[0.16] outline-[1.5px] -outline-offset-[1.5px] outline-foreground"}`}>
                    {!off && <Check className="size-4" strokeWidth={3} />}
                  </span>
                  {words}
                </button>
              ) : (
                words
              )}
              {off ? (
                <b className="type-num flex-none pr-3 text-num text-muted-foreground">{pts(r.points)}</b>
              ) : (
                <span className="flex flex-none items-center">
                  <button type="button" aria-label={`Lower: ${r.label}`} disabled={r.points - step < -limit} onClick={() => set(r.id, r.points - step)} className={`nd-press grid size-11 place-items-center text-muted-foreground disabled:opacity-35 ${FOCUS}`}>
                    <Minus className="size-4" aria-hidden />
                  </button>
                  <b aria-live="polite" className={`type-num min-w-[38px] text-center text-num ${r.points < 0 ? "text-muted-foreground" : ""}`}>
                    {pts(r.points)}
                  </b>
                  <button type="button" aria-label={`Raise: ${r.label}`} disabled={r.points + step > limit} onClick={() => set(r.id, r.points + step)} className={`nd-press grid size-11 place-items-center text-muted-foreground disabled:opacity-35 ${FOCUS}`}>
                    <Plus className="size-4" aria-hidden />
                  </button>
                </span>
              )}
            </div>
          );
        })}
        {shown.length < list.length && (
          <button type="button" data-moment-points-all onClick={() => setAll(true)} className={`nd-press flex min-h-12 w-full items-center gap-1 px-3.5 text-body-small font-semibold text-muted-foreground ${FOCUS}`}>
            All {list.length} moments
            <ChevronDown className="size-4" aria-hidden />
          </button>
        )}
      </Group>
    </section>
  );
}
