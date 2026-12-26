"use client";

import { useState, type ReactNode } from "react";
import type { NightRow } from "../lib/sports/call-points";
import type { Me } from "./keep";
import { calledOf } from "./me";
import { Pet } from "./pet";

/** Everyone's points: you by the name you gave, the computers by theirs with a robot at their corner. `moved`: places since the last one settled;
 *  `who`: a tap on somebody has what they've said. */
export function Table({ rows, me, room = false, notes, moved, who }: { rows: NightRow[]; me: Me | null; /** People, not computers. */ room?: boolean; /** Said beside a name: gone, left, or only watching. */ notes?: ReadonlyMap<string, string>; moved?: ReadonlyMap<string, number>; who?: (id: string) => ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  const at = rows.findIndex((r) => r.you);
  const over = rows.slice(0, Math.max(0, at)).reverse().find((r) => r.place != null && rows[at].place != null && r.bank! > rows[at].bank!);
  return (
    <ol className="-mx-4" data-table={rows.length}>
      {rows.map((r) => {
        const by = moved?.get(r.who) ?? 0;
        const tap = !!who && r.of > 0;
        const line = (
          <>
            <span className="type-num w-5 flex-none text-num-row text-muted-foreground">{r.place ?? ""}</span>
            <span className={notes?.has(r.who) ? "opacity-45 grayscale" : ""}>
              <Pet id={r.who} size={26} />
            </span>
            <b className={`type-row min-w-0 flex-1 truncate ${r.you ? "font-extrabold" : ""}`}>
              {r.you ? calledOf(me) : r.name}
              <span className="type-small ml-2 font-normal text-muted-foreground max-[359px]:hidden">{r.you ? "you" : room ? notes?.get(r.who) : "bot"}</span>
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
          <li key={r.who} data-row={r.name} className={r.you ? "chosen" : ""}>
            {tap ? (
              <button type="button" aria-expanded={open === r.who} onClick={() => setOpen(open === r.who ? null : r.who)} className={`nd-press focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${row}`}>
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
  );
}
