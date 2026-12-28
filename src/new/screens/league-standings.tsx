"use client";

// A league's Standings and its Playoffs, two of Schedule's three (docs/design-round/look-league-spec.md; the history: league-standings-spec.md,
// schedule-merge-shape.md). Standings: every team in the league the way the league orders it, your group first, your team lit, its fans' faces; under each
// name whether they'd be in if it ended today, and by conference the line itself, after the last one in. Under your team's group, the call you make on
// where they finish. Playoffs: the bracket if it ended today, each league's own way in, then who's just out. A row opens that team's page.
//
// Both are results (every record, every place, the order itself), so they're held as one: with scores hidden, or a game in this league being watched as
// if live, your group's teams by name with the numbers covered, and one Show. Before the setting is known, the page's own shape.

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Eye } from "lucide-react";
import { useCurrentCouch, useHome, useLeagueStandings, useLeagueTeamList, useOwnCalls, useSportsRecordings, type WeekGame } from "../data";
import { Faces } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { SportsHead, TeamMark } from "../sports/parts";
import { clockOf, showScore, useHideSportsKnown, useNow, useShownScores } from "../sports/scores";
import { SeasonCallRow } from "../sports/season-call";
import { ShowAllSheet } from "../sports/shield";
import { gameName, showGames, useHeldGames } from "../sports/held";
import { openSports, useLeagueWeek } from "../sports/sheets";
import { answerOf, backWords, bracketOf, columnsOf, couchFirst, defaultView, inOrOut, notesOf, playoffFormat, playoffPicture, roundOf, splitsOf, viewOf, viewWords, type Bracket, type BracketSide, type Column, type InOut, type PictureRow, type ShownGroup, type Standings, type View } from "@/lib/sports/standings";
import type { LeagueNow } from "@/lib/sports/league-now";
import { ordinal, theTeams } from "@/lib/sports/team-season";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import { useTableTeams, type Team } from "./league-page";
import { teamKeyOf } from "@/lib/sports/team-badge";

const VIEW_KEY = (league: string) => `gys-standings-view:${league}`;
const shownKey = (league: string) => `standings:${league}`;

/** The view chosen for this league this visit (a per-viewer convenience: lost, it opens on the league's usual view). */
function useView(league: string, s: Standings | null): [View | null, (v: View) => void] {
  // Read once, in the browser (the table only draws after the client's read, so the server's render never differs).
  const [picked, setPicked] = useState<View | null>(() => {
    try {
      const v = sessionStorage.getItem(VIEW_KEY(league));
      return v === "group" || v === "parent" ? v : null;
    } catch {
      return null; // storage off (or the server): the league's usual view
    }
  });
  const pick = (v: View) => {
    setPicked(v);
    try {
      sessionStorage.setItem(VIEW_KEY(league), v);
    } catch {
      /* kept in memory for the visit */
    }
  };
  return [s ? (s.parents.length ? (picked ?? defaultView(s)) : "group") : null, pick];
}

/** What keeps a league's table from you: the games of its hold window you haven't seen (the spoiler shield, BACKLOG 427: this week, or the latest day), or
 *  one you're watching as if live, begun. Seen or shown, it shows. `known`: only once it can say, those games read too (a team's page said last night's
 *  record till they were in). */
function useTableHold(league: string, lnow: LeagueNow | null) {
  const { games, ready } = useHeldGames(league);
  const known = useHideSportsKnown() && ready;
  const shown = useShownScores();
  const now = useNow();
  const recordings = useSportsRecordings().data?.recordings;
  const recording = (recordings ?? []).find((r) => r.league === league && (!r.startsAt || Date.parse(r.startsAt) <= now)) ?? null;
  // Its name from this week's games ("Eagles at Jets"), so you can judge what showing the table would give away.
  const week = useLeagueWeek(league, lnow?.from ?? null, lnow?.to ?? null, !!recording);
  const recorded = recording ? week.games.find((g) => g.id === recording.game) : undefined;
  const watching = recording && !shown.has(shownKey(league)) ? (recording.name ?? (recorded ? gameName(recorded) : "a game")) : null;
  return { known, games, watching, held: games.length > 0 || !!watching };
}

/** The covered table: your group's teams by name (never by place: the order is a result), a hatch where their numbers are, and Show. */
function HeldTable({ league, group, hold, what }: { league: string; group: ShownGroup | null; hold: { games: WeekGame[]; watching: string | null }; what: string }) {
  const [asking, setAsking] = useState(false);
  const n = hold.games.length;
  const teams = [...(group?.rows ?? [])].map((r) => r.e).sort((a, b) => a.short.localeCompare(b.short));
  return (
    <section data-standings-hidden>
      <div className="mt-5 flex items-center gap-3">
        <p className="type-row min-w-0 flex-1">{n ? `${what} count ${n === 1 ? `${gameName(hold.games[0])}, which you haven’t seen` : `${n} games you haven’t seen`}` : `You’re watching ${hold.watching} as if live. ${what} would give it away`}</p>
        <button
          type="button"
          data-show-standings
          onClick={() => (n ? setAsking(true) : showScore(shownKey(league)))}
          className="nd-press inline-flex h-11 flex-none items-center gap-1.5 rounded-[3px] px-3.5 text-body-small font-bold outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground"
        >
          <Eye className="size-4" aria-hidden /> {n === 1 ? "Show it" : n ? "Show them" : "Show anyway"}
        </button>
      </div>
      {group && (
        <>
          <SportsHead>{group.name}</SportsHead>
          <ul className="overflow-hidden rounded-[4px] bg-card">
            {teams.map((e) => (
              <li key={e.team} className="flex min-h-[52px] items-center gap-2.5 border-t border-border px-3 first:border-t-0">
                <TeamMark abbr={e.abbreviation ?? e.short.slice(0, 3)} color={e.color} alt={e.alt} size="sm" team={teamKeyOf(league, e.team)} />
                <span className="type-row min-w-0 flex-1 truncate">{e.short}</span>
                <span aria-hidden className="held-hatch h-6 w-28 flex-none rounded-[3px]" />
              </li>
            ))}
          </ul>
        </>
      )}
      <ShowAllSheet open={asking} onOpenChange={setAsking} names={hold.games.map(gameName)} onShow={() => showGames(hold.games, league)} />
    </section>
  );
}

/** The league's standings; where the provider has no table, its teams by name. */
export function LeagueStandings({ league, name, lnow }: { league: string; name: string; lnow: LeagueNow | null }) {
  const q = useLeagueStandings(league);
  const s = q.data?.standings ?? null;
  const hold = useTableHold(league, lnow);
  const { teams, meId, ready } = useTableTeams(league);
  const [view, setView] = useView(league, s);
  const byTeam = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const groups = useMemo(() => {
    if (!s || !view) return [];
    return couchFirst(viewOf(s, view), (id) => {
      const t = byTeam.get(id);
      return { fans: t?.followers.length ?? 0, yours: !!t?.followers.some((f) => f.id === meId) };
    });
  }, [s, view, byTeam, meId]);
  const over = !!lnow && !lnow.on;
  const isIn = useMemo(() => inOrOut(league, s, over), [league, s, over]);
  const parts = useMemo(() => new Map((playoffPicture(league, s) ?? []).map((p) => [p.id, p])), [league, s]);
  const words = s ? viewWords(s) : null;
  const columns = s ? columnsOf(s, over) : [];
  const notes = s ? notesOf(s) : [];

  if (!hold.known || q.isLoading || !ready) return <Skeleton />;
  if (q.isError)
    return (
      <p data-standings-failed className="type-body mt-6">
        The standings didn&rsquo;t load.{" "}
        <button type="button" onClick={() => void q.refetch()} className="nd-press inline-flex h-11 items-center font-semibold underline underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-foreground">
          Try again
        </button>
      </p>
    );
  if (!s || !groups.length)
    return (
      <>
        <SportsHead>Every team</SportsHead>
        <TeamList league={league} name={name} fansOf={(id) => byTeam.get(id)?.followers ?? []} meId={meId} />
      </>
    );
  if (hold.held) return <HeldTable league={league} group={groups[0]} hold={hold} what="The standings" />;
  // The team of yours whose group is first: its call is under it.
  const yours = groups[0].rows.map((r) => byTeam.get(r.e.team)).filter((t): t is Team => !!t && t.followers.some((f) => f.id === meId));
  const mine = yours.find((t) => t.followers.some((f) => f.id === meId && f.myTeam)) ?? yours[0] ?? null;
  const main = mainOf(teams, meId);
  return (
    <div data-standings={view} className="pb-4">
      {main && <Answer league={league} s={s} team={main} meId={meId} over={over} />}
      {groups.map((g, i) => (
        <section key={g.id} data-standings-group={g.id}>
          <SportsHead
            className={i ? "" : "!mt-6"}
            aside={
              i === 0 && words && view ? (
                // The other way to read it, on the first head's line.
                <button
                  type="button"
                  data-standings-view={view}
                  onClick={() => setView(view === "group" ? "parent" : "group")}
                  className="nd-press -my-3 inline-flex h-11 items-center gap-0.5 text-body-small font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-foreground"
                >
                  By {(view === "group" ? words.parent : words.group).toLowerCase()} <ChevronRight className="size-4" aria-hidden />
                </button>
              ) : null
            }
          >
            {g.name}
          </SportsHead>
          <Table g={g} blocks={view === "parent" ? blocksOf(g, parts.get(g.id), over) : null} columns={columns} league={league} byTeam={byTeam} meId={meId} notes={notes.length > 0} isIn={isIn} head={isIn.size ? (over ? `How ${s.season ?? "it"} finished` : "If it ended today") : null} />
          {i === 0 && mine && lnow?.on && <Finish league={league} team={mine} />}
        </section>
      ))}
      {notes.length > 0 && (
        <ul data-standings-notes className="mt-4 flex flex-col gap-1.5">
          {notes.map((n) => (
            <li key={n.text} className="flex items-center gap-2 text-detail text-muted-foreground">
              <Swatch color={n.color} />
              {n.text}
            </li>
          ))}
        </ul>
      )}
      <AsOf at={s.asOf} />
    </div>
  );
}

const AsOf = ({ at }: { at: string }) => (
  <p data-standings-asof className="type-small mt-4 text-muted-foreground">
    From ESPN · as of {clockOf(at)}
  </p>
);

/** The answer first: whether your team would make it, in a sentence, with your face by it; opening its page. */
export function Answer({ league, s, team, meId, over, round = false, className = "mt-4" }: { league: string; s: Standings; team: Team; meId: string; over: boolean; /** Over the bracket: who they'd play. */ round?: boolean; className?: string }) {
  const a = (round ? roundOf : answerOf)(league, s, team.id, over);
  if (!a) return null;
  return (
    <button
      type="button"
      data-answer={team.id}
      onClick={() => openSports({ kind: "team", league, team: team.id })}
      className={`nd-press flex min-h-[72px] w-full items-center gap-3 rounded-[4px] bg-card px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-foreground ${className}`}
    >
      <TeamMark abbr={team.abbreviation ?? team.short.slice(0, 3)} color={team.color} alt={team.alt} size="md" team={teamKeyOf(league, team.id)} />
      <span className="min-w-0 flex-1">
        <b className="type-head block text-balance">{a.says}</b>
        <small className="type-small mt-0.5 block text-muted-foreground">{a.under}</small>
      </span>
      <span className="ml-0.5 flex-none">
        <Faces marks={team.followers.map((f) => ({ userId: f.id, name: f.name, you: f.id === meId }))} size={22} max={2} ground="var(--card)" />
      </span>
    </button>
  );
}

/** Your team here: the one you say is yours, else the first you follow. */
const mainOf = (teams: Team[], meId: string): Team | null => {
  const mine = teams.filter((t) => t.followers.some((f) => f.id === meId));
  return mine.find((t) => t.followers.some((f) => f.id === meId && f.myTeam)) ?? mine[0] ?? null;
};

/** Where your team finishes: the one call a season (sports/season-call.tsx), beside the standings it's about. `told`: every game of theirs may be told. */
export function Finish({ league, team, told = true }: { league: string; team: Pick<Team, "id" | "short" | "abbreviation" | "color" | "alt">; told?: boolean }) {
  const now = useNow();
  const own = useOwnCalls(league, [team.id]);
  const couch = useCurrentCouch(useHome().data);
  return (
    <div data-finish={team.id} data-couch={couch ? "yes" : undefined} className="mt-2">
      <SeasonCallRow league={league} team={{ id: team.id, short: team.short, abbreviation: team.abbreviation, color: team.color, alt: team.alt }} season={own.data?.schedules[team.id] ?? []} call={own.data?.seasons.find((c) => c.team === team.id) ?? null} told={told} now={now} loading={own.isLoading} />
    </div>
  );
}

function Skeleton() {
  return (
    <div aria-busy data-standings-loading className="mt-5 animate-pulse motion-reduce:animate-none">
      {[4, 4].map((n, i) => (
        <div key={i} className="mb-7">
          <div className="mb-2.5 h-6 w-32 rounded-[3px] bg-secondary" />
          <div className="rounded-[4px] bg-card" style={{ height: 32 + n * 58 }} />
        </div>
      ))}
    </div>
  );
}

function Swatch({ color }: { color: string | null }) {
  return <i aria-hidden className="size-2 flex-none rounded-[2px]" style={{ background: color ?? "var(--muted-foreground)" }} />;
}

/** Yours in a list that has lines of its own (where the league cuts it): the lighter grey without its white rule, which read as one of them. */
const LIT = "border-t border-border bg-foreground/[0.13] first:border-t-0";

const GRID = "grid [grid-template-columns:var(--cols-s)] min-[360px]:[grid-template-columns:var(--cols)]";
const LAST = "max-[359px]:hidden";

/** A column's width: the record wider (W-L-T), soccer's short numbers narrower. */
const widthOf = (c: Column) => (c.key === "record" ? (/-OT$/.test(c.label) ? "54px" : "44px") : c.key === "gp" ? "28px" : c.key === "streak" ? "57px" : "38px");

/** A conference's table cut where the league cuts it: the ones in, a play-in's, the rest; hockey's by its divisions, then its wild cards. The line falls
 *  before the first block that's out. */
type Block = { key: string; label: string | null; line: boolean; teams: Set<string> };
function blocksOf(g: ShownGroup, part: { divisions?: { name: string; rows: PictureRow[] }[]; leaders: PictureRow[]; wild: PictureRow[]; playIn: PictureRow[] } | undefined, over: boolean): Block[] | null {
  if (!part) return null;
  const set = (rows: PictureRow[]) => new Set(rows.map((r) => r.e.team));
  const inn: Block[] = part.divisions
    ? [...part.divisions.map((d) => ({ key: d.name, label: d.name, line: false, teams: set(d.rows) })), { key: "wild", label: part.divisions.length ? "Wild cards" : null, line: false, teams: set(part.wild) }]
    : [{ key: "in", label: null, line: false, teams: set([...part.leaders, ...part.wild]) }];
  const playIn: Block[] = part.playIn.length ? [{ key: "play-in", label: "Play-in", line: true, teams: set(part.playIn) }] : [];
  const had = new Set([...inn, ...playIn].flatMap((b) => [...b.teams]));
  return [...inn, ...playIn, { key: "out", label: over ? "Missed the playoffs" : "Out if it ended today", line: true, teams: new Set(g.rows.map((r) => r.e.team).filter((t) => !had.has(t))) }].filter((b) => b.teams.size);
}

function Table(p: { g: ShownGroup; blocks: Block[] | null; columns: Column[]; league: string; byTeam: Map<string, Team>; meId: string; notes: boolean; isIn: Map<string, { is: InOut; words: string; clinched: boolean }>; head: string | null; /** The one team lit (its own page): else yours are. */ lit?: string; /** What a row opens: else that team's page. */ onRow?: (team: string) => void; children?: ReactNode }) {
  const { g, columns } = p;
  // On the narrowest phones the last column gives its place to the names.
  const cols = (cs: Column[]) => `${p.notes ? "30px" : "20px"} 30px minmax(0,1fr) ${cs.map(widthOf).join(" ")}`;
  const grid = { "--cols": cols(columns), "--cols-s": cols(columns.slice(0, -1)) } as CSSProperties;
  const seenNotes = new Set<string>();
  const row = (r: ShownGroup["rows"][number], place: number | null, first: boolean) => (
    <Row key={r.e.team} brief={!!p.blocks} r={r} place={place} grid={grid} columns={columns} league={p.league} team={p.byTeam.get(r.e.team)} meId={p.meId} lit={p.lit} onRow={p.onRow} notes={p.notes} first={first} said={p.isIn.get(r.e.team) ?? null} noteWords={!!r.e.note && !seenNotes.has(r.e.note.text) && !!seenNotes.add(r.e.note.text)} />
  );
  return (
    <div className="overflow-hidden rounded-[4px] bg-card">
      <div aria-hidden className={`type-label ${GRID} items-center gap-x-2 border-b border-border px-3 pb-1.5 pt-2.5 text-muted-foreground`} style={grid}>
        <span />
        <span className="col-span-2 text-detail font-semibold normal-case tracking-normal">{p.head}</span>
        {columns.map((c, i) => (
          <span key={c.key} className={`flex justify-end whitespace-nowrap tracking-[0.02em] ${i === columns.length - 1 ? LAST : ""}`}>
            {c.label}
          </span>
        ))}
      </div>
      <ol>
        {p.blocks
          ? p.blocks.flatMap((b) => {
              // Inside a division's block, its own order (its three places); everywhere else, the conference's.
              const rows = g.rows.filter((r) => b.teams.has(r.e.team));
              const ordered = b.key === b.label ? [...rows].sort((x, y) => [...b.teams].indexOf(x.e.team) - [...b.teams].indexOf(y.e.team)) : rows;
              return [
                b.label && (
                  <li key={`cut-${b.key}`} data-standings-cut={b.key} className={`flex h-8 items-end gap-2.5 px-3 pb-1.5 ${b.line ? "border-t-2 border-edge" : "border-t border-border first:border-t-0"}`}>
                    <b className={`type-kicker ${b.line ? "text-foreground" : "text-muted-foreground"}`}>{b.label}</b>
                  </li>
                ),
                ...ordered.map((r, i) => row(r, b.key === b.label ? i + 1 : b.key === "wild" ? null : r.place, i === 0 && b === p.blocks![0])),
              ];
            })
          : g.rows.map((r, i) => row(r, r.place, i === 0))}
      </ol>
      {p.children}
    </div>
  );
}

function Row(p: {
  r: ShownGroup["rows"][number];
  place: number | null;
  grid: CSSProperties;
  columns: Column[];
  league: string;
  team: Team | undefined;
  meId: string;
  lit?: string;
  onRow?: (team: string) => void;
  notes: boolean;
  first: boolean;
  said: { is: InOut; words: string; clinched: boolean } | null;
  /** The first row of a soccer place says its name (the colour alone carried it: WCAG 1.4.1). */
  noteWords: boolean;
  /** The table's own cuts say in or out, and the seed's beside it: under a name only what they don't (clinched, how far back). */
  brief: boolean;
}) {
  const { e } = p.r;
  const fans = p.team?.followers ?? [];
  const yours = p.lit ? p.lit === e.team : fans.some((f) => f.id === p.meId);
  const gone = p.said?.is === "gone";
  // A leader's games behind as a dash, not a hyphen (it read as a missing value).
  const value = (c: Column) => ((c.key === "record" ? e.record : c.key === "gb" && p.r.gb !== undefined ? p.r.gb : e.stats[c.key]) ?? "").replace(/^-$/, "—");
  const said = !p.brief || !p.said ? p.said?.words : p.said.clinched ? p.said.words.replace(/ · .*$/, "") : p.said.is === "gone" || p.said.is === "out" ? p.said.words : "";
  const under = said ?? (p.noteWords && e.note ? e.note.text : e.clinch === "in" ? "In" : e.clinch === "out" ? "Out" : null);
  const aria = [`${p.place ? `${p.place}. ` : ""}${e.short}`, under, ...p.columns.map((c) => `${c.label} ${value(c)}`), fans.length ? `followed by ${fans.map((f) => (f.id === p.meId ? "you" : f.name)).join(", ")}` : null].filter(Boolean).join(", ");
  return (
    <li className={yours ? LIT : "border-t border-border first:border-t-0"}>
      <button
        type="button"
        data-standing-row={e.team}
        data-yours={yours || undefined}
        data-in={p.said?.is}
        aria-label={`${aria}. Their page`}
        onClick={() => (p.onRow ? p.onRow(e.team) : openSports({ kind: "team", league: p.league, team: e.team }))}
        className={`nd-press ${GRID} ${p.brief && !under && !fans.length ? "min-h-11 py-1" : "min-h-[54px] py-1.5"} w-full items-center gap-x-2 px-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground`}
        style={p.grid}
      >
        <span className={`type-num flex items-center justify-center gap-1 text-num-row ${p.first || yours ? "text-foreground" : "text-muted-foreground"}`}>
          {p.notes && (e.note ? <Swatch color={e.note.color} /> : <i className="size-2 flex-none" aria-hidden />)}
          {p.place ?? ""}
        </span>
        <TeamMark abbr={e.abbreviation ?? e.short.slice(0, 3)} color={e.color} alt={e.alt} size="sm" team={teamKeyOf(p.league, e.team)} />
        <span className={`type-row min-w-0 ${yours ? "font-extrabold" : ""} ${gone ? "text-muted-foreground" : ""}`}>
          <FitName px={15} least={12}>
            {e.short}
          </FitName>
        </span>
        {/* The sport's deciding numbers in ink, the rest muted. */}
        {p.columns.map((c, i) => (
          <span key={c.key} className={`type-num whitespace-nowrap text-right leading-none ${i === p.columns.length - 1 ? LAST : ""} ${c.strong ? "text-body text-foreground" : c.key === "streak" && /^W/.test(value(c)) ? "text-num-row text-good" : "text-num-row text-muted-foreground"}`}>
            {value(c)}
          </span>
        ))}
        {(fans.length > 0 || under) && (
          <span className="col-start-3 col-end-[-1] mt-0.5 flex min-w-0 items-center gap-2">
            {fans.length > 0 && <Faces marks={fans.map((f) => ({ userId: f.id, name: f.name, you: f.id === p.meId }))} size={18} max={3} ground="var(--card)" />}
            {under && (
              <span className={`type-small min-w-0 truncate ${p.said?.clinched || p.said?.is === "in" ? "font-semibold" : "text-muted-foreground"}`}>
                {/* What's settled in green; the seed beside it can still move. */}
                {p.said?.clinched ? <span className="text-good">{under.split(" · ")[0]}</span> : under}
                {p.said?.clinched && under.includes(" · ") ? <span className="font-normal text-muted-foreground">{under.slice(under.indexOf(" · "))}</span> : null}
              </span>
            )}
          </span>
        )}
      </button>
    </li>
  );
}

/**
 * Every team by name, where the provider has no standings (docs/PLAN-sports-polish.md step 6): a page that says "Every team is
 * below" always has them, each row opening that team's page (where its Follow is), the couch's fans beside it.
 */
function TeamList({ league, name, fansOf, meId }: { league: string; name: string; fansOf: (id: string) => { id: string; name: string }[]; meId: string }) {
  const q = useLeagueTeamList(league);
  const teams = q.data?.teams ?? [];
  if (q.isLoading) return <Skeleton />;
  if (!teams.length)
    return (
      <p data-standings-none className="type-body text-muted-foreground">
        {`${name}’s teams show here once ESPN lists them.`}
      </p>
    );
  return (
    <ul data-team-list={teams.length} className="overflow-hidden rounded-[4px] bg-card">
      {teams.map((t) => {
        const fans = fansOf(t.id);
        const yours = fans.some((f) => f.id === meId);
        return (
          <li key={t.id} className={yours ? "chosen" : "border-t border-border first:border-t-0"}>
            <button
              type="button"
              data-standing-row={t.id}
              data-yours={yours || undefined}
              aria-label={`${t.name}${fans.length ? `, followed by ${fans.map((f) => (f.id === meId ? "you" : f.name)).join(", ")}` : ""}. Their page`}
              onClick={() => openSports({ kind: "team", league, team: t.id })}
              className="nd-press flex min-h-[52px] w-full items-center gap-2.5 px-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
            >
              <TeamMark abbr={t.abbreviation ?? t.short.slice(0, 3)} color={t.color} alt={t.alt} size="sm" team={`team:${league}:${t.id}`} />
              <span className="type-row min-w-0 flex-1 truncate">{t.name}</span>
              {fans.length > 0 && <Faces marks={fans.map((f) => ({ userId: f.id, name: f.name, you: f.id === meId }))} size={18} max={3} ground="var(--card)" />}
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** A team's record and its place in its group, in words, where the table may be told; null while it's held or unread. */
export function useTeamPlace(league: string, lnow: LeagueNow | null, team: string): { record: string | null; place: string | null } | null {
  const hold = useTableHold(league, lnow);
  const s = useLeagueStandings(league).data?.standings ?? null;
  const told = hold.known && !hold.held;
  return useMemo(() => {
    for (const g of s && told ? viewOf(s, "group") : []) {
      const i = g.rows.findIndex((r) => r.e.team === team);
      if (i >= 0) return { record: g.rows[i].e.record ?? null, place: g.rows.length > 1 ? `${ordinal(g.rows[i].place ?? i + 1)} in ${g.name.replace(/ Division$/, "")}` : null };
    }
    return null;
  }, [s, told, team]);
}

/**
 * Where a team stands, on its page: its group's rows round it (the one above, its own, the one below), each opening that team, its own the whole table; and
 * under them how it does at home, away and lately, the numbers the table has no room for. Nothing while the table's held: the order is a result.
 */
export function TeamStanding({ league, lnow, team }: { league: string; lnow: LeagueNow | null; team: string }) {
  const q = useLeagueStandings(league);
  const s = q.data?.standings ?? null;
  const hold = useTableHold(league, lnow);
  const { teams, meId, ready } = useTableTeams(league);
  const nav = useNav();
  const byTeam = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const over = !!lnow && !lnow.on;
  const isIn = useMemo(() => inOrOut(league, s, over), [league, s, over]);
  if (!hold.known || q.isLoading || !ready)
    return (
      <div aria-busy className="animate-pulse motion-reduce:animate-none">
        <div className="mb-2.5 mt-7 h-6 w-32 rounded-[3px] bg-secondary" />
        <div className="h-[250px] rounded-[4px] bg-card" />
      </div>
    );
  const g = s ? viewOf(s, "group").find((x) => x.rows.some((r) => r.e.team === team)) : null;
  if (!s || !g || hold.held) return null;
  const i = g.rows.findIndex((r) => r.e.team === team);
  // All of a small division (its leader's what the others are behind); of hockey's eight, the ones round it.
  const few = g.rows.length <= 5 ? g.rows.length : 3;
  const from = Math.max(0, Math.min(i - 1, g.rows.length - few));
  const all = `${paths.league(league, "schedule")}?view=standings`;
  const splits = splitsOf(g.rows[i].e, league);
  return (
    <section data-team-standing={i + 1}>
      <SportsHead
        aside={
          <NavLink href={all} data-team-standings className="nd-press -my-3 inline-flex h-11 items-center gap-0.5 text-body-small font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-foreground">
            Standings <ChevronRight className="size-4" aria-hidden />
          </NavLink>
        }
      >
        {g.name.replace(/ Division$/, "")}
      </SportsHead>
      <Table
        g={{ ...g, rows: g.rows.slice(from, from + few) }}
        blocks={null}
        columns={columnsOf(s, over)}
        league={league}
        byTeam={byTeam}
        meId={meId}
        notes={false}
        isIn={isIn}
        head={isIn.size ? (over ? `How ${s.season ?? "it"} finished` : "If it ended today") : null}
        lit={team}
        onRow={(id) => (id === team ? nav.push(all) : openSports({ kind: "team", league, team: id }))}
      >
        {splits.length > 0 && (
          <dl data-team-splits={splits.length} className="grid grid-cols-4 gap-x-2 gap-y-2.5 border-t-2 border-border px-3 py-3">
            <div className="type-row col-span-4">{`${theTeams(g.rows[i].e.short)} season`}</div>
            {splits.map((x) => (
              <div key={x.label} className="flex min-w-0 flex-col-reverse justify-end gap-1">
                <dt className="text-badge leading-tight text-muted-foreground">{x.label}</dt>
                <dd className="type-num whitespace-nowrap text-num-row leading-none">{x.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </Table>
    </section>
  );
}

// ---------- the playoffs ----------

/** Whether a league has a playoff picture to draw (a known format, every team seeded): Schedule offers its Playoffs only then. */
export function useHasPicture(league: string): boolean {
  const s = useLeagueStandings(league).data?.standings ?? null;
  return useMemo(() => !!playoffPicture(league, s), [league, s]);
}

/**
 * The playoffs as things stand (the user, 2026-12-06: "so we know whos in the wildcard, whos clinched what, whos in the hunt"): the bracket if it ended
 * today, your conference first, your team lit in it; then who's just out and how far back, and the ones who are gone, folded with their number. Out of
 * season, how the last one began. Held as the standings are (one Show for both).
 */
export function PlayoffPicture({ league, name, lnow }: { league: string; name: string; lnow: LeagueNow | null }) {
  const q = useLeagueStandings(league);
  const s = q.data?.standings ?? null;
  const hold = useTableHold(league, lnow);
  const { teams, meId, ready } = useTableTeams(league);
  const [outOpen, setOutOpen] = useState<Set<string>>(new Set());
  const byTeam = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const brackets = useMemo(() => new Map((bracketOf(league, s) ?? []).map((b) => [b.id, b])), [league, s]);
  const parts = useMemo(() => {
    const p = playoffPicture(league, s) ?? [];
    // The couch's conference first (whole parts move; their seeds never do).
    const weight = (x: (typeof p)[number]) => {
      const all = [...x.leaders, ...(x.divisions ?? []).flatMap((d) => d.rows), ...x.wild, ...x.playIn, ...x.hunt, ...x.out];
      return all.some((r) => byTeam.get(r.e.team)?.followers.some((f) => f.id === meId)) ? 2 : all.some((r) => byTeam.has(r.e.team)) ? 1 : 0;
    };
    return [...p].sort((a, b) => weight(b) - weight(a));
  }, [league, s, byTeam, meId]);
  if (!hold.known || q.isLoading || !ready) return <Skeleton />;
  if (q.isError || !parts.length) return <p data-picture-none className="type-body mt-6 text-muted-foreground">{q.isError ? "The playoffs didn’t load." : `${name}’s bracket shows here once every team has played.`}</p>;
  if (hold.held) {
    const mine = s && couchFirst(viewOf(s, defaultView(s)), (id) => ({ fans: byTeam.get(id)?.followers.length ?? 0, yours: !!byTeam.get(id)?.followers.some((f) => f.id === meId) }))[0];
    return <HeldTable league={league} group={mine ?? null} hold={hold} what="The playoffs" />;
  }
  const over = !!lnow && !lnow.on;
  // What a league ranks by, beside a name: hockey's points, everybody else's record.
  const points = !!playoffFormat(league, s)?.points;
  const ranks = (r: PictureRow) => (points && r.e.stats.pts != null ? `${r.e.stats.pts} pts` : r.e.record);
  // Once they've begun, this is how they started (the standings' seeds): said so, and in the past.
  const begunAlready = over || lnow?.stage === "post";
  const when = begunAlready ? [over ? s?.season : null, over && s?.season ? "how they started" : "How they started"].filter(Boolean).join(" · ") : "If it ended today";
  const out = (rows: PictureRow[]) => (
    <ul className="overflow-hidden rounded-[4px] bg-card">
      {rows.map((r) => {
        const fans = byTeam.get(r.e.team)?.followers ?? [];
        const yours = fans.some((f) => f.id === meId);
        const back = r.clinched === "Eliminated" ? null : backWords(r);
        return (
          <li key={r.e.team} className={yours ? LIT : "border-t border-border first:border-t-0"}>
            <button
              type="button"
              data-picture-row={r.e.team}
              data-yours={yours || undefined}
              onClick={() => openSports({ kind: "team", league, team: r.e.team })}
              className="nd-press flex min-h-[54px] w-full items-center gap-2.5 px-3 py-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
            >
              <TeamMark abbr={r.e.abbreviation ?? r.e.short.slice(0, 3)} color={r.e.color} alt={r.e.alt} size="sm" team={teamKeyOf(league, r.e.team)} />
              <span className="min-w-0 flex-1">
                <span className={`type-row block ${yours ? "font-extrabold" : ""} ${r.clinched === "Eliminated" ? "text-muted-foreground" : ""}`}>
                  <FitName px={15} least={12}>
                    {r.e.short}
                  </FitName>
                </span>
                {(fans.length > 0 || back) && (
                  <span className="mt-0.5 flex min-w-0 items-center gap-2">
                    {fans.length > 0 && <Faces marks={fans.map((f) => ({ userId: f.id, name: f.name, you: f.id === meId }))} size={18} max={3} ground="var(--card)" />}
                    {back && <span className="type-small min-w-0 text-muted-foreground">{back}</span>}
                  </span>
                )}
              </span>
              <span className="type-num flex-none text-right text-num-row text-muted-foreground">{ranks(r)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
  const main = mainOf(teams, meId);
  return (
    <div data-picture className="pb-4">
      {main && s && <Answer league={league} s={s} team={main} meId={meId} over={over} round />}
      {parts.map((p, i) => {
        const b = brackets.get(p.id);
        return (
          <section key={p.id} data-picture-part={p.id}>
            <SportsHead className={i ? "mt-10" : "!mt-6"} aside={i === 0 ? when : null}>
              {p.name}
            </SportsHead>
            {b && <BracketView b={b} league={league} byTeam={byTeam} meId={meId} reseeds={b.meets === null && b.byes.length === 1} past={begunAlready} ranks={ranks} />}
            {p.hunt.length > 0 && (
              <>
                <h3 className="type-label mb-2 mt-6 text-muted-foreground">{over ? "Missed out" : "Just missing out"}</h3>
                {out(p.hunt)}
              </>
            )}
            {p.out.length > 0 && (
              <>
                <button
                  type="button"
                  data-picture-out={p.out.length}
                  aria-expanded={outOpen.has(p.id)}
                  onClick={() => setOutOpen((o) => new Set(o.has(p.id) ? [...o].filter((x) => x !== p.id) : [...o, p.id]))}
                  className="nd-press mt-3 flex min-h-11 w-full items-center gap-2 text-row font-semibold focus-visible:outline-2 focus-visible:outline-foreground"
                >
                  {`${p.out.length} ${over ? "missed out" : "can’t make it"}`}
                  <ChevronDown className={`ml-auto size-4 text-muted-foreground transition-transform motion-reduce:transition-none ${outOpen.has(p.id) ? "rotate-180" : ""}`} aria-hidden />
                </button>
                {outOpen.has(p.id) && <div className="motion-safe:animate-[nd-fade-in_.2s_ease-out_both]">{out(p.out)}</div>}
              </>
            )}
          </section>
        );
      })}
      {s && <AsOf at={s.asOf} />}
    </div>
  );
}

/** A pairing's height with the gap under it: each side a 44 px target. */
const PAIR = 88;
const GAP = 10;

/**
 * A conference's bracket at a phone's width: its first round down the left, each pairing one box with the better side on top (it's at home),
 * a line from each to who its winner plays on the right. Drawn for how each league goes on: football's three into one that rests and the two others;
 * baseball's two, each to a team that rests; basketball's and hockey's two by two. Your team's side is lit.
 */
function BracketView({ b, league, byTeam, meId, reseeds, past, ranks }: { b: Bracket; league: string; byTeam: Map<string, Team>; meId: string; reseeds: boolean; /** They've been played. */ past: boolean; /** What each is ranked by, in words. */ ranks: (r: PictureRow) => string | null }) {
  const mineAt = (r: PictureRow | null) => !!r && !!byTeam.get(r.e.team)?.followers.some((f) => f.id === meId);
  const side = (x: BracketSide, k: number) => {
    const r = x.row;
    if (!r)
      return (
        <span key={k} className="flex h-11 items-center gap-2 border-t border-border px-2.5 first:border-t-0">
          <b className="type-num w-[22px] flex-none text-center text-num-row text-muted-foreground">{x.seed}</b>
          <span className="type-row min-w-0 truncate text-muted-foreground">{x.words}</span>
        </span>
      );
    const fans = byTeam.get(r.e.team)?.followers ?? [];
    return (
      <button
        key={k}
        type="button"
        data-bracket-team={r.e.team}
        data-yours={mineAt(r) || undefined}
        aria-label={`${x.seed ? `Seed ${x.seed}, ` : x.words ? `${x.words}, ` : ""}${r.e.short}, ${r.e.record ?? ""}. Their page`}
        onClick={() => openSports({ kind: "team", league, team: r.e.team })}
        className={`nd-press flex h-11 w-full items-center gap-1.5 px-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${mineAt(r) ? "bg-foreground/[0.13]" : ""} ${k ? "border-t border-border" : ""}`}
      >
        <b className={`type-num w-[22px] flex-none text-center text-muted-foreground ${x.seed == null ? "text-detail" : "text-num-row"}`}>{x.seed ?? x.words}</b>
        <TeamMark abbr={r.e.abbreviation ?? r.e.short.slice(0, 3)} color={r.e.color} alt={r.e.alt} size="xs" team={teamKeyOf(league, r.e.team)} />
        <span className="type-row min-w-0 flex-1">
          <FitName px={15} least={12}>
            {r.e.short}
          </FitName>
        </span>
        {fans.length > 0 && (
          <span className="mr-0.5 flex-none">
            <Faces marks={fans.map((f) => ({ userId: f.id, name: f.name, you: f.id === meId }))} size={18} max={1} ground="var(--card)" />
          </span>
        )}
        <span className="type-num flex-none text-detail text-muted-foreground max-[359px]:hidden">{ranks(r)}</span>
      </button>
    );
  };
  const box = (children: ReactNode, key: string, more = "") => (
    <div key={key} className={`overflow-hidden rounded-[4px] bg-card ${more}`}>
      {children}
    </div>
  );
  const n = b.pairs.length;
  const tall = n * PAIR + (n - 1) * GAP;
  const mid = (i: number) => i * (PAIR + GAP) + PAIR / 2;
  // Who each winner plays next, and where on the right it stands.
  // (One that rests stands level with the top of its pairing, so its words never run up into the heading.)
  const next: { at: number; from: number[]; body: ReactNode; lit?: boolean; top?: number }[] = b.meets
    ? b.meets.map(([x, y], i) => ({
        at: (mid(x) + mid(y)) / 2,
        from: [x, y],
        body: (
          <>
            {b.names && <b className="type-row block">{b.names[i]}</b>}
            <span className="type-small text-muted-foreground">{past ? "The winners met" : "The winners meet"}</span>
          </>
        ),
      }))
    : reseeds
      ? [
          { at: mid(0), top: 0, from: [0, 1, 2], body: <Rests r={b.byes[0]} league={league} line={past ? "Rested, then played the lowest seed left" : "Rests, then plays the lowest seed left"} />, lit: mineAt(b.byes[0]) },
          { at: mid(2), from: [], body: <span className="type-small text-muted-foreground">{past ? "The other two winners met" : "The other two winners meet"}</span> },
        ]
      : b.pairs.map((p, i) => ({ at: mid(i), top: i * (PAIR + GAP), from: [i], body: p.bye != null && b.byes[p.bye] ? <Rests r={b.byes[p.bye]} league={league} line={past ? "Rested, then played the winner" : "Rests, then plays the winner"} /> : null, lit: p.bye != null && mineAt(b.byes[p.bye] ?? null) }));
  return (
    <div data-bracket={b.id}>
      {b.playIn.length > 0 && (
        <>
          <h3 className="type-label mb-2 text-muted-foreground">Play-in</h3>
          <ul className="flex flex-col gap-2.5">
            {b.playIn.map((p) => (
              <li key={p.a.e.team} className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-center gap-3">
                {box([p.b, p.a].map((r, k) => side({ row: r, seed: r.seed, words: null }, k)), "pair")}
                <span className="type-small text-pretty text-muted-foreground">{past ? p.prize.replace(" plays ", " played ") : p.prize}</span>
              </li>
            ))}
          </ul>
          <h3 className="type-label mb-2 mt-6 text-muted-foreground">First round</h3>
        </>
      )}
      <div className="grid grid-cols-[minmax(0,1.5fr)_24px_minmax(0,1fr)]">
        <div className="flex flex-col" style={{ gap: GAP }}>
          {b.pairs.map((p, i) => box([p.home, p.away].map(side), `p${i}`))}
        </div>
        {/* The way on: a stub from each pairing, a line down them, a stub to who's next. */}
        <svg aria-hidden width="24" height={tall} className="stroke-edge" strokeWidth="2" fill="none">
          {next.map((x, i) => {
            const ys = x.from.map(mid);
            return (
              <g key={i}>
                {ys.map((y) => (
                  <path key={y} d={`M0 ${y}H12`} />
                ))}
                {ys.length > 0 && <path d={`M12 ${Math.min(...ys, x.at)}V${Math.max(...ys, x.at)}`} />}
                <path d={`M12 ${x.at}H24`} />
              </g>
            );
          })}
        </svg>
        <div className="relative" style={{ height: tall }}>
          {next.map((x, i) => (
            <div key={i} data-bracket-next={i} className={`absolute inset-x-0 flex flex-col justify-center rounded-[4px] px-2.5 py-2 ${x.top == null ? "-translate-y-1/2" : ""} ${x.lit ? "chosen" : "outline-1 -outline-offset-1 outline-border"}`} style={{ top: x.top ?? x.at, minHeight: x.top == null ? undefined : PAIR }}>
              {x.body}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** A team that sits out the first round, where its next game is. */
function Rests({ r, league, line }: { r: PictureRow | undefined; league: string; line: string }) {
  if (!r) return null;
  return (
    <button type="button" data-bracket-team={r.e.team} onClick={() => openSports({ kind: "team", league, team: r.e.team })} aria-label={`Seed ${r.seed}, ${r.e.short}: ${line}. Their page`} className="nd-press text-left focus-visible:outline-2 focus-visible:outline-foreground">
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <b className="type-num flex-none text-num-row text-muted-foreground">{r.seed}</b>
        <TeamMark abbr={r.e.abbreviation ?? r.e.short.slice(0, 3)} color={r.e.color} alt={r.e.alt} size="xs" team={teamKeyOf(league, r.e.team)} />
        <span className="type-row min-w-[52px] flex-1">
          <FitName px={15} least={12}>
            {r.e.short}
          </FitName>
        </span>
      </span>
      <small className="type-small mt-1 block text-pretty leading-tight text-muted-foreground">{line}</small>
    </button>
  );
}
