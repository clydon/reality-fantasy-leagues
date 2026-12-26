"use client";

import { useState, type ReactNode } from "react";
import type { NightRow } from "../lib/sports/call-points";
import { isBot } from "./computers";
import type { Me } from "./keep";
import { calledOf } from "./me";
import { Pet } from "./pet";

/** Past this many it's the front of it, and you with whoever's either side of you: the rest are a tap away, and what's under it isn't ninety rows down. */
const LONG = 12;
const FRONT = 5;
/** Which rows of a long table are shown, in order. */
export const frontOf = (n: number, you: number): number[] => [...new Set([...Array(FRONT).keys(), you - 1, you, you + 1])].filter((i) => i >= 0 && i < n).sort((a, b) => a - b);
/** Everyone's points: you by the name you gave, the computers by theirs, each its own robot. `moved`: places since the last one settled;
 *  `who`: a tap on somebody has what they've said. */
export function Table({ rows, me, room = false, notes, moved, who, onOne }: { /** A tap on somebody is their own card, in a room, and not a drawer of the table's. */ onOne?: (id: string) => void; rows: NightRow[]; me: Me | null; /** People, not computers. */ room?: boolean; /** Said beside a name: gone, left, or only watching. */ notes?: ReadonlyMap<string, string>; moved?: ReadonlyMap<string, number>; who?: (id: string) => ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  const [whole, setWhole] = useState(false);
  const at = rows.findIndex((r) => r.you);
  const front = rows.length > LONG && !whole ? frontOf(rows.length, at) : null;
  const over = rows.slice(0, Math.max(0, at)).reverse().find((r) => r.place != null && rows[at].place != null && r.bank! > rows[at].bank!);
  return (
    <>
      <ol className="-mx-4" data-table={rows.length}>
        {(front ?? [...rows.keys()]).map((i, k) => {
          const r = rows[i];
          const skipped = !!front && k > 0 && front[k - 1] !== i - 1;
          const by = moved?.get(r.who) ?? 0;
          const tap = !!onOne || (!!who && r.of > 0);
          const line = (
            <>
              <span className={`type-num flex-none text-num-row text-muted-foreground ${rows.length > 99 ? "w-7" : "w-5"}`}>{r.place ?? ""}</span>
              <span className={notes?.has(r.who) ? "opacity-45 grayscale" : ""}>
                <Pet id={r.who} size={26} />
              </span>
              <b className={`type-row min-w-0 flex-1 truncate ${r.you ? "font-extrabold" : ""}`}>
                {r.you ? calledOf(me) : r.name}
                <span className="type-small ml-2 font-normal text-muted-foreground max-[359px]:hidden">{r.you ? "you" : isBot(r.who) ? "bot" : notes?.get(r.who)}</span>
                {by !== 0 && (
                  <span data-moved={by} className="type-small ml-2 whitespace-nowrap font-semibold text-muted-foreground" aria-label={`${by > 0 ? "up" : "down"} ${Math.abs(by)}`}>
                    {by > 0 ? "↑" : "↓"}
                    {Math.abs(by)}
                  </span>
                )}
              </b>
              <small className="type-small flex-none tabular-nums text-muted-foreground">{r.of ? `${r.right} of ${r.of} right` : ""}</small>
              <b className={`type-num gl-22 w-11 flex-none text-right leading-none ${r.place === 1 || r.you ? "" : "text-muted-foreground"}`}>{notes?.get(r.who) === "removed" ? "" : r.bank}</b>
            </>
          );
          const row = "flex min-h-11 w-full items-center gap-3 px-4 text-left";
          return (
            <li key={r.who} data-row={r.name} className={`${r.you ? "chosen" : ""} ${skipped ? "mt-3" : ""}`}>
              {tap ? (
                <button type="button" {...(onOne ? { "aria-haspopup": "dialog" as const, onClick: () => onOne(r.who) } : { "aria-expanded": open === r.who, onClick: () => setOpen(open === r.who ? null : r.who) })} className={`nd-press focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${row}`}>
                  {line}
                </button>
              ) : (
                <span className={row}>{line}</span>
              )}
              {r.you && over && (
                <span data-gap={over.bank! - r.bank!} className="type-small block pb-2.5 pl-[73px] pr-4 text-muted-foreground">
                  {over.bank! - r.bank!} behind {over.name}
                </span>
              )}
              {open === r.who && who && <div className="pb-2.5 pl-[73px] pr-4">{who(r.who)}</div>}
            </li>
          );
        })}
      </ol>
      {front && (
        <button type="button" data-whole-table onClick={() => setWhole(true)} className="nd-press mt-2 h-11 w-full rounded-[3px] bg-background text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground">
          All {rows.length}
        </button>
      )}
    </>
  );
}
