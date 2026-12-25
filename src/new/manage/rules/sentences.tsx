"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink } from "../../nav";

// A game in sentences (docs/design-round/replacements-spec.md; the user, 2026-12-24: "easily understood by Grandma but data lover has the levers"). Read down
// it's the whole game, said the way you'd say it handing somebody the phone, each sentence with its own picture (marks.tsx) where a settings row has its icon.
// What can be changed is a raised piece of the sentence, with the turned-down mark every choice in the app wears; the whole row is its button. What can't is only
// words: no reason, no grey, nothing that looks tapped out. Every piece finishes its sentence as a statement ("you pick someone new"), never as an order: an
// order in a box read as a button that does it (the cold read).

export interface Rule {
  id: string;
  /** Its picture. */
  mark?: ReactNode;
  before?: string;
  /** The part that's this game's own. */
  answer: string;
  after?: string;
  /** How such a game is usually set, where this one isn't. */
  usually?: string | null;
  /** What opens under it. None: it's only a sentence. */
  change?: ReactNode;
  /** Its own page. */
  href?: string;
}

const TEXT = "type-head block text-pretty font-normal";
const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";

/** The raised piece: what's this game's own, and can be another. */
export function Answer({ children, open }: { children: string; open?: boolean }) {
  // Whole on one line where it fits; on a narrow phone, or with large text, its words wrap inside it and the mark stays at the end of the last.
  return (
    <span data-answer className={`mx-[1px] inline-block max-w-full rounded-[4px] py-[7px] pl-2.5 pr-2 align-middle font-bold leading-[1.3] ${open ? "bg-foreground/[0.2]" : "bg-foreground/[0.1]"}`}>
      {children}
      <ChevronDown className={`-mt-0.5 ml-1 inline-block size-[18px] align-middle text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
    </span>
  );
}

function Said({ r, open }: { r: Rule; open?: boolean }) {
  return (
    <>
      {r.before && (r.answer ? `${r.before} ` : r.before)}
      {r.change ? <Answer open={open}>{r.answer}</Answer> : r.answer}
      {/* (A full stop left standing after the raised piece says nothing.) */}
      {r.after && !(r.change && r.after === ".") && (/^[.,?]/.test(r.after) ? r.after : ` ${r.after}`)}
    </>
  );
}

const Usually = ({ r }: { r: Rule }) => (r.usually ? <small className="type-small mt-0.5 block text-muted-foreground">Usually {r.usually}</small> : null);

export function Sentences({ rules, open, onOpen, foot, from }: { rules: Rule[]; open: string | null; onOpen: (id: string | null) => void; /** The last row: the way to every setting. */ foot?: ReactNode; /** A game that's going: when a change counts from ("Episode 8"). */ from?: string | null }) {
  // Nothing here to change (over, or somebody else's): the same sentences with no lines between them, a page to read.
  const still = !rules.some((r) => r.change);
  const row = `flex w-full items-center gap-3 px-3.5 text-left ${still ? "py-[7px]" : "py-2"}`;
  return (
    <div data-sentences={rules.length} data-still={still || undefined} className={`overflow-hidden rounded-[6px] bg-card ${still ? "pt-1.5" : ""}`}>
      {rules.map((r) => {
        const on = open === r.id;
        const words = (
          <span className="min-w-0 flex-1">
            <span className={`${TEXT} ${r.change ? "leading-[1.7]" : "leading-[1.35]"}`}>
              <Said r={r} open={on} />
            </span>
            <Usually r={r} />
          </span>
        );
        return (
          <div key={r.id} data-rule={r.id} data-can={r.change ? "yes" : undefined} className={still ? "" : "border-t border-border first:border-t-0"}>
            {r.change ? (
              <button type="button" aria-expanded={on} onClick={() => onOpen(on ? null : r.id)} className={`nd-press min-h-[60px] ${row} ${FOCUS}`}>
                {r.mark}
                {words}
              </button>
            ) : r.href ? (
              <NavLink href={r.href} className={`nd-press min-h-[58px] ${row} ${FOCUS}`}>
                {r.mark}
                {words}
                <ChevronRight className="-mr-1 size-[18px] flex-none text-muted-foreground" aria-hidden />
              </NavLink>
            ) : (
              <p className={`min-h-[58px] ${row}`}>
                {r.mark}
                {words}
              </p>
            )}
            {on && r.change && (
              <div data-rule-open={r.id} className="nd-unfold px-3.5 pb-3.5 pt-0.5">
                {r.change}
                {from && <p className="type-small pt-2 text-muted-foreground">Counts from {from}. What’s been played stays as it was.</p>}
              </div>
            )}
          </div>
        );
      })}
      {foot && <div className={`border-t border-border ${still ? "mt-1.5" : ""}`}>{foot}</div>}
    </div>
  );
}
