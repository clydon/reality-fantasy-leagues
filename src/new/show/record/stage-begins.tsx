"use client";

// The episode a stage of the season begins with (docs/design-round/every-show.md, 9; season-stats.ts turns): its name and the rulebook's sentence on how
// it plays, right under the night's story, with whoever's with whom from now on. A season of pairs shows them as pairs, a tile each; a merge, or teams
// made again, as the lines they always were.
import type { Turn } from "@/lib/server/season-stats";
import { arePairs } from "@/lib/game/pairs";
import { PairTile } from "../pair-tile";
import type { Moment } from "./moments";
import { Line, type Ctx } from "./pieces";

export function StageBegins({ turn, moved, ctx, onOpen, onFace }: { turn: Turn; moved: Moment[]; ctx: Ctx; onOpen: (mo: Moment) => void; onFace: (name: string) => void }) {
  const groups = moved.map((mo) => ({ mo, name: mo.type.replace(/^group:/, ""), people: mo.units.flatMap((u) => u.people) }));
  const yours = new Set((ctx.night?.yours ?? []).map(([name]) => name));
  return (
    <section data-stage-begins={turn.label} className="px-4 pb-6 pt-1">
      <p className="type-label text-muted-foreground">New stage</p>
      <h2 className="type-section mt-0.5">{turn.label}</h2>
      {turn.about && <p className="type-body mt-1 leading-[1.5] text-foreground/90">{turn.about}</p>}
      {arePairs(groups) ? (
        <div data-pairs={groups.length} className="mt-3 grid grid-cols-3 gap-x-2.5 gap-y-3">
          {groups
            .slice()
            .sort((a, b) => Number(b.people.some((n) => yours.has(n))) - Number(a.people.some((n) => yours.has(n))))
            .map((g) => (
              <PairTile key={g.name} px={12} onOpen={onFace} pair={{ name: g.name, people: g.people.map((n) => ({ name: n, first: ctx.call(n), photo: ctx.rec.photos[n] ?? null, yours: yours.has(n) })) }} />
            ))}
        </div>
      ) : (
        moved.length > 0 && <div className="mt-2">{moved.map((mo, i) => <Line key={mo.key} mo={mo} ctx={ctx} onOpen={() => onOpen(mo)} first={!i} />)}</div>
      )}
    </section>
  );
}
