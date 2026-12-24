"use client";

// What happened, in words, right under an episode's title (docs/design-round/looks-show.md, 2): its line, then the write-up, three lines of it
// and the rest where it stands. An episode with none says so in the words everything still on its way does (show/coming.tsx).
import { useState } from "react";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import { NoRecap } from "../coming";
import { writeUpOf } from "../tonight/words";
import type { Ctx } from "./pieces";

/** About four lines at 390. */
const ROOM = 170;
/** A write-up's opening: as many whole sentences as there's room for, never cut off in the middle of one ("eight votes against h…"). */
export function opening(all: string): string {
  if (all.length <= ROOM) return all;
  // (Not after "Mr." or "vs.": no sentence ends there.)
  const ends = [...all.matchAll(/[.!?]["”’)]*(?=\s+["“‘(]?[A-Z0-9])/g)].filter((x) => !/\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs|No)$/.test(all.slice(0, x.index))).map((x) => x.index + x[0].length);
  const whole = ends.filter((n) => n <= ROOM).at(-1) ?? ends[0];
  return whole ? all.slice(0, whole) : all;
}

export function WhatHappened({ ctx, e, ask }: { ctx: Ctx; e: EpisodeRow; /** Somebody here may look it up. */ ask: boolean }) {
  const [more, setMore] = useState(false);
  const out = (e.out ?? []).map((c) => c.name);
  const { sentence } = writeUpOf(e, out, "", out.map(ctx.call));
  if (!e.summary) return ask ? <div className="px-4 pb-5"><NoRecap n={e.number} /></div> : null;
  const first = opening(e.summary);
  const long = first.length < e.summary.length;
  return (
    <section data-what-happened data-episode-story={more || !long || undefined} aria-label="What happened" className="px-4 pb-3">
      {sentence && <p className="type-head mb-1.5 [text-wrap:balance]">{sentence}</p>}
      <p className={`type-body leading-[1.5] text-foreground/90 ${more || !long ? "pb-2" : ""}`}>{more ? e.summary : first}</p>
      {long && (
        <button type="button" data-foot-story aria-expanded={more} onClick={() => setMore(!more)} className="nd-press type-row -ml-1 h-11 px-1 underline decoration-1 underline-offset-4">
          {more ? "Show less" : "Read it all"}
        </button>
      )}
    </section>
  );
}
