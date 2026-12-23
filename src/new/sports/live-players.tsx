"use client";

import { useMemo, useState } from "react";
import { Users } from "lucide-react";
import type { LiveGame } from "@/lib/sports/live";
import { countsOf, noteWords, statusesAt, type PlayerStatus } from "@/lib/sports/live-status";
import { surname } from "@/lib/sports/matchup-game";
import type { Play, Stats } from "@/lib/sports/sport";
import { teamInk } from "@/lib/sports/team-badge";
import type { StatsTable, TableChip, TableRow } from "@/lib/stats/table";
import { useLeaguePlayers } from "../data";
import { CastShell, type CastSide } from "../ui/cast-card";
import { FoldMark, type FoldChange, type FoldLineProps } from "../ui/fold";
import { CalmChoices, CalmTop } from "../stats/stat-table";
import { PlayerSheet } from "../stats/player-sheet";
import { SpanFilling, SpanPanel, spanLabel } from "../stats/span-range";
import { StatsTableView, TableChips, firstSort, type TableSort } from "../stats/stats-table";
import { useHeldFrom } from "./scores";
import type { ShelfDoor } from "../show/watch-overview";
import { headshotOf } from "./midgame/parts";
import { lineAt, SportsYoursRow, type Answer } from "./watch-yours";
import { useLeagueWeek } from "./sheets";
import type { Side } from "./live-strip";
import { whenOf } from "./play-words";

// A sport's Players card in the live view (docs/PLAN-watch-along-split.md W3; the mock's ph19, ph20, ph26, ph27, ph30), pinned first
// in the top's fold stack: forty-odd faces don't fit a rail, so folded it's one line saying who's hurt ("ARI 23 · SF 23 active", a Q
// chip in the chyron's line, an OUT chip in red). Opened (the shared shell, src/new/ui/cast-card.tsx): Status · Stats, counted to
// your moment ("At your Q2 2:19"). Status first: who's questionable or out and why (the game's injury report, then the plays' notes as
// they reach you: src/lib/sports/live-status.ts), then each team's players who've played. A change pops its chip and says itself on
// the line ("Purdy questionable to return"); with nothing waiting on you the card opens itself a while (src/new/ui/fold.tsx). Stats:
// the sport's chips and abbreviations (the league table's: stats-table.tsx), then Who (both teams or one) and When (the Players tab's
// range with This game first, the default while it's on, counted to your moment). Any row opens the player's page. Your players
// aren't marked, the same as the show's card.

/** The card's statuses and the line's words, on your clock: `plays` the ones that have reached you, `lines` each person's counts so far. */
export function usePlayersNow({ people, injuries, teams }: LiveGame, plays: Play[], lines: Record<string, Stats>, sides: Side[]) {
  return useMemo(() => playersAt({ people, injuries, teams }, plays, lines, sides), [injuries, plays, people, teams, lines, sides]);
}
export function playersAt({ people, injuries, teams }: Pick<LiveGame, "people" | "injuries" | "teams">, plays: Play[], lines: Record<string, Stats>, sides: Side[]) {
  const { list, latest } = statusesAt({ injuries, plays, people: Object.values(people), teams: teams.map((t) => ({ id: t.id, abbreviation: t.abbreviation })), lines });
  const status = new Map(list.map((x) => [x.id, x]));
  const out = new Set(list.filter((x) => x.kind === "out" || x.kind === "list").map((x) => x.id));
  // Who's played by your moment, each side's: people (a side's own line, football's "def:25", is the Stats side's, not a person's).
  const lined = Object.keys(lines).filter((id) => people[id] && Object.keys(lines[id]).length);
  const played = lined.filter((id) => !id.includes(":"));
  const per = sides.map((s) => ({ side: s, n: played.filter((id) => people[id].team === s.id && !out.has(id)).length }));
  const fact = played.length ? per.map((x) => `${x.side.abbr ?? x.side.short} ${x.n}`).join(" · ") + " active" : plays.length ? "Nobody's touched the ball yet" : "Before the start";
  const change: FoldChange | null = latest ? { key: latest.key, line: noteWords(latest.name, latest.kind) } : null;
  return { list, status, played, lined, counts: countsOf(list), fact, change };
}
export type PlayersNow = ReturnType<typeof usePlayersNow>;

/** A status's words in full, for a screen reader (the chip says "Q"). */
const SAID: Record<PlayerStatus["kind"], string> = { out: "out", doubtful: "doubtful", questionable: "questionable", hurt: "hurt on a play", list: "on a season-long list", other: "on the injury report" };

/** A status's chip: questionable in the chyron's line, out in red, the season's lists quiet. `pop`: the line's counts, which pop when
 *  they change (`n` remounts them); a row's chip just sits. */
function StatusChip({ text, kind, n, pop = false, label }: { text: string; kind: PlayerStatus["kind"] | "active"; n?: number | string; pop?: boolean; label?: string }) {
  const tone = kind === "out" ? "text-live bg-live/12" : kind === "questionable" || kind === "doubtful" || kind === "hurt" ? "text-chyron-line" : "text-muted-foreground";
  if (kind === "active") return <span className="flex-none text-detail text-muted-foreground">{text}</span>;
  return (
    <span key={n} data-status-chip={kind} className={`inline-flex h-[22px] flex-none items-center whitespace-nowrap rounded-[5px] px-[7px] text-[12px] font-extrabold outline-1 -outline-offset-1 outline-current ${pop ? "motion-safe:animate-[fold-pop_.46s_cubic-bezier(.3,1.6,.5,1)_both]" : ""} ${tone}`}>
      <span aria-hidden={label ? true : undefined}>{text}</span>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

/** The folded line: Players, who's active, and the Q and OUT counts. */
export function playersLine(now: PlayersNow): FoldLineProps {
  const { q, out } = now.counts;
  return {
    mark: (
      <FoldMark color="var(--color-secondary)">
        <Users className="text-foreground" />
      </FoldMark>
    ),
    name: "Players",
    fact: now.fact,
    right:
      q || out ? (
        <span data-players-chips className="flex items-center gap-1">
          {q > 0 && <StatusChip text={`${q} Q`} kind="questionable" n={`q${q}`} pop label={`, ${q} questionable`} />}
          {out > 0 && <StatusChip text={`${out} OUT`} kind="out" n={`o${out}`} pop label={`, ${out} out`} />}
        </span>
      ) : null,
  };
}

const initials = (name: string) =>
  name
    .replace(/\s+(Jr|Sr|II|III|IV)\.?$/, "")
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

/** A player's face: their headshot, else their initials on their team's colour (the name always beside it). */
function PlayerFace({ photo, name, side }: { photo: string | null; name: string; side: Side | null }) {
  if (photo)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- ESPN's headshots
      <img src={photo} alt="" className="size-9 flex-none rounded-[7px] bg-secondary object-cover object-top" />
    );
  const hex = side?.color ?? null;
  return (
    <span aria-hidden className="type-caption grid size-9 flex-none place-items-center rounded-[7px] text-[12.5px]" style={{ background: hex ? `#${hex}` : "var(--secondary)", color: hex ? teamInk(hex) : undefined }}>
      {initials(name)}
    </span>
  );
}

/** This game's chips: the sport's for one game. A number a game is the game's total ("YDS/G" is YDS), unless the chip has that total
 *  already; games played says nothing; nobody's set apart for playing too little (one game is all there is). */
const gameChips = (chips: TableChip[]): TableChip[] =>
  chips
    .map((c) => {
      const same = (a: Record<string, number>, b: Record<string, number>) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
      const totals = c.cols.filter((x) => !x.per);
      const cols = c.cols
        .filter((x) => !("GP" in x.of) && !(x.per === "game" && totals.some((t) => same(t.of, x.of))))
        .map((x) => (x.per === "game" ? { ...x, per: undefined, digits: 0, short: x.short.replace(/\/G$/i, ""), label: x.label.replace(/ (a|per) game$/i, "") } : x))
        .map((x) => ({ ...x, min: undefined }));
      return { ...c, qualify: undefined, cols };
    })
    .filter((c) => c.cols.length);

/** The numbers of a line's words added up, for who's done the most ("212 pass yds · 2 pass TD"). Kicks and returns are long yards that
 *  aren't what anybody means by it. */
const sizeOf = (line: string) => line.split(" · ").reduce((t, x) => t + (/punt|kick|ret\b/i.test(x) ? 0 : Number(/\d+(\.\d+)?/.exec(x)?.[0] ?? 0)), 0);
/** Whoever's played by your moment, whoever's done the most first. */
const byNight = (league: string, now: PlayersNow, lines: Record<string, Stats>) =>
  now.played
    .map((id) => ({ id, line: lineAt(id, lines, league, 3) }))
    .filter((x): x is { id: string; line: string } => !!x.line)
    .sort((a, b) => sizeOf(b.line) - sizeOf(a.line));
/** What a line's first number counts, in its last word ("176 pass yds" is yds). */
const unitOf = (line: string) => line.split(" · ")[0].split(" ").at(-1)!;
/** The players' door on the shelf: who's having the night, with their number ("Cousins 176 yds"). */
export function playersDoor(league: string, game: LiveGame, now: PlayersNow, lines: Record<string, Stats>): ShelfDoor {
  const best = byNight(league, now, lines)[0] ?? null;
  const name = best ? surname(game.people[best.id].name) : null;
  return {
    id: "players",
    label: "Players",
    width: best ? 114 : undefined,
    value: best ? (
      <>
        <span className="max-w-[60px] truncate text-detail font-semibold">{name}</span>
        <span className="type-num text-num-row">{/\d+(\.\d+)?/.exec(best.line)?.[0]}</span>
        <small className="text-badge font-bold text-muted-foreground">{unitOf(best.line)}</small>
      </>
    ) : null,
    aria: best ? `The players. ${game.people[best.id].name} leads: ${best.line}` : "The players",
    news: now.change?.key ?? "",
  };
}
/** The players on the shelf (ui/shelf.tsx), both sides in one row (the field over it stays, so there's a row's room): whoever's done the
 *  most by your moment first, each their face, surname, number, side and line. A tap opens Stats. */
export function PlayersPanel({ league, game, sides, now, lines, onOpen }: { league: string; game: LiveGame; sides: Side[]; now: PlayersNow; lines: Record<string, Stats>; onOpen: () => void }) {
  const { games } = useLeagueWeek(league);
  const held = useHeldFrom(games);
  const season = useLeaguePlayers(league, held.from, held.known, null).data ?? null;
  const byId = useMemo(() => new Map((season?.rows ?? []).map((r) => [r.id, r])), [season]);
  const answers = byNight(league, now, lines)
    .slice(0, 16)
    .map(({ id, line }): Answer => {
      const [p, r] = [game.people[id], byId.get(id)];
      const side = sides.find((s) => s.id === p.team);
      const name = surname(p.name);
      return { key: `p:${id}`, label: `${name}${r?.number ? ` #${r.number}` : ""}`, second: [side?.abbr, line.split(" · ")[0]].filter(Boolean).join(" · "), state: null, mark: { photo: r?.photo ?? headshotOf(league, id), name }, opens: "stats", person: { name, number: r?.number ?? null }, aria: `${p.name}, ${side?.short ?? ""}, ${line}` };
    });
  return <SportsYoursRow id="players" kicker="" answers={answers} league={league} waiting={null} door="Open Stats" onDoor={onOpen} onOpen={onOpen} onAnswer={onOpen} />;
}

export function PlayersCard({
  league,
  game,
  sides,
  now,
  lines,
  here,
  onFold,
  just,
}: {
  league: string;
  game: LiveGame;
  sides: Side[];
  now: PlayersNow;
  lines: Record<string, Stats>;
  /** Where you are in the game ("Q2 2:19"), or null before it starts. */
  here: string | null;
  onFold: () => void;
  just: boolean;
}) {
  const [side, setSide] = useState<CastSide>("faces");
  const [filter, setFilter] = useState("status");
  const sport = game.sport;
  // The league's season, for faces and the person's page (held through any game you're hiding, as the Players tab is).
  const { games } = useLeagueWeek(league);
  const held = useHeldFrom(games);
  const seasonQ = useLeaguePlayers(league, held.from, held.known, null);
  const season = seasonQ.data ?? null;
  const byId = useMemo(() => new Map((season?.rows ?? []).map((r) => [r.id, r])), [season]);
  const sideOf = (team: string | null) => sides.find((s) => s.id === team) ?? null;
  const names = useMemo(() => Object.fromEntries(sport.stats.map((s) => [s.key, { short: s.short, label: s.label }])), [sport]);
  // This game's rows: everyone who's played by your moment, their counts so far.
  const gameRows = useMemo<TableRow[]>(
    () =>
      now.lined.map((id) => {
        const p = game.people[id];
        const s = sides.find((x) => x.id === p.team) ?? null;
        const r = byId.get(id);
        return { id, name: p.name, short: r?.short ?? surname(p.name), photo: r?.photo ?? null, tag: s ? { label: s.abbr ?? s.short, colour: s.color ? `#${s.color}` : null, name: s.short } : null, sub: p.position ?? r?.sub ?? null, number: r?.number ?? null, team: p.team, games: 1, stats: { ...sport.full(lines[id] ?? {}), GP: 1 } };
      }),
    [now.lined, game.people, sides, byId, sport, lines]
  );

  // The sheet: the person's page, from either side.
  const [opened, setOpened] = useState<TableRow | null>(null);
  const [sheet, setSheet] = useState(false);
  const open = (id: string, fallback: TableRow) => {
    setOpened(byId.get(id) ?? fallback);
    setSheet(true);
  };

  const [team, setTeam] = useState("both");
  // When: This game while it's on (the default once anyone's played), else the season or a stretch of it.
  const [when, setWhen] = useState<"game" | "span" | null>(null);
  const onGame = (when ?? (now.played.length ? "game" : "span")) === "game";
  const [span, setSpan] = useState<string | null>(null);
  const spanQ = useLeaguePlayers(league, held.from, held.known && side === "stats" && !onGame && !!span, span);
  const spanRead = spanQ.data ?? null;
  const spanTable = span ? spanRead : season;
  const chips = onGame ? gameChips(season?.chips ?? sport.leaders?.chips ?? []) : (spanTable?.chips ?? sport.leaders?.chips ?? []);
  const [chipKey, setChipKey] = useState<string | null>(null);
  const chip = chips.find((c) => c.key === chipKey) ?? chips[0] ?? null;
  const [sort, setSort] = useState<TableSort | null>(null);
  const two = new Set(sides.map((s) => s.id));
  const statRows = (onGame ? gameRows : (spanTable?.rows ?? []).filter((r) => r.team && two.has(r.team))).filter((r) => team === "both" || r.team === team);
  const table: StatsTable = onGame ? { chips, rows: gameRows, through: "", word: "player", held: null, source: "ESPN", names } : (spanTable ?? { chips, rows: [], through: "", word: "player", held: null, source: null, names });
  const s = chip && sort && chip.cols.some((c) => c.id === sort.col) ? sort : chip ? firstSort(chip.cols[0], true) : null;
  const col = chip ? (chip.cols.find((c) => c.id === s?.col) ?? chip.cols[0]) : null;
  const teamWords = team === "both" ? "Both teams" : (sideOf(team)?.short ?? "One team");
  const whenWords = onGame ? "This game" : spanLabel(span, spanTable?.spans ?? season?.spans ?? []);
  const note = here ? `Counted to your ${here}` : "Counted as it reaches you";

  // Status: the filter, then who's hurt, then each team's who've played.
  const statusRow = (x: { id: string; name: string; team: string | null; position: string | null }, st: PlayerStatus | null) => {
    const sd = sideOf(x.team);
    const r = byId.get(x.id);
    const why = st ? (st.play ? whenOf(league, st.play) : st.why) : null;
    const sub = [x.position ?? r?.sub, sd?.abbr ?? sd?.short, why].filter(Boolean).join(" · ");
    const fallback: TableRow = { id: x.id, name: x.name, short: surname(x.name), photo: null, tag: sd ? { label: sd.abbr ?? sd.short, colour: sd.color ? `#${sd.color}` : null, name: sd.short } : null, sub: x.position, team: x.team, games: 0, stats: {} };
    return (
      <li key={x.id}>
        <button type="button" data-player-row={x.id} data-player-team={x.team ?? ""} data-player-status={st?.kind ?? "active"} onClick={() => open(x.id, fallback)} className="nd-press flex min-h-14 w-full items-center gap-3 border-t border-border py-2 text-left">
          <PlayerFace photo={r?.photo ?? null} name={x.name} side={sd} />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-row font-bold leading-tight">{x.name}</b>
            <small className="block truncate text-detail text-muted-foreground">{sub}</small>
          </span>
          {st ? <StatusChip text={st.chip} kind={st.kind} label={`${SAID[st.kind]}${/to return/.test(st.chip) ? " to return" : ""}`} /> : <StatusChip text="Active" kind="active" />}
        </button>
      </li>
    );
  };
  const order = new Map(sport.positions.map((p, i) => [p.key, i]));
  const byPlace = (a: string, b: string) => (order.get(game.people[a].position ?? "") ?? 99) - (order.get(game.people[b].position ?? "") ?? 99) || game.people[a].name.localeCompare(game.people[b].name);
  const hurt = now.list.filter((x) => filter === "status" || x.team === filter);
  const teamsShown = sides.filter((sd) => filter === "status" || sd.id === filter);

  return (
    <CastShell title="Players" count={here ? `At your ${here}` : null} side={side} first="Status" onSide={setSide} onFold={onFold} just={just} data={{ "data-players-card": side }}>
      {side === "faces" ? (
        <div data-players-status className="pt-1">
          <TableChips chips={[{ key: "status", label: "Status first", cols: [] }, ...sides.map((sd) => ({ key: sd.id, label: sd.abbr ?? sd.short, cols: [] }))]} value={filter} onPick={setFilter} label="Show" />
          <ul className="mt-2">
            {hurt.map((x) => statusRow(x, x))}
          </ul>
          {/* Then each team's who've played, under a quiet heading (sixty rows want a way to find a side). */}
          {teamsShown.map((sd) => {
            const ids = now.played.filter((id) => game.people[id].team === sd.id && !now.status.has(id)).sort(byPlace);
            if (!ids.length) return null;
            return (
              <section key={sd.id} data-players-team-rows={sd.id} aria-label={sd.short} className="mt-3">
                <h3 className="type-label flex items-center gap-2 py-1 text-muted-foreground">
                  <i aria-hidden className="size-2.5 rounded-[2px]" style={{ background: sd.color ? `#${sd.color}` : "var(--muted-foreground)" }} />
                  {(sd.abbr ?? sd.short).toUpperCase()}
                  <span className="font-sans text-[12px] font-normal normal-case tracking-normal">{ids.length} played</span>
                </h3>
                <ul>{ids.map((id) => statusRow(game.people[id], null))}</ul>
              </section>
            );
          })}
          {!hurt.length && !now.played.length && (
            <p className="pt-1 text-detail leading-snug text-muted-foreground">
              {filter === "status" ? "Nobody's on the injury report, and nobody's played yet. Who's in comes in here as the game reaches you." : `Nobody from ${sideOf(filter)?.short ?? "this team"} is on the report or has played yet.`}
            </p>
          )}
        </div>
      ) : !chip || !col || !s ? (
        <p className="pt-2 text-detail text-muted-foreground">This sport&apos;s numbers aren&apos;t here yet.</p>
      ) : (
        <div data-players-stats className="pt-1">
          <TableChips
            chips={chips}
            value={chip.key}
            label="Category"
            onPick={(k) => {
              setChipKey(k);
              setSort(null);
            }}
          />
          <CalmTop
            className="mt-2"
            who={{ words: teamWords, narrowed: team !== "both", label: "Whose players", panel: <CalmChoices label="Team" data="players-team" value={team} options={[{ id: "both", label: "Both teams" }, ...sides.map((sd) => ({ id: sd.id, label: sd.short }))]} onPick={setTeam} /> }}
            when={{
              words: whenWords,
              narrowed: !onGame,
              label: "Which games",
              bare: true,
              panel: season?.range ? (
                <SpanPanel
                  bare
                  value={span}
                  spans={season.spans ?? []}
                  range={season.range}
                  game={{ on: onGame, note, onPick: () => (setWhen("game"), setSort(null)) }}
                  onPick={(id) => {
                    setWhen("span");
                    setSpan(id);
                    setSort(null);
                  }}
                />
              ) : (
                <div className="pt-3">
                  <CalmChoices label="When" data="players-when" value={onGame ? "game" : "season"} options={[{ id: "game", label: "This game" }, { id: "season", label: "This season" }]} onPick={(v) => (setWhen(v === "game" ? "game" : "span"), setSpan(null), setSort(null))} />
                </div>
              ),
            }}
          />
          <div className="mt-2">
            {!onGame && spanTable?.held && <p data-held className="mb-2 rounded-[6px] bg-secondary px-3 py-2.5 text-[13.5px]">{spanTable.held.line}</p>}
            {!onGame && <SpanFilling filling={spanTable?.filling} />}
            {!onGame && !spanTable && (span ? spanQ.isError : seasonQ.isError) ? (
              <p className="py-3 text-detail text-muted-foreground">The season&apos;s numbers can&apos;t be read right now. This game&apos;s are still here: choose This game in When.</p>
            ) : !onGame && !spanTable ? (
              <div aria-busy className="flex flex-col gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-14 animate-pulse rounded-[6px] bg-secondary" />
                ))}
              </div>
            ) : (
              <StatsTableView table={table} chip={chip} rows={statRows} sort={s} onSort={setSort} sport ground="bg-card" restLabel={(n) => (onGame ? `Nothing here yet · ${n}` : `Not enough to rank · ${n}`)} onOpen={(r) => open(r.id, r)} data="players-table" />
            )}
            {onGame && !gameRows.length && <p className="pt-2 text-detail text-muted-foreground">Nobody&apos;s played yet: the numbers come in as the game reaches you.</p>}
          </div>
        </div>
      )}
      {chip && col && <PlayerSheet league={league} row={opened} chip={chip} col={col} hide={held.from} names={season?.names ?? names} open={sheet} onOpenChange={setSheet} />}
    </CastShell>
  );
}
