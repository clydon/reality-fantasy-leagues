"use client";

// How the two in a question compare, once it's answered (the user, 2026-12-27: "once the answer is revealed we should expand some relevant stats for the two compared"): what was
// asked, large, and what goes with it, each a number either side of its name with a bar out to each from the middle. The longer bar's the better one, in his team's color. The numbers
// are trivia.ts comparedOf's; opening it, and what gives way for it, is quiz.tsx's.
import { ChevronRight } from "lucide-react";
import { teamField } from "../../new/sports/team-field";
import type { Compared } from "./trivia";

const [LEAD, ROW, FOOT] = [50, 31, 44];
export const heightOfCompare = (rows: number) => LEAD + ROW * (rows - 1) + FOOT;
/** How many of them there's room for, the one that was asked always. */
export const fitOf = (space: number) => Math.max(1, 1 + Math.floor((space - LEAD - FOOT) / ROW));

/** A team's color as a bar; one that's black or grey (the Raiders) is near white, or his would look like the other's. */
const barOf = (c: string | null | undefined) => {
  const hex = c?.replace("#", "") ?? "";
  const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(...rgb) - Math.min(...rgb) >= 24 ? teamField(hex, "lit") : "#dfe4ee";
};

export interface NextUp {
  /** You're one of those it's waiting for, and whether you've tapped. */
  may: boolean;
  done: boolean;
  /** How many have, and of how many. */
  in: number;
  of: number;
  onNext: () => void;
}
export function Compare({ rows, colours, next }: { rows: Compared[]; /** The two teams', ESPN's. */ colours: (string | null | undefined)[]; next: NextUp }) {
  return (
    <div data-compare={rows.length} className="overflow-hidden bg-[#0b1018]/95 px-3" style={{ height: heightOfCompare(rows.length) }}>
      <dl>
        {rows.map((r, i) => {
          const most = Math.max(...r.v, 0.001);
          return (
            <div key={r.name} data-stat={r.name} className={`grid grid-cols-[62px_minmax(0,1fr)_62px] items-center gap-2 ${i ? "border-t border-white/12" : ""}`} style={{ height: i ? ROW : LEAD }}>
              <dt className={`col-start-2 row-start-1 min-w-0 ${i ? "" : "pt-0.5"}`}>
                <span className={`block truncate text-center leading-none ${i ? "text-detail font-semibold text-white/90" : "text-body font-bold"}`}>{r.name}</span>
                <span aria-hidden className={`flex gap-[3px] ${i ? "mt-[5px]" : "mt-2"}`}>
                  {r.v.map((v, k) => (
                    <span key={k} className={`flex min-w-0 flex-1 bg-white/10 ${k ? "" : "justify-end"} ${i ? "h-[5px]" : "h-2.5"}`}>
                      <i className="gl-grow block h-full" style={{ width: `${(v / most) * 100}%`, background: r.better === k || r.better == null ? barOf(colours[k]) : "rgba(255,255,255,.34)", transformOrigin: k ? "0 0" : "100% 0", animationDelay: `${220 + i * 90}ms` }} />
                    </span>
                  ))}
                </span>
              </dt>
              {r.n.map((n, k) => (
                <dd key={k} className={`type-num row-start-1 whitespace-nowrap leading-none ${k ? "col-start-3" : "col-start-1 text-right"} ${i ? "gl-17" : "gl-26"} ${r.better === k || r.better == null ? "" : "text-white/65"}`}>
                  {n}
                </dd>
              ))}
            </div>
          );
        })}
      </dl>
      <div className="flex items-center justify-center" style={{ height: FOOT }}>
        {next.may && (
          <button type="button" data-next={`${next.in} of ${next.of}`} disabled={next.done} onClick={next.onNext} className="nd-press relative flex h-9 items-center gap-1 rounded-full bg-white/[.16] pl-4 pr-3 text-body-small font-bold after:absolute after:-inset-x-3 after:-inset-y-1.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-white disabled:bg-white/[.07] disabled:pr-4">
            {next.done ? (
              `${next.in} of ${next.of} ready`
            ) : (
              <>
                Next
                <ChevronRight className="size-4" strokeWidth={3} aria-hidden />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
