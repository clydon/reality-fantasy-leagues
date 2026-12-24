"use client";

import type { ReactNode } from "react";
import { ruledOut } from "@/lib/sports/ruled-out";
import type { Holder, LeagueRosters } from "@/lib/sports/roster-book";
import { shown, type TableCol, type TableRow } from "@/lib/stats/table";
import { Face } from "../show/parts";
import { Faces } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { RowTag } from "./stats-table";

// A player as a line, the one way a league's pages list one (docs/design-round/look-league-spec.md: the Players tab's leaders, whose he is, a search; a
// team's best): his face, his surname and number, his team, his position; hurt, with the letter his league uses; whose he is on the couch, as faces; and
// one number, large, whose words are at the head of the list, or under it where a list mixes kinds of player.

/** Hurt, as a fan knows it: "Out" in red once it keeps him out (or its own letters, IR), the league's letter while it might ("Q"). */
export function HurtTag({ hurt }: { hurt: { code: string; status: string } | null | undefined }) {
  if (!hurt) return null;
  return (
    <span role="img" aria-label={hurt.status} title={hurt.status} data-hurt={hurt.code} className={`type-kicker inline-grid h-[15px] flex-none place-items-center rounded-[2px] bg-secondary px-1 ${ruledOut(hurt.code) ? "text-live" : "text-foreground"}`}>
      {/^O(UT)?$/i.test(hurt.code) ? "Out" : hurt.code}
    </span>
  );
}

/** Whose he is, as faces, you first and ringed. */
export function HeldBy({ holders, size = 20 }: { holders: Holder[] | undefined; size?: number }) {
  if (!holders?.length) return null;
  return (
    <span data-held-by={holders.length} aria-label={`On ${holders.map((h) => (h.you ? "your" : `${h.name}’s`)).join(" and ")} ${holders.length > 1 ? "teams" : "team"}`} className={`flex-none ${holders.some((h) => h.you) ? "ml-0.5" : ""}`}>
      <Faces marks={holders.map((h) => ({ userId: h.id, name: h.name, you: h.you }))} size={size} max={3} ground="var(--card)" />
    </span>
  );
}

export function PlayerLine({ row, rank, col, value, unit, tag = true, full = false, yours = false, book, cover = false, onOpen, after }: { row: TableRow; rank?: number | null; col: TableCol | null; value: number | null; /** Its words, under it, in a list whose rows count different things ("yards a game"). */ unit?: string | null; /** His team (off on its own page). */ tag?: boolean; /** His whole name (a search finds ten Williamses). */ full?: boolean; /** Under a heading that says he's yours: only who else has him. */ yours?: boolean; book?: LeagueRosters | null; /** The number's held from you. */ cover?: boolean; onOpen: () => void; after?: ReactNode }) {
  const holders = book?.have[row.id]?.filter((h) => !(yours && h.you));
  const hurt = book?.hurt[row.id];
  const say = [row.name, row.tag?.name ?? row.tag?.label, row.sub, hurt?.status, col && !cover && value !== null ? `${shown(col, value)} ${unit ?? col.label.toLowerCase()}` : cover ? "numbers hidden" : null].filter(Boolean).join(", ");
  return (
    <button
      type="button"
      data-player-line={row.id}
      aria-label={`${say}. Open`}
      onClick={onOpen}
      className="nd-press flex min-h-[60px] w-full items-center gap-2.5 border-t border-border px-3 py-1.5 text-left first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
    >
      {rank !== undefined && <span className="type-num w-4 flex-none text-center text-num-row text-muted-foreground">{rank ?? ""}</span>}
      <Face src={row.photo} name={row.short} className="size-11 flex-none rounded-[3px] bg-secondary" />
      <span className="min-w-0 flex-1">
        <span className="type-row flex min-w-0 items-baseline gap-1.5 font-bold">
          <span className="min-w-0">
            <FitName px={15} least={12}>
              {full ? row.name : row.short}
            </FitName>
          </span>
          {row.number && <span className="type-num flex-none text-detail text-muted-foreground">#{row.number}</span>}
        </span>
        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-detail text-muted-foreground">
          {tag && <RowTag row={row} sport />}
          {row.sub && <span className="flex-none">{row.sub}</span>}
          <HurtTag hurt={hurt} />
          <HeldBy holders={holders} />
        </span>
      </span>
      {after}
      {cover ? (
        <span aria-hidden className="held-hatch h-7 w-14 flex-none rounded-[3px]" />
      ) : col && value !== null ? (
        <span className="flex flex-none flex-col items-end gap-1 text-right">
          <b className="type-num text-num-lead leading-none">{shown(col, value)}</b>
          {unit && <small className="whitespace-nowrap text-badge leading-tight text-muted-foreground">{unit}</small>}
        </span>
      ) : null}
    </button>
  );
}
