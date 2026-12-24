"use client";

import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Pictogram } from "../gallery-bold/icons";

// Start a game, how long first (docs/design-round/league-games-spec.md, 5 and 6): tonight, this week or all season, the same three words What's on is kept
// under; what that covers now; then what can be played for that long, a line each. It's handed everything: which lengths there are, what each covers and
// where a line goes.

/** Something to start. */
export interface StartKind {
  id: string;
  /** Its picture (couch/gallery-bold/icons.tsx). */
  icon: string;
  name: ReactNode;
  /** What you do in it, in a few words. */
  line: ReactNode;
  onPick: () => void;
}
export interface StartLength {
  key: string;
  /** "Tonight", "This week", "All season". */
  label: string;
  /** What that is now: the game it's on, the week, from when to when. */
  covers: ReactNode;
  /** Another one to play on. */
  onChange?: () => void;
  kinds: StartKind[];
}

const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";

/** One thing to start. */
export function StartLine({ k }: { k: StartKind }) {
  return (
    <button type="button" data-start-kind={k.id} onClick={k.onPick} className={`nd-press flex min-h-[64px] w-full items-center gap-3 border-t border-border px-3 py-2 text-left first:border-t-0 ${FOCUS}`}>
      <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-foreground/[0.08]">
        <Pictogram id={k.icon} className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="type-row block text-pretty">{k.name}</b>
        <span className="mt-0.5 block text-pretty text-detail text-muted-foreground">{k.line}</span>
      </span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** A line's least height: a length with fewer to start keeps the room of the one with the most, so How long never moves from under a finger. */
const ROW = 64;
/** `every`: the way to everything else there is. One length alone needs no tabs. */
export function StartByLength({ lengths, at, onAt, every }: { lengths: StartLength[]; at: string; onAt: (key: string) => void; every?: { label: string; onOpen: () => void } }) {
  const l = lengths.find((x) => x.key === at) ?? lengths[0];
  if (!l) return null;
  return (
    <div data-start-by-length={l.key} className="pb-3">
      {lengths.length > 1 && (
        <div role="tablist" aria-label="How long" className="mb-3 flex rounded-[3px] bg-background p-[3px]">
          {lengths.map((x) => (
            <button key={x.key} type="button" role="tab" data-length={x.key} aria-selected={x === l} onClick={() => onAt(x.key)} className={`nd-press h-11 min-w-0 flex-1 truncate rounded-[2px] px-1 text-row font-bold ${FOCUS} ${x === l ? "chosen" : "text-muted-foreground"}`}>
              {x.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex min-h-12 items-center gap-2.5" data-covers={l.key}>
        <span className="type-row flex min-w-0 flex-1 items-center gap-2.5 font-bold">{l.covers}</span>
        {l.onChange && (
          <button type="button" data-start-another onClick={l.onChange} className="nd-press flex h-11 flex-none items-center text-body-small font-bold underline underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-foreground">
            Change
          </button>
        )}
      </div>
      <div style={{ minHeight: Math.max(...lengths.map((x) => x.kinds.length)) * ROW + (every ? 52 : 0) }}>
        <div className="mt-2 overflow-hidden rounded-[4px] bg-secondary">
          {l.kinds.map((k) => (
            <StartLine key={k.id} k={k} />
          ))}
        </div>
        {every && (
          <button type="button" data-start-every onClick={every.onOpen} className="nd-press mt-1 flex min-h-12 w-full items-center justify-between gap-2 px-3 text-left text-row font-semibold text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
            {every.label}
            <ChevronRight className="size-4 flex-none" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
