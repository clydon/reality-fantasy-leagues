"use client";

import { useMemo, useState } from "react";
import { sportOf } from "@/lib/sports";
import { chipsFor } from "@/lib/sports/leaders";
import { leadOfMove } from "@/lib/stats/lead";
import type { TableRow } from "@/lib/stats/table";
import { useLeaguePlayers } from "../data";
import { useLeagueWeek } from "../sports/sheets";
import { useHeldFrom } from "../sports/scores";
import { PickNumberList, PickStatsSwitch, PlainPickList } from "./pick-list";
import { PlayerSheet } from "./player-sheet";
import { SpanButton, SpanFilling, SpanPanel } from "./span-range";
import { ScopeSwitch, StatsTableView, TableChips, firstSort, type TableSort } from "./stats-table";

// A sports pick with its numbers (docs/PLAN-player-stats.md Phase 4; the journey's paths 1-9 on a sport): Pick · Stats under the
// sheet's title. Pick lists who can be picked with the one number the game counts (leadOfMove: a touchdown pool's touchdowns a
// game, from its spec's points), best first; Stats is the league's table opened on that number (This game · Whole league), the
// pick's rings on whoever can be picked. A name opens the player's page, its foot picks them, and Back returns to the pick as it
// was. Every number is the league's leaders' (src/lib/server/sports/leaders.ts), held through the first game you're hiding.
// Stats counts which games you choose, as the Players tab does (span-range.tsx: the season, a preset, or any run of weeks or days);
// Pick keeps the season, the number the game's own line is said in.

export interface PickCandidate {
  /** The game's own id for them (a castaway id). */
  id: string;
  name: string;
  /** Their team's name as the game holds it ("Denver Broncos"). */
  team: string | null;
  /** Out for this game (the roster's injury: "O", "IR"), said on the row. */
  out?: string | null;
  /** Their position on the roster ("RB"), when the game's numbers don't say it. */
  position?: string | null;
  /** Their headshot, when the game's numbers don't bring one: every list of players shows faces (the user, 2026-12-04). */
  photo?: string | null;
}

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function SportPick({
  league,
  cast,
  points,
  likely,
  picked,
  onToggle,
  poolName,
  fallback,
}: {
  league: string;
  cast: PickCandidate[];
  /** What the game counts, by the sport's keys ({ RTD: 1, RECTD: 1 }). */
  points: Record<string, number>;
  /** The positions that usually do it (a touchdown pool's RB, WR, TE, QB); the rest wait under the fold. */
  likely: string[];
  picked: string[];
  onToggle: (id: string) => void;
  /** The game's name for the person page's foot ("Touchdown pool · 2nd half"). */
  poolName: string;
  /** What to show when the league's leaders give no numbers (the provider down): a question's own table (answer-controls.tsx). */
  fallback?: React.ReactNode;
}) {
  const { games } = useLeagueWeek(league);
  const held = useHeldFrom(games);
  const [reveal, setReveal] = useState(false);
  const hide = reveal ? null : held.from;
  const q = useLeaguePlayers(league, hide, held.known);
  const table = q.data ?? null;
  // Stats' games: the season's table itself until a span is chosen (the same read), then that span's.
  const [span, setSpan] = useState<string | null>(null);
  const [spanOpen, setSpanOpen] = useState(false);
  const sq = useLeaguePlayers(league, hide, held.known, span);
  const shown = span ? (sq.data ?? table) : table;
  const sport = sportOf(league);
  const lead = useMemo(() => {
    if (!sport?.leaders) return null;
    const l = leadOfMove({ get: { by: "draft", each: 1, order: "blind", own: "shared" }, score: { by: "stats", points }, count: { all: true } }, { moments: null, part: { singular: "game", plural: "games" }, sport: { stats: sport.stats, chips: sport.leaders.chips } });
    return l.kind === "table" ? l.col : null;
  }, [sport, points]);
  const rows = useMemo(() => rowsOf(table?.rows ?? [], cast), [table, cast]);
  const spanRows = useMemo(() => (shown === table ? rows : rowsOf(shown?.rows ?? [], cast)), [shown, table, rows, cast]);
  const athleteOf = (r: TableRow) => (r as TableRow & { athlete?: string }).athlete ?? null;
  const [view, setView] = useState<"pick" | "stats">("pick");
  const [scope, setScope] = useState<"game" | "all">("game");
  // Stats' chips are its table's: a span's say who's ranked over its games (a touchdown and 2+ games, not the season's 4).
  const placed = useMemo(() => (shown ? chipsFor(shown.chips, lead) : null), [shown, lead]);
  const [chipKey, setChipKey] = useState<string | null>(null);
  const [sort, setSort] = useState<TableSort | null>(null);
  const [opened, setOpened] = useState<TableRow | null>(null);
  const [sheet, setSheet] = useState(false);
  const mine = new Set(picked);
  const pickedName = rows.find((r) => mine.has(r.id))?.short.split(" ").slice(-1)[0] ?? null;
  const why = (r: TableRow) => (r.out ? "Out" : null);
  const likelyRow = (r: TableRow) => !likely.length || likely.includes(r.sub ?? "");

  if (!lead || !placed || !table?.rows.length) {
    // No numbers for this league (a sport not mapped, the provider down): who can be picked, by name.
    if (!lead || q.isError || (table && !table.rows.length) || !held.known) {
      if (held.known && !q.isFetching && !q.isLoading && fallback) return <>{fallback}</>;
      if (held.known && !q.isFetching && !q.isLoading)
        return (
          <div className="mt-1">
            <PlainPickList rows={rows} first={likelyRow} picked={(r) => mine.has(r.id)} onToggle={(r) => onToggle(r.id)} line={table?.held?.line ?? "Nothing here says who's likelier, so here's everyone by name."} restLabel={(n) => `Everyone else in this game · ${n}`} />
          </div>
        );
    }
    // The numbers on their way: rows drawn where the list will be (a faint block on the sheet read as nothing at all: BACKLOG 348 a).
    return (
      <div aria-busy aria-label="Loading the players" className="mt-3 flex flex-col gap-1.5">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="h-14 animate-pulse rounded-[6px] bg-secondary" />
        ))}
      </div>
    );
  }
  const through = [table!.through, lead.min ? `${lead.min}+ games` : null].filter(Boolean).join(", ");
  const chip = placed.chips.find((c) => c.key === (chipKey ?? placed.chip)) ?? placed.chips[0];
  const s = sort && chip.cols.some((c) => c.id === sort.col) ? sort : chip.key === placed.chip && placed.col ? { col: placed.col, flip: false } : firstSort(chip.cols[0], false);
  // On Stats, the whole league's rows, each candidate's as theirs (their ring); the rest can't be picked here.
  const inGame = new Map(spanRows.map((r) => [athleteOf(r) ?? r.id, r]));
  const statsRows = scope === "game" ? spanRows : (shown!.rows.map((r) => inGame.get(r.id) ?? { ...r, out: null, id: `league:${r.id}` }) as TableRow[]);
  const heldOf = view === "stats" ? shown!.held : table!.held;
  const leagueWord = league.split("/").pop()!.toUpperCase();
  const open = (r: TableRow) => {
    setOpened(r);
    setSheet(true);
  };
  return (
    <div data-sport-pick className="mt-3">
      <PickStatsSwitch view={view} onView={setView} picked={pickedName} />
      {heldOf && (
        <p data-held className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-[6px] bg-secondary px-3 py-2.5 text-[13.5px]">
          <span>{heldOf.line}</span>
          {heldOf.show && (
            <button type="button" data-show-numbers onClick={() => setReveal(true)} className="font-bold underline underline-offset-[3px]">
              Show the numbers
            </button>
          )}
        </p>
      )}
      {view === "pick" ? (
        <PickNumberList
          rows={rows.filter(likelyRow).concat(rows.filter((r) => !likelyRow(r)).map((r) => ({ ...r, stats: {}, games: 0 })))}
          col={lead}
          through={through}
          picked={(r) => mine.has(r.id)}
          onToggle={(r) => onToggle(r.id)}
          onOpen={open}
          why={why}
          restLabel={(n) => `Everyone else in this game · ${n}`}
        />
      ) : (
        <div className="mt-3" data-pick-stats>
          <TableChips
            chips={placed.chips}
            value={chip.key}
            label="Category"
            onPick={(k) => {
              setChipKey(k);
              setSort(null);
            }}
          />
          <div className="flex items-center justify-between gap-2 pt-2.5">
            <ScopeSwitch
              value={scope}
              onPick={setScope}
              label="Whose"
              options={[
                { id: "game", label: "This game" },
                { id: "all", label: `Whole ${leagueWord}` },
              ]}
            />
            {shown!.range && <SpanButton compact span={span} spans={shown!.spans ?? []} open={spanOpen} onToggle={() => setSpanOpen((o) => !o)} />}
          </div>
          {shown!.range && spanOpen && (
            <SpanPanel
              value={span}
              spans={shown!.spans ?? []}
              range={shown!.range}
              onPick={(v) => {
                setSpan(v);
                setSort(null);
              }}
            />
          )}
          <p className="pb-1.5 pt-2.5 text-right text-[13px] text-muted-foreground" data-through>
            {[shown!.through, chip.qualify?.words].filter(Boolean).join(" · ")}
          </p>
          <SpanFilling filling={shown!.filling} />
          <StatsTableView
            table={shown!}
            chip={chip}
            rows={statsRows}
            sort={s}
            onSort={setSort}
            sport
            ground="bg-card"
            onOpen={(r) => open(inGame.get(r.id.replace(/^league:/, "")) ?? r)}
            restLabel={(n) => `Not enough to rank · ${n}`}
            pick={{ why: (r) => (r.id.startsWith("league:") ? "Not in this game" : why(r)), picked: (r) => mine.has(r.id), onToggle: (r) => onToggle(r.id) }}
          />
        </div>
      )}
      <PlayerSheet
        league={league}
        row={opened ? { ...opened, id: athleteOf(opened) ?? opened.id.replace(/^league:/, "") } : null}
        chip={chip.cols.some((c) => c.id === lead.id) ? chip : { key: "pick", label: lead.label, cols: [lead] }}
        col={lead}
        hide={hide}
        names={table!.names ?? {}}
        open={sheet}
        onOpenChange={setSheet}
        back={{ label: "Your pick", onClick: () => setSheet(false) }}
        foot={
          opened && !opened.id.startsWith("league:") && !why(opened) ? (
            <div data-person-foot className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <b className="type-caption block truncate text-[20px]">{mine.has(opened.id) ? "Picked" : `Pick ${opened.short.split(" ").slice(-1)[0]}`}</b>
                <span className="block truncate text-[13px] text-muted-foreground">{poolName}</span>
              </span>
              <button
                type="button"
                data-person-pick
                onClick={() => {
                  onToggle(opened.id);
                  setSheet(false);
                }}
                className="nd-press type-caption h-12 flex-none rounded-[4px] bg-chyron px-5 text-[20px] text-chyron-foreground"
              >
                {mine.has(opened.id) ? "Unpick" : "Pick"}
              </button>
            </div>
          ) : null
        }
      />
    </div>
  );
}

/** Each candidate's row from a table's: the league's line for them (by name, their team's if two share it), else an empty one. */
function rowsOf(lines: TableRow[], cast: PickCandidate[]): TableRow[] {
  const byName = new Map<string, TableRow[]>();
  for (const r of lines) byName.set(plain(r.name), [...(byName.get(plain(r.name)) ?? []), r]);
  return cast.map((c) => {
    const all = byName.get(plain(c.name)) ?? [];
    const r = all.find((x) => c.team && x.tag?.name && c.team.endsWith(x.tag.name)) ?? all[0];
    return r ? { ...r, id: c.id, photo: r.photo ?? c.photo ?? null, sub: r.sub ?? c.position ?? null, out: c.out ?? null, athlete: r.id } : { id: c.id, name: c.name, short: c.name, photo: c.photo ?? null, tag: null, sub: c.position ?? null, team: null, games: 0, stats: {}, out: c.out ?? null };
  }) as TableRow[];
}
