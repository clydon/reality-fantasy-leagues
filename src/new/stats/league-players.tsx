"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, ListFilter, Search, X } from "lucide-react";
import { sportOf } from "@/lib/sports";
import { kindOf, seasonBar, type LookBy } from "@/lib/sports/leaders";
import { playerMatches, ranked, sortRows, valueOf, type TableChip, type TableCol, type TableRow } from "@/lib/stats/table";
import { useLeaguePlayers, useLeagueRosters } from "../data";
import { paths } from "../routes";
import { SportsHead } from "../sports/parts";
import { useLeagueWeek } from "../sports/sheets";
import { useHeldFrom } from "../sports/scores";
import { HeldBy, HurtTag, PlayerLine } from "./player-line";
import { PlayerSheet } from "./player-sheet";
import { SpanFilling, SpanPanel, spanLabel } from "./span-range";
import { CalmChoices } from "./stat-table";
import { RowTag, StatsTableView, TableChips, firstSort, type TableSort } from "./stats-table";

// The league's Players tab (docs/design-round/look-league-spec.md; docs/PLAN-player-stats.md Phase 3): who's good, who's ours, who's hurt, found by name,
// by team, by position. It opens on the leaders: the first few at each thing the sport counts, a face and a number, whose he is on the couch. Our picks: the
// players the couch's games have, yours first, each with the number that matters at his position. A position: everyone at it, the whole table, sorted on
// that number, its other numbers beside it and the other kinds a chip away. A player opens his page.
//
// Every player's regular season from the league's leaders (src/lib/server/sports/leaders.ts), counted only through the games you've seen when you're
// hiding one (the first held game's start goes with the read), with Show the numbers for this visit. Which team (the link's `?team=`, carried to and from
// the Schedule tab) and which games (the season, or a stretch the league's calendar has: span-range.tsx) fold behind one button on the search's line, as
// Schedule's which games do. Where the league has projections, one switch over the first list: Actual, or this week's projected (the user, 2026-12-13).

/** How many of a list the leaders open on. */
const TOP = 3;
/** How many at a position have to have any of a kind of number for it to be offered there. */
const FEW = 5;
const NOBODY: LookBy[] = [];

export function LeaguePlayers({ league }: { league: string }) {
  const { games } = useLeagueWeek(league);
  const held = useHeldFrom(games);
  const [reveal, setReveal] = useState(false);
  const hide = reveal ? null : held.from;
  const [span, setSpan] = useState<string | null>(null);
  const q = useLeaguePlayers(league, hide, held.known, span, true);
  const table = q.data ?? null;
  const book = useLeagueRosters(league).data ?? null;
  const by = sportOf(league)?.leaders?.by ?? NOBODY;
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
    return [...out.values()].sort((a, b) => a.row.tag!.label.localeCompare(b.row.tag!.label));
  }, [table, teamsSeen]);
  if (teams.length > teamsSeen.size) setTeamsSeen(new Map(teams.map((t) => [t.id, t])));
  // Which list: the leaders, ours, a position, or one of the sport's kinds of number ("c:rushing", from the leaders' See all).
  const [list, setList] = useState<string>("leaders");
  const [chipKey, setChipKey] = useState<string | null>(null);
  const [sort, setSort] = useState<TableSort | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [find, setFind] = useState("");
  const [open, setOpen] = useState<{ row: TableRow; chip: TableChip; col: TableCol } | null>(null);
  const [sheet, setSheet] = useState(false);
  const inTeam = useMemo(() => (table?.rows ?? []).filter((r) => !team || r.team === team), [table, team]);
  const chosenTeam = teams.find((t) => t.id === team) ?? null;
  // A whole season's lists take the league's own bar for its leaders; a stretch has its own few, and a projection none.
  const chips = useMemo(() => (span ? (table?.chips ?? []) : seasonBar(table?.chips ?? [], table?.rows ?? [])), [table, span]);
  const leads = useLeads(league, chips, inTeam);

  if (q.isError) return <p className="type-body pt-6 text-muted-foreground">The players can&rsquo;t be read right now. Try again in a while.</p>;
  if (table && !table.chips.length) return <p className="type-body pt-6 text-muted-foreground">This league&rsquo;s players show here once ESPN has their numbers.</p>;
  if (!table) return <Loading />;

  const chipOf = (key: string | null | undefined) => chips.find((c) => c.key === key) ?? null;
  // The number that matters for him: his position's, else (a position the sport doesn't look at) the first list he has anything in.
  const mattersOf = (r: TableRow): { chip: TableChip; col: TableCol; say: string } | null => {
    const kind = kindOf(by, r.sub);
    const own = chipOf(kind?.chip);
    const chip = own ?? chips.find((c) => (valueOf(c.cols[0], r) ?? 0) > 0) ?? null;
    return chip ? { chip, col: chip.cols[0], say: own ? (kind!.whole ?? kind!.say) : chip.cols[0].label.toLowerCase() } : null;
  };
  const show = (row: TableRow, chip: TableChip, col: TableCol) => {
    setOpen({ row, chip, col });
    setSheet(true);
  };
  // The games of yours these are in: one says nothing, more than one is said on each.
  const inGames = [...new Set(Object.values(book?.have ?? {}).flatMap((hs) => hs.find((h) => h.you)?.games ?? []))];
  // Held with nothing before it to tell: every number's covered.
  const covered = !!table.held && !table.rows.some((r) => r.games > 0);
  const line = (r: TableRow, o: { full?: boolean; yours?: boolean } = {}) => {
    const m = mattersOf(r);
    return <PlayerLine key={r.id} {...o} row={r} col={m?.col ?? null} value={m ? valueOf(m.col, r) : null} unit={m?.say} book={book} cover={covered} onOpen={() => m && show(r, m.chip, m.col)} />;
  };
  const position: LookBy | null = by.find((b) => `p:${b.key}` === list) ?? null;
  const pickList = (k: string) => {
    setList(k);
    setChipKey(null);
    setSort(null);
    setFind("");
  };
  const finding = find.trim();
  const projWeek = (table.spans?.find((x) => x.id === projId)?.label ?? "").replace(/^Projected · /, "");
  const toggle = projId && (
    // BACKLOG 472 (the user, 2026-12-13: "scroll thru projected individual stats, then toggle actual", Yahoo's).
    <span role="radiogroup" aria-label="This season's or projected" data-proj-switch={projected ? "proj" : "actual"} className="inline-grid h-[50px] flex-none grid-flow-col rounded-[3px] bg-card p-[3px]">
      {[
        ["actual", "Season"],
        ["proj", "Projected"],
      ].map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={(id === "proj") === projected}
          data-two-way={id}
          onClick={() => {
            if ((id === "proj") === projected) return;
            if (id === "proj") {
              setActualSpan(span);
              setSpan(projId);
            } else setSpan(actualSpan);
            setSort(null);
          }}
          className={`nd-press rounded-[2px] px-3 text-body-small font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${(id === "proj") === projected ? "chosen" : "text-muted-foreground"}`}
        >
          {label}
          {/* (Its week, where there's room: one game's numbers, not a season's.) */}
          {id === "proj" && projWeek && <span className="max-[359px]:hidden">{` ${projWeek}`}</span>}
        </button>
      ))}
    </span>
  );
  const which = [chosenTeam ? `The ${chosenTeam.name}` : null, span && !projected ? spanLabel(span, table.spans ?? []) : null].filter(Boolean).join(" · ");

  const titleOf = (c: TableChip) => sportOf(league)?.leaders?.titles?.[c.key] ?? (projected ? c.cols[0].label.replace(/ a game$/, "") : c.cols[0].label);
  // A sport's own order of players: its positions', then the number that matters at each, the best first.
  const at = (r: TableRow) => {
    const i = by.findIndex((b) => b === kindOf(by, r.sub));
    return i < 0 ? by.length : i;
  };
  // (An earned run average's best is its lowest; somebody with no games is after everybody.)
  const worth = (r: TableRow) => {
    const col = mattersOf(r)?.col;
    const v = col && r.games ? valueOf(col, r) : null;
    return v == null ? -1e9 : col!.better === "lower" ? -v : v;
  };
  const inOrder = (xs: TableRow[], first?: (r: TableRow) => boolean) => [...xs].sort((a, b) => Number(!first?.(a)) - Number(!first?.(b)) || at(a) - at(b) || worth(b) - worth(a) || a.name.localeCompare(b.name));

  let body: ReactNode;
  // What's counted, where a list is a table: beside the switch, his position's own first.
  let kinds: TableChip[] = [];
  let counted = "";
  if (finding) {
    // A name, a team or a jersey number ("bills 17"; the user, 2026-12-12): the ones somebody here has, then by position.
    const found = inOrder(inTeam.filter((r) => playerMatches(finding, { name: r.name, number: r.number, teams: [r.tag?.name, r.tag?.label] })), (r) => !!book?.have[r.id]);
    body = found.length ? <div className="mt-4 overflow-hidden rounded-[4px] bg-card">{found.slice(0, 40).map((r) => line(r, { full: true }))}</div> : <p className="type-body mt-6 text-muted-foreground">{`Nobody here matches “${finding}”.`}</p>;
  } else if (list === "ours" || (covered && list === "leaders")) {
    // (Who leads is a result too: with everything held, whose they are is what the page can say.)
    const mine = inTeam.filter((r) => book?.have[r.id]?.some((h) => h.you));
    const theirs = inTeam.filter((r) => book?.have[r.id] && !book.have[r.id].some((h) => h.you));
    body =
      mine.length || theirs.length ? (
        <>
          {/* A team in each of your games: one list says it's yours, more than one says which. */}
          {mine.length > 0 &&
            (inGames.length > 1
              ? inGames.map((g) => {
                  const his = mine.filter((r) => book?.have[r.id]?.some((h) => h.you && h.games.includes(g)));
                  return his.length ? (
                    <Lines key={g} data={`yours-${g}`} title={`Yours · ${g}`}>
                      {inOrder(his).map((r) => line(r, { yours: true }))}
                    </Lines>
                  ) : null;
                })
              : <Lines title="Your picks">{inOrder(mine).map((r) => line(r, { yours: true }))}</Lines>)}
          {theirs.length > 0 && <Lines title="Your friends’ picks">{inOrder(theirs).map((r) => line(r))}</Lines>}
        </>
      ) : (
        <p data-ours-none className="type-body mt-6 text-muted-foreground">{chosenTeam ? `Nobody here has any of the ${chosenTeam.name}.` : "Players you and your friends draft show here, with whose they are."}</p>
      );
  } else if (list === "leaders") {
    body = leads.length ? (
      leads.map(({ c, top }) => (
        <Lines key={c.key} data={c.key} title={titleOf(c)}>
          {top.slice(0, TOP).map((x) => (
            <PlayerLine key={x.row.id} row={x.row} col={c.cols[0]} value={x.value} book={book} onOpen={() => show(x.row, c, c.cols[0])} />
          ))}
          {top.length > TOP && (
            <button type="button" data-leaders-all={c.key} onClick={() => pickList(`c:${c.key}`)} className="nd-press flex min-h-12 w-full items-center gap-2 border-t border-border px-3 text-left text-row font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
              See all <span className="type-num text-num-row text-muted-foreground">{top.length}</span>
              <ChevronRight className="ml-auto size-[18px] text-muted-foreground" aria-hidden />
            </button>
          )}
        </Lines>
      ))
    ) : (
      <p className="type-body mt-6 text-muted-foreground">{chosenTeam ? `None of the ${chosenTeam.name} have played in these games.` : "Nobody has played in these games yet."}</p>
    );
  } else {
    // A position's, or one kind of number's: the table.
    const chip = chipOf(chipKey) ?? chipOf(position?.chip) ?? chipOf(list.replace(/^c:/, "")) ?? chips[0];
    const rows = position ? inTeam.filter((r) => position.is.includes((r.sub ?? "").toUpperCase())) : inTeam;
    const s = sort && chip.cols.some((c) => c.id === sort.col) ? sort : firstSort(chip.cols[0], true);
    const col = chip.cols.find((c) => c.id === s.col) ?? chip.cols[0];
    // His position's own number first, then the sport's other kinds that position has any of (a quarterback's rushing, never his tackles).
    const own = chipOf(position?.chip);
    const some = (c: TableChip) => table.rows.filter((r) => position!.is.includes((r.sub ?? "").toUpperCase()) && ranked(c, c.cols[0], r) && !!valueOf(c.cols[0], r)).length >= FEW;
    kinds = own ? [own, ...chips.filter((c) => c !== own && some(c))] : chips;
    counted = chip.key;
    body = (
      <>
        <h2 className="sr-only">{position ? position.label : titleOf(chip)}</h2>
        <div className="pt-2" />
        <StatsTableView
          table={table}
          chip={chip}
          rows={rows}
          sort={s}
          onSort={setSort}
          sport
          bars={false}
          mark={(r) => (
            <>
              <HurtTag hurt={book?.hurt[r.id]} />
              <HeldBy holders={book?.have[r.id]} size={16} />
            </>
          )}
          nobody={chosenTeam ? `None of the ${chosenTeam.name} here.` : "Nobody has played in these games yet."}
          restLabel={(n) => `Everyone else · ${n.toLocaleString("en-US")}`}
          onOpen={(r) => show(r, chip, col)}
        />
      </>
    );
  }

  return (
    <div data-league-players={finding ? "find" : list} className="pt-3">
      <div className="flex gap-2">
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-[4px] px-3 text-muted-foreground outline-1 -outline-offset-1 outline-edge focus-within:outline-2 focus-within:outline-foreground">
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
            <button type="button" aria-label="Clear" onClick={() => setFind("")} className="-mr-2 grid size-11 flex-none place-items-center">
              <X className="size-4" aria-hidden />
            </button>
          )}
        </label>
        <button
          type="button"
          data-filter-toggle
          data-filtered={which || undefined}
          aria-expanded={filtersOpen}
          aria-label="Which team and which games"
          onClick={() => setFiltersOpen(!filtersOpen)}
          className={`nd-press relative grid size-11 flex-none place-items-center rounded-[4px] outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground ${filtersOpen ? "bg-secondary text-foreground" : which ? "text-foreground" : "text-muted-foreground"}`}
        >
          <ListFilter className="size-5" aria-hidden />
          {which && <i aria-hidden className="absolute right-1.5 top-1.5 size-2 rounded-full bg-foreground ring-2 ring-background" />}
        </button>
      </div>
      {filtersOpen && (
        <div data-player-filters className="mt-2 rounded-[4px] bg-card pb-2 motion-safe:animate-[nd-fade-in_.2s_ease-out_both]">
          {table.range && (
            <div className="px-3">
              <SpanPanel
                bare
                value={projected ? actualSpan : span}
                spans={(table.spans ?? []).filter((x) => !/^p\d+$/.test(x.id))}
                range={table.range}
                onPick={(v) => {
                  setSpan(v);
                  setSort(null);
                }}
              />
            </div>
          )}
          <div className="border-t border-border p-3 first:border-t-0">
            <CalmChoices label="Team" data="team-filter" value={team ?? "all"} options={[{ id: "all", label: "All" }, ...teams.map((t) => ({ id: t.id, label: <TeamPill row={t.row} name={t.name} /> }))]} onPick={(v) => setTeam(v === "all" ? null : v)} />
          </div>
        </div>
      )}
      {!filtersOpen && which && (
        <p data-players-only className="mt-2 flex min-h-11 items-center gap-2 text-body-small">
          <span className="min-w-0 flex-1 truncate font-semibold">{which}</span>
          <button type="button" data-filter-clear onClick={() => (setTeam(null), projected ? setActualSpan(null) : setSpan(null))} className="nd-press h-11 flex-none px-1 font-semibold underline underline-offset-[3px]">
            Everyone
          </button>
        </p>
      )}
      <div className="mt-3">
        <TableChips
          chips={[{ key: "leaders", label: "Leaders", cols: [] }, { key: "ours", label: "Our picks", cols: [] }, ...by.map((b) => ({ key: `p:${b.key}`, label: b.label, cols: [] }))]}
          value={finding ? "" : covered && list === "leaders" ? "ours" : list.startsWith("c:") ? "leaders" : list}
          label="Which players"
          tall
          onPick={pickList}
          again
        />
      </div>
      {table.lastSeason && (
        <p data-last-season className="type-row mt-4">{`Nobody has played yet. These are ${table.lastSeason}’s.`}</p>
      )}
      <SpanFilling filling={table.filling} />
      {table.held && (
        <div data-held className="mt-4 flex items-center gap-3">
          <p className="type-row min-w-0 flex-1">{covered ? "The numbers count a game you’re hiding" : table.held.line}</p>
          {table.held.show && (
            <button type="button" data-show-numbers onClick={() => setReveal(true)} className="nd-press inline-flex h-11 flex-none items-center rounded-[3px] px-3.5 text-body-small font-bold outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground">
              Show them
            </button>
          )}
        </div>
      )}
      {/* Season or projected, and a table's kinds of number, on one line: the same place whatever's listed. */}
      {!finding && (toggle || kinds.length > 1) && (
        <div data-players-counted className="mt-3 flex items-center gap-2">
          {toggle}
          {kinds.length > 1 && (
            <div className="-mr-4 min-w-0 flex-1 overflow-hidden [&>div]:mx-0 [&>div]:pl-0">
              <TableChips chips={kinds} value={counted} label="What’s counted" tall onPick={(k) => (setChipKey(k), setSort(null))} />
            </div>
          )}
        </div>
      )}
      {body}
      <p className="type-small pt-4 text-muted-foreground" data-through>
        {[table.through, table.source && table.rows.length ? `Numbers from ${table.source}` : null].filter(Boolean).join(" · ")}
      </p>
      {open && <PlayerSheet league={league} row={open.row} chip={open.chip} col={open.col} hide={hide} names={table.names ?? {}} open={sheet} onOpenChange={setSheet} />}
    </div>
  );
}

/** Each kind of number's list, best first: whoever has any of it. */
function useLeads(league: string, chips: TableChip[], rows: TableRow[]) {
  return useMemo(() => {
    const order = sportOf(league)?.leaders?.order;
    return (order ? order.flatMap((k) => chips.filter((c) => c.key === k)) : chips)
      .map((c) => ({ c, top: sortRows(rows, c, c.cols[0], { flip: firstSort(c.cols[0], true).flip, then: c.cols[1] ?? null }).filter((x) => x.rank !== null && (x.value ?? 0) !== 0) }))
      .filter((b) => b.top.length);
  }, [league, chips, rows]);
}

/** A list's head and its panel. */
function Lines({ title, data, children }: { title: string; data?: string; children: ReactNode }) {
  return (
    <section data-player-lines={data ?? title}>
      <SportsHead className="!mt-6">{title}</SportsHead>
      <div className="overflow-hidden rounded-[4px] bg-card">{children}</div>
    </section>
  );
}

function Loading() {
  return (
    <div aria-busy className="animate-pulse pt-3 motion-reduce:animate-none">
      <div className="h-11 rounded-[4px] bg-card" />
      <div className="mt-3 flex gap-1.5">
        {[88, 68, 124, 130].map((w) => (
          <div key={w} className="h-11 flex-none rounded-[3px] bg-card" style={{ width: w }} />
        ))}
      </div>
      {[0, 1].map((i) => (
        <div key={i}>
          <div className="mb-2.5 mt-6 h-6 w-48 rounded-[3px] bg-secondary" />
          <div className="h-[228px] rounded-[4px] bg-card" />
        </div>
      ))}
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
