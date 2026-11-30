"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { TableRow } from "@/lib/stats/table";
import { useLeaguePlayers } from "../data";
import { useLeagueWeek } from "../sports/sheets";
import { useHeldFrom } from "../sports/scores";
import { PlayerSheet } from "./player-sheet";
import { StatsTableView, TableChips, firstSort, type TableSort } from "./stats-table";

// The league's Players tab (docs/PLAN-player-stats.md Phase 3; the journey's path 9, Conor midweek: "Who are the best receivers this
// year?"): find a player, a chip per category, the table sorted on its lead number, a player's page a tap away and Back to the list as
// it was. Every player's regular season from the league's leaders (src/lib/server/sports/leaders.ts), counted only through the games
// you've seen when you're hiding one (the first held game's start goes with the read), with Show the numbers for this visit.

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function LeaguePlayers({ league }: { league: string }) {
  const { games } = useLeagueWeek(league);
  const held = useHeldFrom(games);
  const [reveal, setReveal] = useState(false);
  const hide = reveal ? null : held.from;
  const q = useLeaguePlayers(league, hide, held.known);
  const table = q.data ?? null;
  const [chipKey, setChipKey] = useState<string | null>(null);
  const chip = table?.chips.find((c) => c.key === chipKey) ?? table?.chips[0] ?? null;
  const [sort, setSort] = useState<TableSort | null>(null);
  const [find, setFind] = useState("");
  const [open, setOpen] = useState<TableRow | null>(null);
  const [sheet, setSheet] = useState(false);
  const rows = useMemo(() => {
    const all = table?.rows ?? [];
    const f = plain(find.trim());
    return f ? all.filter((r) => plain(r.name).includes(f)) : all;
  }, [table, find]);

  if (q.isError) return <p className="pt-6 text-[14px] text-muted-foreground">The players can&apos;t be read right now. Try again in a while.</p>;
  if (!table || !chip) {
    if (table && !table.chips.length) return <p className="pt-6 text-[14px] text-muted-foreground">This league&apos;s numbers aren&apos;t here yet.</p>;
    return (
      <div aria-busy className="pt-4">
        <div className="h-11 rounded-[6px] bg-secondary/60" />
        <div className="mt-3 flex gap-1.5">
          {[88, 92, 104, 90].map((w) => (
            <div key={w} className="h-9 rounded-full bg-secondary/60" style={{ width: w }} />
          ))}
        </div>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="mt-2 h-12 animate-pulse rounded-[4px] bg-secondary/40" />
        ))}
      </div>
    );
  }
  const s = sort && chip.cols.some((c) => c.id === sort.col) ? sort : firstSort(chip.cols[0], true);
  const col = chip.cols.find((c) => c.id === s.col) ?? chip.cols[0];
  const through = [table.through, chip.qualify?.words].filter(Boolean).join(" · ");
  return (
    <div data-league-players className="pt-3">
      <label className="flex h-11 items-center gap-2 rounded-[6px] px-3 text-muted-foreground outline-1 -outline-offset-1 outline-edge focus-within:outline-2 focus-within:outline-chyron-line">
        <Search className="size-5 flex-none" aria-hidden />
        <input
          type="search"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          placeholder="Find a player"
          aria-label="Find a player"
          data-find-player
          className="h-full min-w-0 flex-1 bg-transparent text-foreground placeholder:text-muted-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {find && (
          <button type="button" aria-label="Clear" onClick={() => setFind("")} className="-mr-2 grid size-11 place-items-center">
            <X className="size-4" aria-hidden />
          </button>
        )}
      </label>
      <div className="pt-3">
        <TableChips
          chips={table.chips}
          value={chip.key}
          label="Category"
          onPick={(k) => {
            setChipKey(k);
            setSort(null);
          }}
        />
      </div>
      <p className="flex items-baseline justify-end gap-2 pb-1.5 pt-3 text-[13px] text-muted-foreground" data-through>
        {through}
      </p>
      {table.held && (
        <p data-held className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-[6px] bg-secondary px-3 py-2.5 text-[13.5px]">
          <span>{table.held.line}</span>
          {table.held.show && (
            <button type="button" data-show-numbers onClick={() => setReveal(true)} className="font-bold underline underline-offset-[3px]">
              Show the numbers
            </button>
          )}
        </p>
      )}
      <StatsTableView
        table={table}
        chip={chip}
        rows={rows}
        sort={s}
        onSort={setSort}
        sport
        restOpen={!!find.trim()}
        restLabel={(n) => `Not enough to rank · ${n}`}
        onOpen={(r) => {
          setOpen(r);
          setSheet(true);
        }}
      />
      {table.source && <p className="pt-3 text-[12px] text-muted-foreground">Numbers from {table.source}</p>}
      <PlayerSheet league={league} row={open} chip={chip} col={col} hide={hide} names={table.names ?? {}} open={sheet} onOpenChange={setSheet} />
    </div>
  );
}
