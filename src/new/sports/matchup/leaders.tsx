"use client";

import type { Leader, LeaderRow } from "../../data";
import { Face } from "../../show/parts";

// Each side's leaders, facing (docs/design-round/matchup-research.md: ESPN's Game Leaders and Season Leaders, theScore's Top Performers):
// a category a row, away's player on the left and home's on the right, each their face, surname and number, and their line. The
// season's going into a game, the game's once it's begun; a result while the game's held, so never drawn then.

function Player({ p, right }: { p: Leader | null; right?: boolean }) {
  if (!p) return <span className={`text-detail text-muted-foreground ${right ? "text-right" : ""}`}>–</span>;
  return (
    <span data-leader={p.id} className={`flex min-w-0 items-start gap-2 ${right ? "flex-row-reverse text-right" : ""}`}>
      <Face src={p.photo} name={p.name} className="size-10 flex-none rounded-[3px] bg-secondary object-cover object-top text-[15px]" />
      <span className="min-w-0">
        <b className="block truncate text-body-small font-semibold">
          {p.name}
          {p.jersey ? <span className="type-num ml-1 font-normal text-muted-foreground tabular-nums">#{p.jersey}</span> : null}
        </b>
        <b className="type-num block text-[19px] leading-tight tabular-nums">{p.stat}</b>
        {p.line && <span className="block truncate text-detail tabular-nums text-muted-foreground">{p.line}</span>}
      </span>
    </span>
  );
}

export function Leaders({ rows }: { rows: LeaderRow[] }) {
  return (
    <div data-leaders className="divide-y divide-border">
      {rows.map((r) => (
        <div key={r.key} data-leaders-row={r.key} className="py-2.5">
          <p className="mb-1.5 text-center text-detail text-muted-foreground">{r.label}</p>
          <div className="grid grid-cols-2 gap-3">
            <Player p={r.sides[0]} />
            <Player p={r.sides[1]} right />
          </div>
        </div>
      ))}
    </div>
  );
}
