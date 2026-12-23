"use client";

import { useMemo, useState } from "react";
import { sportOf } from "@/lib/sports";
import { chipsFor } from "@/lib/sports/leaders";
import { leadOfMove } from "@/lib/stats/lead";
import { sortRows, type StatsTable, type TableCol, type TableRow } from "@/lib/stats/table";
import { useLeaguePlayers } from "../data";
import { useLeagueWeek } from "../sports/sheets";
import { useHeldFrom } from "../sports/scores";
import { castName } from "../show/moves";
import { PickNumberList, PickStatsSwitch, PlainPickList } from "./pick-list";
import { PlayerSheet } from "./player-sheet";
import { SpanFilling, SpanPanel, spanLabel } from "./span-range";
import { CalmChoices, CalmTop } from "./stat-table";
import { StatsTableView, TableChips, firstSort, type TableSort } from "./stats-table";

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
  const [reveal, setReveal] = useState(false);
  const { held, hide, q, table, lead, rows } = usePlayerNumbers(league, cast, points, reveal);
  // Stats' games: the season's table itself until a span is chosen (the same read), then that span's.
  const [span, setSpan] = useState<string | null>(null);
  const sq = useLeaguePlayers(league, hide, held.known, span);
  const shown = span ? (sq.data ?? table) : table;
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
          <CalmTop
            className="mt-2"
            who={{
              words: scope === "game" ? "This game" : `Whole ${leagueWord}`,
              narrowed: scope !== "game",
              label: "Whose players",
              panel: <CalmChoices label="Whose" data="pick-scope" value={scope} options={[{ id: "game", label: "This game" }, { id: "all", label: `Whole ${leagueWord}` }]} onPick={setScope} />,
            }}
            when={
              shown!.range
                ? {
                    words: spanLabel(span, shown!.spans ?? []),
                    narrowed: !!span,
                    label: "Which games",
                    bare: true,
                    panel: (
                      <SpanPanel
                        bare
                        value={span}
                        spans={shown!.spans ?? []}
                        range={shown!.range}
                        onPick={(v) => {
                          setSpan(v);
                          setSort(null);
                        }}
                      />
                    ),
                  }
                : null
            }
          />
          <div className="pt-2" />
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
          <p className="pt-2.5 text-detail text-muted-foreground" data-through>
            {[shown!.through, chip.qualify?.words].filter(Boolean).join(" · ")}
          </p>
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
                <span className="block truncate text-detail text-muted-foreground">{poolName}</span>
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

/**
 * The number a list of a sport's players leads with when nothing in a game says (the Players tab, BACKLOG 350): for a position, the
 * chip its players own (the chip whose top 30 hold the most of them: a quarterback's passing, a back's rushing), read from the league's
 * own numbers rather than a list per sport; for everyone, the sport's headline (its first chip's first column). `posOf`: a row's
 * position as the list says it.
 */
export function browseLead(table: StatsTable | null, pos: string | null, posOf: (r: TableRow) => string | null): TableCol | null {
  const chips = (table?.chips ?? []).filter((c) => c.cols.length);
  if (!chips.length) return null;
  if (!pos || !table?.rows.length) return chips[0].cols[0];
  let best = chips[0].cols[0];
  let most = -1;
  for (const c of chips) {
    const top = sortRows(table.rows, c, c.cols[0]).slice(0, 30);
    const n = top.filter((x) => posOf(x.row) === pos).length;
    if (n > most) {
      most = n;
      best = c.cols[0];
    }
  }
  return most > 0 ? best : chips[0].cols[0];
}

/** A row's position as the lists say it ("PK" is K, a team's defense DEF). */
const posWord = (r: TableRow) => (r.sub ? r.sub.toUpperCase().replace(/^PK$/, "K").replace(/^(DST|D\/ST)$/, "DEF") : null);

/**
 * A browsed list of a sport's players (the Players tab, Players by team: BACKLOG 350): each row's number from the league's leaders.
 * With a position chosen (`pos`), one column for all of them (browseLead's), bars against the best; with everyone, each row leads with
 * its own position's number (a quarterback's passing yards beside a back's rushing yards), said with its unit and no bar, since the
 * rows don't share a scale.
 */
export function useBrowseNumbers(league: string | null, cast: PickCandidate[], pos: string | null) {
  const nums = usePlayerNumbers(league ?? "", cast, headlinePoints(league));
  const single = pos ? browseLead(nums.table, pos, posWord) : null;
  // Each position's own number, worked out once per table.
  const byPos = useMemo(() => {
    const m = new Map<string, TableCol | null>();
    for (const r of nums.rows) {
      const k = posWord(r) ?? "";
      if (!m.has(k)) m.set(k, browseLead(nums.table, k || null, posWord));
    }
    return m;
  }, [nums.rows, nums.table]);
  const colOf = (r: TableRow): TableCol | null => single ?? byPos.get(posWord(r) ?? "") ?? null;
  const rowOf = useMemo(() => new Map(nums.rows.map((r) => [r.id, r])), [nums.rows]);
  const valueOf = (r: TableRow) => {
    const c = colOf(r);
    return c ? (sortRows([r], null, c)[0]?.value ?? null) : null;
  };
  return { table: nums.table, single, colOf, valueOf, rowOf };
}

/** The sport's headline number as what a list counts, when the game counts nothing of its own (a question nothing settles by a
 *  stat, the Players tab): its leaders' first chip's first column (football: touchdowns a game). */
export function headlinePoints(league: string | null): Record<string, number> {
  return (league ? sportOf(league)?.leaders?.chips[0]?.cols[0]?.of : null) ?? {};
}

/**
 * The numbers behind every list of a sport's players (BACKLOG 350: the picker's read, for lists that aren't a pick: the draft room,
 * the Players tab): the league's leaders (held before the first game you're hiding, unless `reveal`), the column that leads for what
 * the game counts (`points`, by the sport's keys: lead.ts), and each candidate's row (their line by name, else an empty one with
 * their own photo and position). `table` null while it comes; `lead` null for a sport with no leaders.
 */
export function usePlayerNumbers(league: string, cast: PickCandidate[], points: Record<string, number>, reveal = false) {
  const { games } = useLeagueWeek(league);
  const held = useHeldFrom(games);
  const hide = reveal ? null : held.from;
  const q = useLeaguePlayers(league, hide, held.known);
  const table = q.data ?? null;
  const sport = sportOf(league);
  const key = JSON.stringify(points);
  const lead = useMemo(() => {
    if (!sport?.leaders) return null;
    const l = leadOfMove({ get: { by: "draft", each: 1, order: "blind", own: "shared" }, score: { by: "stats", points: JSON.parse(key) }, count: { all: true } }, { moments: null, part: { singular: "game", plural: "games" }, sport: { stats: sport.stats, chips: sport.leaders.chips } });
    return l.kind === "table" ? l.col : null;
  }, [sport, key]);
  const rows = useMemo(() => rowsOf(table?.rows ?? [], cast), [table, cast]);
  return { held, hide, q, table, lead, rows };
}

/** Each candidate's row from a table's: the league's line for them (by name, their team's if two share it), else an empty one. Named as
 *  the Players tab names them (`short`: "Williams", "Broncos D/ST"), an initial first only where two here share one ("J. Williams"). */
export function rowsOf(lines: TableRow[], cast: PickCandidate[]): TableRow[] {
  const byName = new Map<string, TableRow[]>();
  for (const r of lines) byName.set(plain(r.name), [...(byName.get(plain(r.name)) ?? []), r]);
  const rows = cast.map((c) => {
    const all = byName.get(plain(c.name)) ?? [];
    const r = all.find((x) => c.team && x.tag?.name && c.team.endsWith(x.tag.name)) ?? all[0];
    return r ? { ...r, id: c.id, photo: r.photo ?? c.photo ?? null, sub: r.sub ?? c.position ?? null, out: c.out ?? null, athlete: r.id } : { id: c.id, name: c.name, short: castName({ name: c.name, role: c.position ?? "P" }), photo: c.photo ?? null, tag: null, sub: c.position ?? null, team: null, games: 0, stats: {}, out: c.out ?? null };
  }) as TableRow[];
  const n = new Map<string, number>();
  for (const r of rows) n.set(r.short, (n.get(r.short) ?? 0) + 1);
  return rows.map((r) => (n.get(r.short)! > 1 && r.short !== r.name ? { ...r, short: `${r.name[0]}. ${r.short}` } : r));
}
