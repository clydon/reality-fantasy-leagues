"use client";

import { calledOf } from "@/lib/game/cast-name.js";
import { useMemo, useState } from "react";
import { useSeasonStats } from "../data";
import { PersonSheet } from "./show-pick";
import type { CastFace, GameView } from "@/lib/game/game-view";
import type { StatsTable, TableChip, TableCol, TableRow } from "@/lib/stats/table";
import { StatsTableView, TableChips, firstSort, type TableSort } from "./stats-table";
import { CalmChoices, CalmTop } from "./stat-table";
import { headlinePoints, usePlayerNumbers, type PickCandidate } from "./sport-pick";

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

export function LineupStats({ g, seasonId, lead, roster, starters, onToggle, why, league = null }: { g: GameView; seasonId: string; lead: TableCol; roster: string[]; starters: string[]; onToggle: (id: string) => void; why: (id: string) => string | null; league?: string | null }) {
  const [scope, setScope] = useState<"team" | "all">("team");
  // A sport's game: the sport's own numbers beside this game's (BACKLOG 350: every list of players with the sport's stats), as chips
  // after this game's; each chip reads its own rows (the season's lines and games), so a season's numbers are never cut to this
  // game's weeks.
  const [chipKey, setChipKey] = useState("game");
  const cast = useMemo<PickCandidate[]>(() => g.cast.map((c) => ({ id: c.id, name: c.name, team: c.tribe?.name ?? null, position: c.role ?? null, photo: c.photo })), [g.cast]);
  const nums = usePlayerNumbers(league ?? "", cast, headlinePoints(league));
  const [opened, setOpened] = useState<TableRow | null>(null);
  const show = useSeasonStats(seasonId, null, null, !!opened).data ?? null;
  const [sort, setSort] = useState<TableSort | null>(null);
  const total: TableCol = { id: "points", short: "Total", label: `Points in ${g.name}`, of: { points: 1 }, better: "higher", digits: 1 };
  const games: TableCol = { id: "GP", short: "Eps", label: "Episodes counted", of: { GP: 1 }, better: "higher", digits: 0 };
  // BACKLOG 472 (the user, 2026-12-13: Yahoo's Proj beside each player): the next game's projected points at this game's scoring,
  // first and sorted on, where the game has projections.
  const anyProj = g.cast.some((c) => c.projected != null);
  const proj: TableCol = { id: "proj", short: "Proj", label: "Projected points", of: { proj: 1 }, better: "higher", digits: 1 };
  const chip: TableChip = { key: "game", label: g.name, cols: anyProj ? [proj, lead, total, games] : [lead, total, games] };
  const mine = new Set(roster);
  const rows: TableRow[] = g.cast.map((c) => {
    const n = episodesIn(g, c);
    return {
      id: c.id,
      name: c.name,
      short: calledOf(c),
      photo: c.photo,
      tag: c.tribe ? { label: c.tribe.name, colour: c.tribe.colour } : null,
      sub: c.role ?? null,
      team: c.tribe?.name ?? null,
      games: n,
      stats: { points: c.points ?? 0, GP: n, ...(c.projected != null ? { proj: c.projected } : {}) },
      left: c.left ? (c.out ? `Out Ep ${c.out}` : "Out") : null,
    };
  });
  const gameTable: StatsTable = { chips: [chip], rows, through: `Through Ep ${g.through}`, word: league ? "player" : "castaway", held: null, source: null };
  const sportChips = league && nums.table?.rows.length ? nums.table.chips : [];
  const active = sportChips.find((c) => c.key === chipKey) ?? chip;
  const onGame = active === chip;
  const left = new Map(rows.map((r) => [r.id, (r as TableRow & { left?: string | null }).left ?? null]));
  const table: StatsTable = onGame ? gameTable : { ...nums.table!, chips: [chip, ...sportChips], rows: nums.rows.map((r) => ({ ...r, left: left.get(r.id) ?? null })) as TableRow[] };
  const s = sort && active.cols.some((c) => c.id === sort.col) ? sort : firstSort(onGame ? (anyProj ? proj : lead) : active.cols[0], false);
  return (
    <div data-lineup-stats className="mt-3">
      {/* The calm top (docs/PLAN-watch-along-split.md W7): this game's points and the sport's chips, then Who. */}
      {sportChips.length > 0 && (
        <div className="pb-0.5" data-lineup-chips>
          <TableChips
            chips={[chip, ...sportChips]}
            value={active.key}
            label="Category"
            onPick={(k) => {
              setChipKey(k);
              setSort(null);
            }}
          />
        </div>
      )}
      <CalmTop
        className="mb-2 mt-1.5"
        who={{
          words: scope === "team" ? "Your team" : "Everyone",
          narrowed: scope !== "team",
          label: "Who's listed",
          panel: <CalmChoices label="Who" data="lineup-scope" value={scope} options={[{ id: "team", label: "Your team" }, { id: "all", label: "Everyone" }]} onPick={setScope} />,
        }}
      />
      <StatsTableView
        table={table}
        chip={active}
        rows={scope === "team" ? table.rows.filter((r) => mine.has(r.id)) : table.rows}
        sort={s}
        onSort={setSort}
        sport={!onGame}
        ground="bg-card"
        onOpen={setOpened}
        restLabel={(n) => `Nothing counted yet · ${n}`}
        pick={{ why: (r) => (mine.has(r.id) ? why(r.id) : "Not on your team"), picked: (r) => starters.includes(r.id), onToggle: (r) => onToggle(r.id) }}
      />
      <p className="pt-2.5 text-detail text-muted-foreground" data-through>
        {[table.through, active.qualify?.words, table.source ? `Numbers from ${table.source}` : null].filter(Boolean).join(" · ")}
      </p>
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
                  <span className="block truncate text-detail text-muted-foreground">{g.name}</span>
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
