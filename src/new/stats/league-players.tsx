"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { playerMatches, type TableRow } from "@/lib/stats/table";
import { useLeaguePlayers } from "../data";
import { paths } from "../routes";
import { useLeagueWeek } from "../sports/sheets";
import { useHeldFrom } from "../sports/scores";
import { PlayerSheet } from "./player-sheet";
import { SpanFilling, SpanPanel, spanLabel } from "./span-range";
import { CalmChoices, CalmTop } from "./stat-table";
import { RowTag, StatsTableView, TableChips, TwoWay, firstSort, type TableSort } from "./stats-table";

// The league's Players tab (docs/PLAN-player-stats.md Phase 3; the journey's path 9, Conor midweek: "Who are the best receivers this
// year?"): find a player, a chip per category, the table sorted on its lead number, a player's page a tap away and Back to the list as
// it was. Every player's regular season from the league's leaders (src/lib/server/sports/leaders.ts), counted only through the games
// you've seen when you're hiding one (the first held game's start goes with the read), with Show the numbers for this visit.
//
// Two menus under the search: a team (the link's `?team=`, carried to and from the Schedule tab, where a team is its schedule: tap
// the Patriots, then Players, and it opens on theirs) and which games count (the season, or a stretch the league's calendar has:
// Last week, Last 4 weeks; Last 7, 15, 30 days; or any run of weeks or days on its range: span-range.tsx), the stretch counted from
// the league's kept finals while they're read. Finding a player finds a team's too ("patriots"), and a jersey number ("bills 17").

export function LeaguePlayers({ league }: { league: string }) {
  const { games } = useLeagueWeek(league);
  const held = useHeldFrom(games);
  const [reveal, setReveal] = useState(false);
  const hide = reveal ? null : held.from;
  const [span, setSpan] = useState<string | null>(null);
  const q = useLeaguePlayers(league, hide, held.known, span, true);
  const table = q.data ?? null;
  // BACKLOG 472 (the user, 2026-12-13: "scroll thru projected individual stats, then toggle actual", Yahoo's): where the league has
  // projections, one switch at the top: Actual (the games counted, whichever span) or Projected (this week's, p<week>: leaders.ts).
  const [projId, setProjId] = useState<string | null>(null);
  const offered = table?.spans?.find((x) => /^p\d+$/.test(x.id)) ?? null;
  if (offered && offered.id !== projId) setProjId(offered.id);
  const projected = !!span && /^p\d+$/.test(span);
  const [actualSpan, setActualSpan] = useState<string | null>(null);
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
    // A name, a team or a jersey number ("bills 17"; the user, 2026-12-12).
    return find.trim() ? all.filter((r) => playerMatches(find, { name: r.name, number: r.number, teams: [r.tag?.name, r.tag?.label] })) : all;
  }, [table, find, team]);
  const chosenTeam = teams.find((t) => t.id === team) ?? null;

  if (q.isError) return <p className="pt-6 text-detail text-muted-foreground">The players can&apos;t be read right now. Try again in a while.</p>;
  if (!table || !chip) {
    if (table && !table.chips.length) return <p className="pt-6 text-detail text-muted-foreground">This league&apos;s numbers aren&apos;t here yet.</p>;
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
  // Who's ranked is said under a ranking, never on its own under an empty list or one with no numbers in it (held).
  const through = [table.through, rows.some((r) => r.games > 0) ? chip.qualify?.words : null].filter(Boolean).join(" · ");
  const nobody = find.trim() ? `Nobody here matches “${find.trim()}”.` : table.rows.length ? `None of the ${chosenTeam?.name ?? "team"}’s players in these games.` : span ? "Nobody has played in these games yet." : "Nobody has played this season yet.";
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
      {projId && (
        <div className="pt-3">
          <TwoWay
            value={projected ? "proj" : "actual"}
            label="Actual or projected"
            data="proj-switch"
            options={[
              { id: "actual", label: "Actual" },
              { id: "proj", label: (table?.spans?.find((x) => x.id === projId)?.label ?? "Projected") },
            ]}
            onPick={(v) => {
              if (v === "proj") {
                setActualSpan(projected ? actualSpan : span);
                setSpan(projId);
              } else setSpan(actualSpan);
              setSort(null);
            }}
          />
        </div>
      )}
      {/* The calm top (docs/PLAN-watch-along-split.md W7): the categories, then Team and When as two buttons, each opening its panel. */}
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
      <CalmTop
        className="mt-2"
        ground="page"
        who={{
          words: chosenTeam?.name ?? "All teams",
          narrowed: !!chosenTeam,
          label: "Team",
          panel: (
            <CalmChoices
              label="Team"
              data="team-filter"
              value={team ?? "all"}
              options={[{ id: "all", label: "All teams" }, ...teams.map((t) => ({ id: t.id, label: <TeamPill row={t.row} name={t.name} /> }))]}
              onPick={(v) => setTeam(v === "all" ? null : v)}
            />
          ),
        }}
        when={
          table.range
            ? {
                words: table.lastSeason ? "Last season" : spanLabel(span, table.spans ?? []),
                narrowed: !!span,
                label: "Which games",
                bare: true,
                panel: (
                  <SpanPanel
                    bare
                    value={span}
                    spans={table.spans ?? []}
                    range={table.range}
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
      {table.lastSeason && (
        <p data-last-season className="pb-1 pt-1 text-detail text-muted-foreground">
          <b className="font-semibold text-foreground">Last season&rsquo;s numbers.</b> Nobody has played this season yet.
        </p>
      )}
      <SpanFilling filling={table.filling} />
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
        nobody={nobody}
        restLabel={(n) => `Not enough to rank · ${n}`}
        onOpen={(r) => {
          setOpen(r);
          setSheet(true);
        }}
      />
      <p className="pt-3 text-detail text-muted-foreground" data-through>
        {[through, table.source && table.rows.length ? `Numbers from ${table.source}` : null].filter(Boolean).join(" · ")}
      </p>
      <PlayerSheet league={league} row={open} chip={chip} col={col} hide={hide} names={table.names ?? {}} open={sheet} onOpenChange={setSheet} />
    </div>
  );
}

/** A team in the Team panel: its tag on its colour and its name, so thirty teams read at a glance. */
function TeamPill({ row, name }: { row: TableRow; name: string }) {
  return (
    <>
      <RowTag row={row} sport />
      <span className="sr-only">{name}</span>
    </>
  );
}
