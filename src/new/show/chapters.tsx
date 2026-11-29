"use client";

import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { epName } from "@/lib/game/show-words";
import { NavLink } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";

// Tonight as marked chapters (docs/PLAN-tonight-e.md; the mock .impeccable/mocks/tonight-split, frames e-*; decisions.md 2026-11-28
// "Tonight is E"). Each part of the page is headed by the timeline's own mark for it: the episode up next outlined (ringed red while
// it's on), the one you last watched filled, the season so far the timeline's solid run. The order never changes by situation.

/** A chapter's mark, as the header's timeline draws that episode. */
export function Mark({ kind, n, live = false, span }: { kind: "next" | "you" | "run"; n?: number; live?: boolean; span?: string }) {
  if (kind === "run") {
    return (
      <span data-mark="run" aria-hidden className="relative block w-[46px] flex-none pt-3">
        <svg width="46" height="32" viewBox="0 0 46 32" className="block overflow-visible">
          <line x1="4" x2="42" y1="6" y2="6" className="stroke-input" strokeWidth="2" />
          <line x1="4" x2="42" y1="6" y2="6" className="nd-runbar stroke-foreground" strokeWidth="3" />
          <line x1="4" x2="4" y1="1" y2="11" className="stroke-edge" strokeWidth="1.5" />
          <line x1="42" x2="42" y1="1" y2="11" className="stroke-edge" strokeWidth="1.5" />
          <text x="23" y="28" textAnchor="middle" className="fill-muted-foreground font-extrabold [font-stretch:62%]" fontSize="13">
            {span}
          </text>
        </svg>
      </span>
    );
  }
  return (
    <span
      data-mark={kind}
      data-mark-live={live || undefined}
      aria-hidden
      className={`nd-ep-mark type-num relative grid size-[46px] flex-none place-items-center rounded-[7px] text-[25px] font-extrabold leading-none [font-stretch:62%] ${
        kind === "you" ? "bg-foreground text-background" : `border-[2.5px] ${live ? "nd-ep-mark-live border-live" : "border-foreground"} text-foreground`
      }`}
    >
      {n}
    </span>
  );
}

/** When an episode aired, for a chapter's heading: "aired Wed, Nov 19". */
function airedOn(at: string | null | undefined): string | null {
  if (!at) return null;
  return `aired ${new Date(at).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric" })}`;
}

/**
 * You last watched · Episode N: a darker chapter whose heading pins while you're in it (the filled mark, the episode, when it aired;
 * it opens the episode's page). Everything in it looks back; what you can do lives above it.
 */
export function PastChapter({ show, n, children }: { show: ShowData; n: number; children: ReactNode }) {
  const seasonId = show.header!.seasonId;
  const e = show.episodes?.episodes.find((x) => x.number === n);
  const aired = airedOn(e?.airAt);
  return (
    <section data-chapter="past" id="tonight-past" className="mt-[34px] bg-panel-menu pb-7 shadow-[inset_0_16px_20px_-16px_rgba(0,0,0,.85)]">
      <NavLink
        href={`${paths.show(seasonId, "episodes")}?page=ep${n}`}
        data-chapter-head={n}
        className="nd-chapter-head sticky top-[var(--nd-top,0px)] z-20 flex items-center gap-[13px] border-b border-border bg-panel-menu px-4 pb-3.5 pt-4"
      >
        <Mark kind="you" n={n} />
        <span className="min-w-0">
          <span className="block text-[12.5px] font-bold uppercase tracking-[.08em] text-muted-foreground">You last watched</span>
          <span className="type-caption mt-[5px] block text-[30px] leading-none">{epName({ ...show.words, ep: show.words.episode }, n, "tag")}</span>
        </span>
        {aired && <span className="ml-auto self-end whitespace-nowrap pb-[3px] text-[13px] text-muted-foreground">{aired}</span>}
        <ChevronRight className={`size-4 flex-none text-muted-foreground ${aired ? "" : "ml-auto"}`} aria-hidden />
      </NavLink>
      {children}
    </section>
  );
}
