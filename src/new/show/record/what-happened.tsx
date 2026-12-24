"use client";

// What happened, in words, right under an episode's title (docs/design-round/looks-show.md, 2): its line, then the write-up, three lines of it
// and the rest where it stands. An episode with none says so in the words everything still on its way does (show/coming.tsx).
import { useState } from "react";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import { NoRecap } from "../coming";
import { writeUpOf } from "../tonight/words";
import type { Ctx } from "./pieces";

/** About three lines at 390: longer than this has something folded. */
const SHORT = 130;

export function WhatHappened({ ctx, e, ask }: { ctx: Ctx; e: EpisodeRow; /** Somebody here may look it up. */ ask: boolean }) {
  const [more, setMore] = useState(false);
  const out = (e.out ?? []).map((c) => c.name);
  const { sentence } = writeUpOf(e, out, "", out.map(ctx.call));
  if (!e.summary) return ask ? <div className="px-4 pb-5"><NoRecap n={e.number} /></div> : null;
  const long = e.summary.length > SHORT;
  return (
    <section data-what-happened data-episode-story={more || !long || undefined} aria-label="What happened" className="px-4 pb-3">
      {sentence && <p className="type-head mb-1.5 [text-wrap:balance]">{sentence}</p>}
      <p className={`type-body leading-[1.5] text-foreground/90 ${more || !long ? "pb-2" : "line-clamp-3"}`}>{e.summary}</p>
      {long && (
        <button type="button" data-foot-story aria-expanded={more} onClick={() => setMore(!more)} className="nd-press type-row -ml-1 h-11 px-1 underline decoration-1 underline-offset-4">
          {more ? "Show less" : "Read it all"}
        </button>
      )}
    </section>
  );
}
