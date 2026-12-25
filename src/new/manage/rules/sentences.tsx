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
      {r.before && (r.answer ? `${r.before} ` : r.before)}
      {r.change ? <Answer open={open}>{r.answer}</Answer> : r.answer}
      {/* (A full stop left standing after the raised piece says nothing.) */}
      {r.after && !(r.change && r.after === ".") && (/^[.,?]/.test(r.after) ? r.after : ` ${r.after}`)}
    </>
  );
}

/** The rows: each sentence that can change on its own, and those that can't, run together where they stand side by side. */
function rowsOf(rules: Rule[]): (Rule | Rule[])[] {
  const rows: (Rule | Rule[])[] = [];
  for (const r of rules) {
    const last = rows.at(-1);
    if (r.change || r.href) rows.push(r);
    else if (Array.isArray(last)) last.push(r);
    else rows.push([r]);
  }
  return rows;
}

const Usually = ({ r }: { r: Rule }) => (r.usually ? <small className="type-small mt-0.5 block text-muted-foreground">Usually {r.usually}</small> : null);

export function Sentences({ rules, open, onOpen, foot, from }: { rules: Rule[]; open: string | null; onOpen: (id: string | null) => void; /** The last row: the way to every setting. */ foot?: ReactNode; /** A game that's going: when a change counts from ("Episode 8"). */ from?: string | null }) {
  const row = "w-full border-border px-3.5 text-left";
  return (
    <div data-sentences={rules.length} className="overflow-hidden rounded-[6px] bg-card">
      {rowsOf(rules).map((r) => {
        if (Array.isArray(r))
          return (
            <div key={r[0].id} data-rule={r.map((x) => x.id).join(" ")} className="border-t border-border first:border-t-0">
              <div className={`flex flex-col gap-1.5 py-3 ${row}`}>
                {r.map((x) => (
                  <p key={x.id}>
                    <span className={`${TEXT} leading-[1.35]`}>
                      <Said r={x} />
                    </span>
                    <Usually r={x} />
                  </p>
                ))}
              </div>
            </div>
          );
        const on = open === r.id;
        return (
          <div key={r.id} data-rule={r.id} data-can={r.change ? "yes" : undefined} className="border-t border-border first:border-t-0">
            {r.change ? (
              <button type="button" aria-expanded={on} onClick={() => onOpen(on ? null : r.id)} className={`nd-press block min-h-[56px] py-1.5 ${row} ${FOCUS}`}>
                <span className={`${TEXT} leading-[1.7]`}>
                  <Said r={r} open={on} />
                </span>
                <Usually r={r} />
              </button>
            ) : (
              <NavLink href={r.href!} className={`nd-press flex min-h-[52px] items-center gap-3 py-3 ${row} ${FOCUS}`}>
                <span className={`${TEXT} min-w-0 flex-1 leading-[1.4]`}>
                  <Said r={r} />
                </span>
                <ChevronRight className="-mr-1 size-[18px] flex-none text-muted-foreground" aria-hidden />
              </NavLink>
            )}
            {on && r.change && (
              <div data-rule-open={r.id} className="nd-unfold px-3.5 pb-3.5 pt-0.5">
                {r.change}
                {from && <p className="type-small pt-2 text-muted-foreground">Counts from {from}. Nothing already played changes.</p>}
              </div>
            )}
          </div>
        );
      })}
      {foot && <div className="border-t border-border">{foot}</div>}
    </div>
  );
}
