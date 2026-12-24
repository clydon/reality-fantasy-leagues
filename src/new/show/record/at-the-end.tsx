"use client";

// Everybody who was there when a season nobody wins ended (Below Deck's crew; docs/design-round/every-show.md, 2): how many, said once over their faces
// as Tonight says it, each face its person's own night. Nobody's crowned and nobody's out, so there's no plate and no tag.
import { endsOf } from "@/lib/game/finished";
import { FitName } from "../../ui/fit-line";
import type { Moment } from "./moments";
import { Pic, type Ctx } from "./pieces";

export function AtTheEnd({ mo, ctx, onFace }: { mo: Moment; ctx: Ctx; onFace: (name: string) => void }) {
  const people = mo.units.flatMap((u) => u.people);
  const yours = new Set((ctx.night?.yours ?? []).map(([name]) => name));
  return (
    <section data-at-the-end={people.length} className="px-4 pb-2 pt-2">
      <h2 className="type-section mb-3">{endsOf(people.map((name) => ({ name, knocked: false, place: null, finish: "end" as const, method: mo.label })))[0].said}</h2>
      <div className="grid grid-cols-5 gap-x-2 gap-y-2.5">
        {people.map((name) => (
          <button key={name} type="button" aria-label={`${name}${yours.has(name) ? ", yours" : ""}. Their night`} onClick={() => onFace(name)} className="nd-press min-w-0 self-start text-left">
            <span className="relative block aspect-square w-full">
              <Pic name={name} ctx={ctx} className="!absolute inset-0 size-full" />
              {yours.has(name) && <i data-yours aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-white shadow-[0_2px_4px_rgba(0,0,0,.6)]" />}
            </span>
            <span className="mt-1 block text-badge font-semibold leading-tight">
              <FitName px={11}>{ctx.call(name)}</FitName>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
