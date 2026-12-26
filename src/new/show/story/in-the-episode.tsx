"use client";

// Who's in an episode of a story, on its page (docs/PLAN-story-games.md, "What a story keeps of its people"): the characters its write-up names, large, each a tap from everything that's been
// told of them. Under what happened to any of them, and in place of everybody's night: nobody's counted in a story. Nothing here on an episode with no words yet.
import { useEveryStat, useStoryCounts } from "../../data";
import type { SeasonStats } from "@/lib/server/season-stats";
import type { Ctx } from "../record/pieces";
import { Character } from "./characters";
import { CountWall } from "./count";

export function InTheEpisode({ ctx, d, onOpen }: { ctx: Ctx; d: SeasonStats; onOpen: (name: string) => void }) {
  const every = useEveryStat(ctx.seasonId, ctx.couchId).data;
  const told = (every?.story?.told ?? []).filter((t) => t.ep === ctx.ep);
  const names = [...new Set(told.flatMap((t) => t.who.map((i) => every!.people[i]?.name)))];
  const people = names.flatMap((n) => d.cast.find((c) => c.name === n) ?? []);
  const there = d.cast.filter((c) => c.out === null || c.out >= ctx.ep);
  const wall = !ctx.show.readOnly && <Counting seasonId={ctx.seasonId} couchId={ctx.couchId} ep={ctx.ep} people={there} />;
  if (!people.length) return wall || null;
  return (
    <>
    <section data-in-the-episode={ctx.ep} className="px-4 pb-6 pt-6">
      <h2 className="type-section mb-3">{`${ctx.show.words.people} in it`}</h2>
      <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">
        {people.map((c) => (
          <Character key={c.name} c={{ ...c, out: c.out !== null && c.out <= ctx.ep ? c.out : null }} onOpen={() => onOpen(c.name)} />
        ))}
      </div>
    </section>
    {wall}
    </>
  );
}

/** What you saw them do, to count from memory: the wall you'd have tapped while you watched. */
function Counting(p: { seasonId: string; couchId: string | null; ep: number; people: { name: string; first: string; photo: string | null }[] }) {
  const { data } = useStoryCounts(p.seasonId, p.couchId);
  if (!data?.watch.length) return null;
  return (
    <section data-counting={p.ep} className="px-4 pb-6 pt-4">
      <h2 className="type-section mb-3">What did you see?</h2>
      <CountWall {...p} />
    </section>
  );
}
