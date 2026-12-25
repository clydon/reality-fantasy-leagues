"use client";

import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { FitLine } from "../../ui/fit-line";
import { HeldCount, type DoingCell } from "./how-were-doing";
import { Seat } from "./seat";

// Everybody's, on one sheet (docs/design-round/league-games-spec.md, 5, "One sheet"): each of you over a column of your own, you first, and a line for
// each thing you all said something about. It's handed its lines whole; the name on a line keeps its room and the columns share what's left, and past
// four of you they slide under it.

export interface SheetHead {
  id: string;
  /** "You" is yours. */
  name: string;
  you?: boolean;
  /** Their number, and what's under it ("of 15", "picked", "not yet"). None: what's under them doesn't add up to one (a show's games), and `under` is a few
   *  words of their own. */
  count?: DoingCell;
  under?: string;
  /** A tap on them: you and them. */
  onOpen?: () => void;
}
export interface SheetLine {
  key: string;
  /** Said once over the lines it's true of ("Sunday, December 20"). */
  over?: string | null;
  label: ReactNode;
  /** One a head, in their order. */
  cells: ReactNode[];
}

/** The column the names stand in: enough for the longest of them whole, and a score. On the narrowest phone four columns close up before it does. */
const NAME = 158;
const CELL = 52;

/** `mark`: there's room by a name for the mark that says it opens. */
function Head({ h, mark }: { h: SheetHead; mark: boolean }) {
  const c = h.count;
  const inside = (
    <>
      <Seat id={h.id} name={h.name} you={h.you} size={34} />
      <span className={`mt-1.5 flex max-w-full items-center text-detail @max-[340px]:text-badge ${h.you ? "font-extrabold" : "font-semibold"}`}>
        {/* Never cut: a long one steps down. */}
        <span className="min-w-0 whitespace-nowrap">
          <FitLine least={9} sizes={[13, 12, 11]}>
            {h.name}
          </FitLine>
        </span>
        {mark && h.onOpen && <ChevronRight className="-mr-1 size-3.5 flex-none text-muted-foreground @max-[340px]:hidden" aria-hidden />}
      </span>
      {c && (c.held ? <HeldCount className="mt-1.5 h-[22px] w-8" /> : c.n !== null ? <b className={`type-num mt-1.5 text-num-lead ${c.lit ? "" : "text-foreground/60"}`}>{c.n}</b> : <span className="mt-1.5 h-[22px]" aria-hidden />)}
      {c ? <span className="whitespace-nowrap text-badge leading-[1.5] text-muted-foreground">{h.under || " "}</span> : h.under && <span className="mt-0.5 text-balance text-center text-badge leading-tight text-muted-foreground">{h.under}</span>}
    </>
  );
  const cls = "flex w-(--cell) flex-none flex-col items-center pb-2.5 pt-3";
  return h.onOpen ? (
    <button type="button" data-sheet-head={h.id} aria-label={`You and ${h.name}`} onClick={h.onOpen} className={`nd-press ${cls} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground`}>
      {inside}
    </button>
  ) : (
    <span data-sheet-head={h.id} className={cls}>
      {inside}
    </span>
  );
}

/** `what`: what the numbers count, over the lines' names ("Picked right"). */
export function Everybodys({ what, heads, lines, data }: { what: string; heads: SheetHead[]; lines: SheetLine[]; data?: string }) {
  const n = heads.length;
  const slides = n > 4;
  const cell = slides ? `${CELL}px` : `clamp(36px, calc((100cqw - ${NAME}px) / ${Math.max(1, n)}), 72px)`;
  // Where the columns slide, the names stay put over them.
  const stay = `min-w-0 flex-1 ${slides ? "sticky left-0 z-[1] bg-card pl-3.5 pr-2" : "pr-2"}`;
  return (
    <div data-everybodys={data ?? n} className="@container overflow-hidden rounded-[4px] bg-card">
      <div className={slides ? "overflow-x-auto [scrollbar-width:none]" : ""}>
        <div style={{ ["--cell" as string]: cell, minWidth: slides ? NAME + n * CELL + 14 : undefined }} className={slides ? "pr-3.5" : "px-3.5"}>
          <div className="flex items-stretch">
            <span className={`flex items-end pb-2.5 text-detail font-semibold text-muted-foreground ${stay}`} style={slides ? { minWidth: NAME } : undefined}>
              {what}
            </span>
            {heads.map((h) => (
              <Head key={h.id} h={h} mark={n < 4} />
            ))}
          </div>
          {lines.map((l, i) => (
            <div key={l.key} data-sheet-line={l.key}>
              {l.over && l.over !== lines[i - 1]?.over && (
                <p className="border-t border-border pt-4 pb-1">
                  <span className={`type-label text-muted-foreground ${slides ? "sticky left-0 inline-block pl-3.5" : ""}`}>{l.over}</span>
                </p>
              )}
              <div className="flex min-h-[58px] items-stretch border-t border-border">
                <span className={`flex items-center py-1.5 ${stay}`} style={slides ? { minWidth: NAME } : undefined}>
                  {l.label}
                </span>
                {l.cells.map((c, j) => (
                  <span key={heads[j]?.id ?? j} className="relative z-0 grid w-(--cell) flex-none place-items-center">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
