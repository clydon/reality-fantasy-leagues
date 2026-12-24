"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronLeft } from "lucide-react";
import { barOf, shown, sortRows, type TableCol, type TableRow } from "@/lib/stats/table";
import { WhoMark } from "../face/card";
import { Face } from "../show/parts";
import { HurtTag } from "./player-line";
import { RowTag, TwoWay } from "./stats-table";

// A pick's Pick side as a list (docs/PLAN-player-stats.md Phase 4; the mock's s-pick, the journey's path 1: Andrew at halftime): each
// candidate's one number (the question's, the server's choice: src/lib/stats/lead.ts), best first, with a bar against the leader and
// how it's made ("6 in 6"); the ring picks and the name opens the person (a tap to learn never picks); whoever can't answer, or has
// too little to rank, waits under one fold. The Stats side is the shared table (stats-table.tsx), the pick shared between them.

/** Pick · Stats: on Stats, the Pick half names what's picked ("‹ Coleman"), so the way back says where it goes. */
export function PickStatsSwitch({ view, onView, picked }: { view: "pick" | "stats"; onView: (v: "pick" | "stats") => void; picked: string | null }) {
  return (
    <TwoWay
      value={view}
      label="Pick or look at the numbers"
      data="pick-view"
      onPick={onView}
      options={[
        {
          id: "pick",
          label:
            view === "stats" && picked ? (
              <>
                <ChevronLeft className="size-4 flex-none" aria-hidden />
                <span className="truncate">{picked}</span>
              </>
            ) : (
              "Pick"
            ),
        },
        { id: "stats", label: "Stats" },
      ]}
    />
  );
}

/** Who can be picked when nothing counts them (no numbers for this league, or none read yet): by name, saying so; nothing pretends. */
export function PlainPickList({ rows, first, picked, onToggle, onOpen, line, restLabel }: { rows: TableRow[]; /** Their card, by the i on their face: the row picks. */ onOpen?: (row: TableRow) => void; first: (row: TableRow) => boolean; picked: (row: TableRow) => boolean; onToggle: (row: TableRow) => void; line: string; restLabel: (n: number) => string }) {
  const [open, setOpen] = useState(false);
  const by = (a: TableRow, b: TableRow) => Number(!!a.out) - Number(!!b.out) || a.name.localeCompare(b.name);
  // Whoever usually does it first (a pool's positions), the rest folded; a pick already made shows wherever it is.
  const top = rows.filter((r) => first(r) || picked(r)).sort(by);
  const rest = rows.filter((r) => !first(r) && !picked(r)).sort(by);
  const item = (r: TableRow) => {
    const on = picked(r);
    return (
      <li key={r.id} className={`relative border-b border-border ${r.out && !on ? "opacity-55" : ""}`}>
        <button type="button" aria-pressed={on} data-ring={r.id} data-answer-face={r.id} data-answer-name={r.name} disabled={!!r.out && !on} onClick={() => onToggle(r)} className="nd-press flex min-h-16 w-full items-center gap-3 px-4 text-left">
          {/* The face plate, as the numbers' list has it: no list of people is names alone (the user, 2026-12-04). */}
          <Face src={r.photo} name={r.short || r.name} out={!!r.out} className="size-9 flex-none rounded-[6px] bg-secondary" />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-row font-bold">
            {r.short || r.name}
            {r.number ? <span className="type-num ml-1.5 font-normal text-muted-foreground">#{r.number}</span> : null}
          </b>
            {(r.sub || r.out) && <small className="text-detail text-muted-foreground">{[r.sub, r.out].filter(Boolean).join(" · ")}</small>}
          </span>
          <i aria-hidden className={`grid size-7 flex-none place-items-center rounded-full ${on ? "bg-foreground text-background" : "shadow-[inset_0_0_0_2px_var(--edge)]"}`}>{on && <Check className="size-4 stroke-[3]" />}</i>
        </button>
        {onOpen && (
          <span className="pointer-events-none absolute left-4 top-1/2 size-9 -translate-y-1/2 [&>button]:pointer-events-auto">
            <WhoMark small name={r.short || r.name} onOpen={() => onOpen(r)} />
          </span>
        )}
      </li>
    );
  };
  return (
    <div data-pick-plain>
      <p className="pb-1.5 pt-3.5 text-detail text-muted-foreground">{line}</p>
      <ul className="-mx-4">
        {top.map(item)}
        {rest.length > 0 && (
          <li>
            <button type="button" data-pick-rest aria-expanded={open} onClick={() => setOpen((v) => !v)} className="nd-press flex min-h-12 w-full items-center justify-between border-b border-border px-4 text-body-small font-semibold text-muted-foreground">
              <span>{restLabel(rest.length)}</span>
              <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
            </button>
          </li>
        )}
        {open && rest.map(item)}
      </ul>
    </div>
  );
}

/**
 * The player row (BACKLOG 350: one way to show sports players everywhere): the face plate, the name over the team's mark, position and
 * team, the number that leads with "N in G" under it, and a bar on a common baseline under the name against the list's best. The name
 * opens the player; the row's end is the use's: a ring to pick (PickNumberList), a star to queue (the draft room), a chevron to look
 * (the Players tab). `value`: the lead column's value (null: none yet); `bar`: 0 to 1 of the best; `lead`: the bar drawn full weight.
 */
export function PlayerRow({
  row: r,
  col,
  value,
  bar = 0,
  lead = false,
  why = null,
  sport = true,
  onOpen,
  end,
  data,
  unit = false,
  projected = false,
  className = "",
  yours = false,
  own = null,
  hurt = null,
}: {
  row: TableRow;
  col: TableCol | null;
  value: number | null;
  bar?: number;
  lead?: boolean;
  why?: string | null;
  sport?: boolean;
  onOpen: () => void;
  end?: React.ReactNode;
  data?: Record<string, string | undefined>;
  /** Rows that don't share one column (each its own position's number): the number says its unit ("YDS/G") under it. */
  unit?: boolean;
  /** The number is this game's projection, so the season's under it says it's the season's: "21.1 a game so far" ("126.3 in 6 games" under a
   *  projection read as part of it: lane 6 part 63). */
  projected?: boolean;
  className?: string;
  /** His face wears the white ring that says yours (a bid of yours, in an auction). */
  yours?: boolean;
  /** His position's own number, in words ("88.4 yards a game"), in the line under his name ("" to have his team there, as without it): one number leads
   *  the row, so the season's under it isn't said. */
  own?: string | null;
  /** Hurt, by the letter his league uses. */
  hurt?: { code: string; status: string } | null;
}) {
  let total = 0;
  if (col) for (const k in col.of) total += (r.stats[k] ?? 0) * col.of[k];
  const averaged = projected && col && r.games ? `${Math.round((total / r.games) * 10) / 10} a game` : null;
  const how = averaged ? `${averaged} so far` : col && col.per === "game" && r.games ? `${Math.round(total * 10) / 10} in ${r.games} ${r.games === 1 ? "game" : "games"}` : null;
  return (
    <li {...data} className={`relative flex min-h-16 items-center gap-1 border-b border-border pl-4 pr-3 ${why ? "opacity-55" : ""} ${className}`}>
      <button type="button" data-open-row={r.id} onClick={onOpen} aria-label={`${r.name}${r.sub ? `, ${r.sub}` : ""}${col ? `, ${shown(col, value)} ${col.label.toLowerCase()}` : ""}. Open`} className="nd-press grid min-h-16 min-w-0 flex-1 grid-cols-[44px_1fr_auto] items-center gap-2.5 text-left">
        <Face src={r.photo} name={r.short} out={!!why} className={`size-11 rounded-[3px] bg-secondary ${yours ? "shadow-[0_0_0_2px_var(--foreground)]" : ""}`} />
        <span className="min-w-0 py-2">
          <b className="block truncate text-row font-bold">
            {/* An athlete by surname and number, as the Players tab has them (lane 6 part 61: the draft said "Jaxson Dart"). */}
            {sport ? r.short || r.name : r.name}
            {r.number ? <span className="type-num ml-1.5 font-normal text-muted-foreground">#{r.number}</span> : null}
          </b>
          <small className="mt-0.5 flex min-w-0 items-center gap-[5px] text-detail text-muted-foreground">
            <RowTag row={r} sport={sport} />
            <HurtTag hurt={hurt} />
            {/* (With one number leading the row, a projection's own average so far goes here; his team's name gives way first.) */}
            <span className="truncate">
              {[r.sub, own || (own != null && averaged ? null : r.tag?.name)].filter(Boolean).join(" · ")}
              {own != null && averaged && r.tag?.name ? <span className="max-[374px]:hidden">{` · ${r.tag.name}`}</span> : null}
              {[own != null ? averaged : null, why].filter(Boolean).map((x) => ` · ${x}`)}
            </span>
          </small>
        </span>
        {col && (
          <span className="text-right">
            <b className={`type-num block text-num-lead ${value ? "" : "text-muted-foreground"}`}>{shown(col, value)}</b>
            {(unit ? col.short : own != null ? null : how) && <small className="mt-0.5 block text-badge text-muted-foreground">{unit ? col.short : how}</small>}
          </span>
        )}
      </button>
      {end}
      {bar > 0 && <i aria-hidden className={`pointer-events-none absolute bottom-[-1px] left-[70px] block rounded-[2px] ${lead ? "h-1 bg-foreground" : "h-[3px] bg-edge"}`} style={{ width: `calc((100% - 70px - 56px - 44px) * ${Math.min(1, bar).toFixed(3)})` }} />}
    </li>
  );
}

export function PickNumberList({
  rows,
  col,
  through,
  picked,
  onToggle,
  onOpen,
  why,
  restLabel,
  sport = true,
}: {
  rows: TableRow[];
  col: TableCol;
  /** What's counted and through when ("2026, 3+ games"). */
  through: string;
  picked: (row: TableRow) => boolean;
  onToggle: (row: TableRow) => void;
  onOpen: (row: TableRow) => void;
  /** Why a row can't be picked (out, injured), or null. */
  why: (row: TableRow) => string | null;
  restLabel: (n: number) => string;
  sport?: boolean;
}) {
  const sorted = useMemo(() => sortRows(rows, null, col), [rows, col]);
  // Contenders: ranked, pickable, and (when more is better) with any of it at all; the rest fold (the old table's "Everyone else").
  const counts = (x: (typeof sorted)[number]) => x.rank !== null && !why(x.row) && (col.better === "lower" || (x.value ?? 0) > 0);
  const top = sorted.filter(counts);
  const rest = sorted.filter((x) => !counts(x));
  const values = top.map((x) => x.value);
  const [open, setOpen] = useState(false);
  const lower = col.better === "lower";
  const row = (x: (typeof sorted)[number], ranked: boolean) => {
    const r = x.row;
    const no = why(r);
    const on = picked(r);
    return (
      <PlayerRow
        key={r.id}
        row={r}
        col={col}
        value={x.value}
        bar={ranked ? barOf(col, x.value, values) : 0}
        lead={x.rank === 1 || on}
        why={no}
        sport={sport}
        onOpen={() => onOpen(r)}
        data={{ "data-pick-row": r.id, "data-picked": on ? "" : undefined }}
        end={
          !no || on ? (
            <button type="button" aria-pressed={on} aria-label={`Pick ${r.name}`} data-ring={r.id} data-answer-face={r.id} data-answer-name={r.name} onClick={() => onToggle(r)} className="grid size-11 flex-none place-items-center">
              <i aria-hidden className={`grid size-7 place-items-center rounded-full transition-[background,box-shadow] duration-[120ms] ${on ? "bg-foreground text-background" : "shadow-[inset_0_0_0_2px_var(--edge)]"}`}>
                {on && <Check className="size-4 stroke-[3]" />}
              </i>
            </button>
          ) : (
            <>
              <span className="w-11 flex-none" />
              <span className="sr-only">{no}</span>
            </>
          )
        }
      />
    );
  };
  return (
    <div data-pick-list>
      <p className="flex items-baseline justify-between gap-2 pb-1.5 pt-3.5 text-detail text-muted-foreground">
        <span className="min-w-0">
          <b className="font-bold text-foreground">{col.label}</b> · {through}
        </span>
        <span className="flex-none">{lower ? "fewest first" : "most first"}</span>
      </p>
      <ul className="-mx-4">
        {top.map((x) => row(x, true))}
        {rest.length > 0 && (
          <li>
            <button type="button" data-pick-rest aria-expanded={open} onClick={() => setOpen((v) => !v)} className="nd-press flex min-h-12 w-full items-center justify-between border-b border-border px-4 text-body-small font-semibold text-muted-foreground">
              <span>{restLabel(rest.length)}</span>
              <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
            </button>
          </li>
        )}
        {open && rest.map((x) => row(x, false))}
      </ul>
    </div>
  );
}
