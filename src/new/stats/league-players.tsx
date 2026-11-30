"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Search, X } from "lucide-react";
import type { TableRow } from "@/lib/stats/table";
import { useLeaguePlayers } from "../data";
import { paths } from "../routes";
import { useLeagueWeek } from "../sports/sheets";
import { useHeldFrom } from "../sports/scores";
import { PlayerSheet } from "./player-sheet";
import { SpanPanel, spanLabel } from "./span-range";
import { RowTag, StatsTableView, TableChips, firstSort, type TableSort } from "./stats-table";

// The league's Players tab (docs/PLAN-player-stats.md Phase 3; the journey's path 9, Conor midweek: "Who are the best receivers this
// year?"): find a player, a chip per category, the table sorted on its lead number, a player's page a tap away and Back to the list as
// it was. Every player's regular season from the league's leaders (src/lib/server/sports/leaders.ts), counted only through the games
// you've seen when you're hiding one (the first held game's start goes with the read), with Show the numbers for this visit.
//
// Two menus under the search: a team (the link's `?team=`, carried to and from the Schedule tab, where a team is its schedule: tap
// the Patriots, then Players, and it opens on theirs) and which games count (the season, or a stretch the league's calendar has:
// Last week, Last 4 weeks; Last 7, 15, 30 days; or any run of weeks or days on its range: span-range.tsx), the stretch counted from
// the league's kept finals while they're read. Finding a player finds a team's too ("patriots").

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function LeaguePlayers({ league }: { league: string }) {
  const { games } = useLeagueWeek(league);
  const held = useHeldFrom(games);
  const [reveal, setReveal] = useState(false);
  const hide = reveal ? null : held.from;
  const [span, setSpan] = useState<string | null>(null);
  const [spanOpen, setSpanOpen] = useState(false);
  const q = useLeaguePlayers(league, hide, held.known, span);
  const table = q.data ?? null;
  const router = useRouter();
  const team = useSearchParams().get("team");
  const setTeam = (id: string | null) => router.replace(`${paths.league(league, "players")}${id ? `?team=${encodeURIComponent(id)}` : ""}`, { scroll: false });
  // The league's teams, from its players (a stretch's table has only who played in it: the list grows, never shrinks).
  const [teamsSeen, setTeamsSeen] = useState<Map<string, { id: string; name: string; row: TableRow }>>(new Map());
  const teams = useMemo(() => {
    const out = new Map(teamsSeen);
    for (const r of table?.rows ?? []) if (r.team && r.tag && !out.has(r.team)) out.set(r.team, { id: r.team, name: r.tag.name ?? r.tag.label, row: r });
    return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [table, teamsSeen]);
  if (teams.length > teamsSeen.size) setTeamsSeen(new Map(teams.map((t) => [t.id, t])));
  const [chipKey, setChipKey] = useState<string | null>(null);
  const chip = table?.chips.find((c) => c.key === chipKey) ?? table?.chips[0] ?? null;
  const [sort, setSort] = useState<TableSort | null>(null);
  const [find, setFind] = useState("");
  const [open, setOpen] = useState<TableRow | null>(null);
  const [sheet, setSheet] = useState(false);
  const rows = useMemo(() => {
    const all = (table?.rows ?? []).filter((r) => !team || r.team === team);
    const f = plain(find.trim());
    return f ? all.filter((r) => plain(r.name).includes(f) || plain(r.tag?.name ?? "").includes(f) || plain(r.tag?.label ?? "") === f) : all;
  }, [table, find, team]);
  const chosenTeam = teams.find((t) => t.id === team) ?? null;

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
      <div className="grid grid-cols-2 gap-2 pt-2">
        <MenuButton
          label="Team"
          data="team-filter"
          on={!!chosenTeam}
          value={team ?? ""}
          options={[{ id: "", label: "All teams" }, ...teams.map((t) => ({ id: t.id, label: t.name }))]}
          onPick={(v) => setTeam(v || null)}
          shown={
            chosenTeam ? (
              <>
                <RowTag row={chosenTeam.row} sport />
                <span className="truncate">{chosenTeam.name}</span>
              </>
            ) : (
              "All teams"
            )
          }
        />
        {table.range && (
          <button
            type="button"
            data-span-filter={span ?? "all"}
            aria-expanded={spanOpen}
            aria-label={`Which games: ${spanLabel(span, table.spans ?? [])}`}
            onClick={() => setSpanOpen((o) => !o)}
            className={`flex h-11 min-w-0 items-center gap-2 rounded-[6px] px-3 text-[14.5px] font-semibold ${span || spanOpen ? "text-foreground outline-2 -outline-offset-2 outline-foreground" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}
          >
            <span className="min-w-0 flex-1 truncate text-left">{spanLabel(span, table.spans ?? [])}</span>
            <ChevronDown className={`size-4 flex-none transition-transform ${spanOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
        )}
      </div>
      {table.range && spanOpen && (
        <SpanPanel
          value={span}
          spans={table.spans ?? []}
          range={table.range}
          onPick={(v) => {
            setSpan(v);
            setSort(null);
          }}
        />
      )}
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
      {table.filling && (
        <div data-filling role="status" className="mb-2 rounded-[6px] bg-secondary px-3 py-2.5 text-[13.5px]">
          <p>
            Adding up {table.filling.of} games · <span className="type-num">{table.filling.have}</span> in so far
          </p>
          <i aria-hidden className="mt-2 block h-1 overflow-hidden rounded-full bg-edge">
            <b className="block h-full rounded-full bg-foreground transition-[width] duration-500" style={{ width: `${Math.round((table.filling.have / Math.max(1, table.filling.of)) * 100)}%` }} />
          </i>
        </div>
      )}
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

/** A menu as a button (the search field's outline; on, the foreground's): the phone's own picker under it, so a long list (32 teams)
 *  is the system's wheel or sheet, never a scroll in a scroll. */
function MenuButton({ label, data, on, value, options, onPick, shown }: { label: string; data: string; on: boolean; value: string; options: { id: string; label: string }[]; onPick: (v: string) => void; shown: ReactNode }) {
  return (
    <label
      {...{ [`data-${data}`]: value || "all" }}
      className={`relative flex h-11 min-w-0 items-center gap-2 rounded-[6px] px-3 text-[14.5px] font-semibold focus-within:outline-2 focus-within:outline-chyron-line ${on ? "outline-2 -outline-offset-2 outline-foreground" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}
    >
      <span className={`flex min-w-0 flex-1 items-center gap-2 ${on ? "text-foreground" : ""}`}>{shown}</span>
      <ChevronDown className="size-4 flex-none" aria-hidden />
      <select aria-label={label} value={value} onChange={(e) => onPick(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
