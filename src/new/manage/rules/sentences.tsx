"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink } from "../../nav";

// A game in sentences (docs/design-round/replacements-spec.md; the user, 2026-12-24: "easily understood by Grandma but data lover has the levers"). Read down
// it's the whole game, said the way you'd say it handing somebody the phone. What can be changed is a raised piece of the sentence, a thumb tall, with the
// turned-down mark every choice in the app wears; the whole row is its button. What can't is only words: no reason, no grey, nothing that looks tapped out.

export interface Rule {
  id: string;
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
    <span data-answer className={`mx-[1px] inline-block max-w-full rounded-[4px] py-[7px] pl-2.5 pr-2 align-middle font-bold leading-[1.3] outline-1 -outline-offset-1 outline-edge ${open ? "bg-foreground/[0.14]" : "bg-secondary"}`}>
      {children}
      <ChevronDown className={`-mt-0.5 ml-1 inline-block size-[18px] align-middle text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
    </span>
  );
}

function Said({ r, open }: { r: Rule; open?: boolean }) {
  return (
    <>
      {r.before && <>{r.before} </>}
      {r.change ? <Answer open={open}>{r.answer}</Answer> : r.answer}
      {r.after && (/^[.,?]/.test(r.after) ? r.after : <> {r.after}</>)}
    </>
  );
}

export function Sentences({ rules, open, onOpen, foot }: { rules: Rule[]; open: string | null; onOpen: (id: string | null) => void; /** The last row: the way to every setting. */ foot?: ReactNode }) {
  return (
    <div data-sentences={rules.length} className="overflow-hidden rounded-[6px] bg-card">
      {rules.map((r) => {
        const on = open === r.id;
        const usually = r.usually ? <small className="type-small mt-0.5 block text-muted-foreground">Usually {r.usually}</small> : null;
        const row = "w-full border-border px-3.5 text-left";
        return (
          <div key={r.id} data-rule={r.id} data-can={r.change ? "yes" : undefined} className="border-t border-border first:border-t-0">
            {r.change ? (
              <button type="button" aria-expanded={on} onClick={() => onOpen(on ? null : r.id)} className={`nd-press block min-h-[56px] py-1.5 ${row} ${FOCUS}`}>
                <span className={`${TEXT} leading-[1.7]`}>
                  <Said r={r} open={on} />
                </span>
                {usually}
              </button>
            ) : r.href ? (
              <NavLink href={r.href} className={`nd-press flex min-h-[52px] items-center gap-3 py-3 ${row} ${FOCUS}`}>
                <span className={`${TEXT} min-w-0 flex-1 leading-[1.4]`}>
                  <Said r={r} />
                </span>
                <ChevronRight className="-mr-1 size-[18px] flex-none text-muted-foreground" aria-hidden />
              </NavLink>
            ) : (
              <p className={`py-3 ${row}`}>
                <span className={`${TEXT} leading-[1.4]`}>
                  <Said r={r} />
                </span>
                {usually}
              </p>
            )}
            {on && r.change && (
              <div data-rule-open={r.id} className="nd-unfold px-3.5 pb-3.5 pt-0.5">
                {r.change}
              </div>
            )}
          </div>
        );
      })}
      {foot && <div className="border-t border-border">{foot}</div>}
    </div>
  );
}
