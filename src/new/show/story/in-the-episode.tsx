"use client";

// Who's in an episode of a story, on its page (docs/PLAN-story-games.md, "What a story keeps of its people"): the characters its write-up names, large, each a tap from everything that's been
// told of them. Under what happened to any of them, and in place of everybody's night: nobody's counted in a story. Nothing here on an episode with no words yet.
import { useEveryStat } from "../../data";
import type { SeasonStats } from "@/lib/server/season-stats";
import type { Ctx } from "../record/pieces";
import { Character } from "./characters";

export function InTheEpisode({ ctx, d, onOpen }: { ctx: Ctx; d: SeasonStats; onOpen: (name: string) => void }) {
  const every = useEveryStat(ctx.seasonId, ctx.couchId).data;
  const told = (every?.story?.told ?? []).filter((t) => t.ep === ctx.ep);
  const names = [...new Set(told.flatMap((t) => t.who.map((i) => every!.people[i]?.name)))];
  const people = names.flatMap((n) => d.cast.find((c) => c.name === n) ?? []);
  if (!people.length) return null;
  return (
    <section data-in-the-episode={ctx.ep} className="px-4 pb-6 pt-6">
      <h2 className="type-section mb-3">{`${ctx.show.words.people} in it`}</h2>
      <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">
        {people.map((c) => (
          <Character key={c.name} c={{ ...c, out: c.out !== null && c.out <= ctx.ep ? c.out : null }} onOpen={() => onOpen(c.name)} />
        ))}
      </div>
    </section>
  );
}
