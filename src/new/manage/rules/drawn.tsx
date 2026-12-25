"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

// The rival to the sentences (docs/design-round/replacements-shape.md, B): a week of the game as pictures, each opened by touching it. Drawn for the round's
// choice, not for building beside the other.

export interface Drawing {
  id: string;
  picture: ReactNode;
  words: string;
  change?: ReactNode;
}

export function DrawnRules({ list, open, onOpen, foot }: { list: Drawing[]; open: string | null; onOpen: (id: string | null) => void; foot?: ReactNode }) {
  return (
    <div data-drawn={list.length} className="overflow-hidden rounded-[6px] bg-card">
      {list.map((d) => {
        const on = open === d.id;
        const body = (
          <>
            <span className="min-w-0 flex-1">
              <span className="flex min-h-[44px] items-center">{d.picture}</span>
              <b className="type-row mt-1.5 block">{d.words}</b>
            </span>
            {d.change && <ChevronDown className={`-mr-1 size-[18px] flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${on ? "rotate-180" : ""}`} aria-hidden />}
          </>
        );
        return (
          <div key={d.id} data-drawing={d.id} className="border-t border-border first:border-t-0">
            {d.change ? (
              <button type="button" aria-expanded={on} onClick={() => onOpen(on ? null : d.id)} className="nd-press flex w-full items-center gap-3 px-3.5 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
                {body}
              </button>
            ) : (
              <div className="flex w-full items-center gap-3 px-3.5 py-3">{body}</div>
            )}
            {on && d.change && <div className="nd-unfold px-3.5 pb-3.5">{d.change}</div>}
          </div>
        );
      })}
      {foot && <div className="border-t border-border">{foot}</div>}
    </div>
  );
}
