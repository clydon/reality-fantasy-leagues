"use client";

import type { ReactNode } from "react";
import { TwoWay } from "../stats/stats-table";
import { FoldButton, JustNow } from "./fold";

// The live views' cast card, opened (docs/PLAN-watch-along-split.md W3): one shell for a show's watch along and a sport's live view,
// pinned first in the top's fold stack. Its header says who's in it in the show's own words with a count ("Castaways 12 still in";
// "Players At your Q2 2:19"), the switch between its two sides (a show's Faces · Stats, a sport's Status · Stats), and the chevron
// that folds it back (to the show's rail of faces, or the sport's Players line). Each view fills the two sides; the Stats side is the
// stats table's calm top (stat-table.tsx `calm`, or the sport's in live-players.tsx).

export type CastSide = "faces" | "stats";

export function CastShell({
  title,
  count,
  side,
  first,
  onSide,
  onFold,
  just = false,
  children,
  data,
}: {
  title: string;
  /** Beside the title, small: "12 still in", "At your Q2 2:19". */
  count?: string | null;
  side: CastSide;
  /** The first side's word: "Faces" on a show, "Status" on sports. */
  first: string;
  onSide: (s: CastSide) => void;
  /** Null in a sheet, which has its name and its way out. */
  onFold: (() => void) | null;
  /** It opened itself on a change (someone went home): "Just now". */
  just?: boolean;
  children: ReactNode;
  data?: Record<string, string | undefined>;
}) {
  return (
    <section {...data} data-cast-card={side} aria-label={title} className={onFold ? "rounded-[12px] bg-card px-4 pb-4 pt-3" : ""}>
      <header className="flex min-h-10 items-center gap-2">
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          {onFold && <b className="truncate text-body">{title}</b>}
          {/* It opened itself: "Just now" says why, in the count's place (the header has room for one). */}
          {just ? (
            <JustNow />
          ) : count ? (
            <span data-cast-count className="min-w-0 truncate text-detail text-muted-foreground">
              {count}
            </span>
          ) : null}
        </span>
        <span className="w-[118px] flex-none">
          <TwoWay
            small
            value={side}
            label={`${title}: ${first} or Stats`}
            data="cast-side"
            options={[
              { id: "faces" as CastSide, label: first },
              { id: "stats" as CastSide, label: "Stats" },
            ]}
            onPick={onSide}
          />
        </span>
        {onFold && <FoldButton onFold={onFold} label={title} />}
      </header>
      {children}
    </section>
  );
}
