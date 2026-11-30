"use client";

import { useState } from "react";
import { useSeasonStats } from "../data";
import { PersonSheet } from "./show-pick";
import type { CastFace, GameView } from "@/lib/game/game-view";
import type { StatsTable, TableChip, TableCol, TableRow } from "@/lib/stats/table";
import { ScopeSwitch, StatsTableView, firstSort, type TableSort } from "./stats-table";

// A lineup's Stats side (docs/PLAN-player-stats.md Phase 4; the mock's t-lineup): everyone this game counts, by this game's own
// points an episode (the server's lead for a game scored by its moments: lead.ts gamePoints), then their total; Your team · Everyone,
// a ring on each of your own that starts or benches them, as the tiles do. Only this game's points (a game's points stay inside
// it: 2026-11-15); the show's own numbers are the Cast tab's.

/** The episodes a person has counted for in this game, as far as you've seen. */
function episodesIn(g: GameView, c: CastFace): number {
  const from = g.from ?? 1;
  const to = c.left && c.out ? Math.min(c.out, g.through) : g.through;
  return Math.max(0, to - from + 1);
}

export function LineupStats({ g, seasonId, lead, roster, starters, onToggle, why }: { g: GameView; seasonId: string; lead: TableCol; roster: string[]; starters: string[]; onToggle: (id: string) => void; why: (id: string) => string | null }) {
  const [scope, setScope] = useState<"team" | "all">("team");
  const [opened, setOpened] = useState<TableRow | null>(null);
  const show = useSeasonStats(seasonId, null, null, !!opened).data ?? null;
  const [sort, setSort] = useState<TableSort | null>(null);
  const total: TableCol = { id: "points", short: "Total", label: `Points in ${g.name}`, of: { points: 1 }, better: "higher", digits: 1 };
  const games: TableCol = { id: "GP", short: "Eps", label: "Episodes counted", of: { GP: 1 }, better: "higher", digits: 0 };
  const chip: TableChip = { key: "game", label: g.name, cols: [lead, total, games] };
  const mine = new Set(roster);
  const rows: TableRow[] = g.cast.map((c) => {
    const n = episodesIn(g, c);
    return {
      id: c.id,
      name: c.name,
      short: c.name.split(" ")[0],
      photo: c.photo,
      tag: c.tribe ? { label: c.tribe.name, colour: c.tribe.colour } : null,
      sub: c.role ?? null,
      team: c.tribe?.name ?? null,
      games: n,
      stats: { points: c.points ?? 0, GP: n },
      left: c.left ? (c.out ? `Out Ep ${c.out}` : "Out") : null,
    };
  });
  const table: StatsTable = { chips: [chip], rows, through: `Through Ep ${g.through}`, word: "castaway", held: null, source: null };
  const s = sort && chip.cols.some((c) => c.id === sort.col) ? sort : firstSort(lead, false);
  return (
    <div data-lineup-stats className="mt-3">
      <div className="flex items-center justify-between gap-2 pb-1">
        <ScopeSwitch
          value={scope}
          onPick={setScope}
          label="Whose"
          options={[
            { id: "team", label: "Your team" },
            { id: "all", label: "Everyone" },
          ]}
        />
        <span className="text-right text-[13px] text-muted-foreground">{table.through}</span>
      </div>
      <StatsTableView
        table={table}
        chip={chip}
        rows={scope === "team" ? rows.filter((r) => mine.has(r.id)) : rows}
        sort={s}
        onSort={setSort}
        sport={false}
        ground="bg-card"
        onOpen={setOpened}
        restLabel={(n) => `Nothing counted yet · ${n}`}
        pick={{ why: (r) => (mine.has(r.id) ? why(r.id) : "Not on your team"), picked: (r) => starters.includes(r.id), onToggle: (r) => onToggle(r.id) }}
      />
      {show && (
        <PersonSheet
          d={show}
          c={opened ? (show.cast.find((x) => x.name === opened.name) ?? null) : null}
          lead={lead}
          open={!!opened}
          onClose={() => setOpened(null)}
          back="Your lineup"
          foot={
            opened && mine.has(opened.id) && !why(opened.id) ? (
              <div data-person-foot className="flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <b className="type-caption block truncate text-[20px]">{starters.includes(opened.id) ? "Starting" : "On the bench"}</b>
                  <span className="block truncate text-[13px] text-muted-foreground">{g.name}</span>
                </span>
                <button
                  type="button"
                  data-person-pick
                  onClick={() => {
                    onToggle(opened.id);
                    setOpened(null);
                  }}
                  className="nd-press type-caption h-12 flex-none rounded-[4px] bg-chyron px-5 text-[20px] text-chyron-foreground"
                >
                  {starters.includes(opened.id) ? `Bench ${opened.short}` : `Start ${opened.short}`}
                </button>
              </div>
            ) : null
          }
        />
      )}
    </div>
  );
}
