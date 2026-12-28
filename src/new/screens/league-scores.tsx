"use client";

// A league's Schedule (Casual first Round 1: docs/design-round/casual-r1-spec.md "Schedule"; docs/PLAN-sport-show.md slice 3; it was
// Scores, docs/PLAN-sports-couch.md B1): the league's By Week (football) or by day (the NBA, NHL, MLB, soccer), now by default. A
// sticky switcher under the league's bar, your team's game in a section of its own (sports/team-game.tsx), then the games a day at a time, two across
// (sports/game-card.tsx), the last of an odd day the width of the row (the user, 2026-12-26: "I think we can have a two column view, it's too much scrolling
// just to see schedule and your picks"; docs/design-round/schedule-two-shape.md). Filter chips (All · Your teams · Couch's · a division or conference, its sheet
// also listing each division's teams, a tap opening that team's schedule) fold behind the funnel at the end of the Scores · Standings · Playoffs row. Kickoff
// order everywhere, never by state, so where a game sits tells nothing to someone hiding scores. Finals show their score (the sports pages' rule, B1's
// decision 2); hidden, a game that has begun says only when it started, and one Show all shows the chosen week's.
//
// The league's landing since This week was retired (the user, 2026-12-06: "it feels redundant. start with schedule (and scores)";
// docs/design-round/schedule-merge-shape.md): your move's strip on top, then Scores · Standings · Playoffs (the user: "standings
// should go in schedule, the standings should be a playoff picture tab too"), and Your teams on top (the user: "your followed teams
// should be at the top of the schedule"), then the days, in each the games you play first.
// Under a game, in rows of its own on its tile: Watch along where it's on, your games on it, who's watching, the couch's to join, its talk.

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, Funnel, MessageCircle } from "lucide-react";
import { dayNow, inDay } from "@/lib/sports/schedule-day";
import { eastDay, theTeams } from "@/lib/sports/team-season";
import { useCurrentCouch, useHome, useLaps, useLeagueStandings, useMySportsGames, useRoomCounts, useTeamSchedule, useWatching, type JoinGame, type OpenLap, type WeekGame } from "../data";
import { JoinGameSheet } from "../couch/join-game";
import { LapRow, LapSheet, useOpenLap } from "../sports/lap";
import type { GameLook } from "./league-page";
import { StakeFoot, StakeHead, useMatchups } from "../sports/your-games";
import { Answer, LeagueStandings, PlayoffPicture, useHasPicture } from "./league-standings";
import { NavLink, useNav } from "../nav";
import { useSearchParams } from "next/navigation";
import { TeamSchedulePane } from "./team-page";
import { paths } from "../routes";
import { SportsLabel, TeamMark } from "../sports/parts";
import { Sheet } from "../ui/sheet";
import type { Fan } from "../sports/scorebug";
import { begun, isOn, useGameScores, useHideSports, useHideSportsKnown, useNow } from "../sports/scores";
import { LobbyRow, onGame, useLobbyDoor, useOnNow } from "../sports/lobbies";
import { ShieldRow, ShowAllSheet } from "../sports/shield";
import { gameName, showGames, useHeldGames } from "../sports/held";
import { LeagueDays, useLeagueWeek } from "../sports/sheets";
import { MoveStrip, useGameCards, useTableTeams } from "./league-page";
import type { LeagueNow } from "@/lib/sports/league-now";
import { answerOf, viewWords, type Standings } from "@/lib/sports/standings";
import { teamKeyOf } from "@/lib/sports/team-badge";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const md = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
const weekdayOf = (d: string) => WEEKDAYS[new Date(`${d}T12:00:00Z`).getUTCDay()];
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const mondayOf = (d: string) => addDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
/** Today in the East, as the league's days are (slate.ts). */
const eastToday = (now: number) => new Date(now).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
/** "Nov 19–24", "Nov 26–Dec 1". */
const spanOf = (from: string, to: string) => (from === to ? md(from) : from.slice(0, 7) === to.slice(0, 7) ? `${md(from)}–${Number(to.slice(8, 10))}` : `${md(from)}–${md(to)}`);
/** A playoff week as fans say it: "Divisional", "Conference" (the chip is 76 px). */
const shortWeek = (label: string) => label.replace(/ Round$/i, "").replace(/ Championship$/i, "").replace(/^Conference$/i, "Conference");

type Step = { key: string; label: string; sub: string; from: string; to: string; now: boolean };

/** The switcher's chips: a week-cut league's weeks, or a daily league's game days; and the one that's now (schedule-day.ts: a day nobody plays opens on the
 *  next by its date, and a night's games keep their day past midnight). */
function stepsOf(lnow: LeagueNow, today: string, now: number): { steps: Step[]; current: string | null; byDay: boolean } {
  if (lnow.weeks.length) {
    const cur = lnow.weeks.find((w) => w.from === lnow.from) ?? lnow.weeks.find((w) => w.to >= today) ?? lnow.weeks[lnow.weeks.length - 1];
    return {
      steps: lnow.weeks.map((w) => ({ key: w.from, label: shortWeek(w.label), sub: w === cur ? "This week" : spanOf(w.from, w.to), from: w.from, to: w.to, now: w === cur })),
      current: cur.from,
      byDay: false,
    };
  }
  if (lnow.days.length) {
    const cur = dayNow(lnow.days, now);
    return { steps: lnow.days.map((d) => ({ key: d, label: weekdayOf(d), sub: d === cur.day ? (cur.word ?? md(d)) : md(d), from: d, to: d, now: d === cur.day })), current: cur.day, byDay: true };
  }
  return { steps: [], current: null, byDay: false };
}

/** The Schedule tab: the league's, or one team's when `?team=` says (a team row, the picker, an old team link). */
export function LeagueScores(p: { league: string; name: string; lnow: LeagueNow | null; loading: boolean }) {
  const params = useSearchParams();
  const nav = useNav();
  const team = params.get("team");
  const picture = useHasPicture(p.league);
  if (team) return <TeamSchedulePane key={team} league={p.league} team={team} against={params.get("against")} onAll={() => nav.push(paths.league(p.league, "schedule"))} />;
  const asked = params.get("view");
  const view: "scores" | "standings" | "playoffs" = asked === "standings" ? "standings" : asked === "playoffs" && picture ? "playoffs" : "scores";
  const views = [["scores", "Scores"], ["standings", "Standings"], ...(picture ? [["playoffs", "Playoffs"]] : [])] as const;
  return <Views {...p} view={view} views={views} />;
}

function Views({ view, views, ...p }: { league: string; name: string; lnow: LeagueNow | null; loading: boolean; view: "scores" | "standings" | "playoffs"; views: readonly (readonly string[])[] }) {
  // Which games the list shows, and whether the chips that say so are open: folded behind the funnel here (the user, 2026-12-07: they "take up a lot of vertical
  // space"), out of the list, so a week's change keeps them as they were.
  const [filter, setFilter] = useState<Filter>("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  return (
    <div data-schedule-view={view}>
      {/* What's yours to do is by the games; the standings and the bracket are for reading. */}
      {view === "scores" && <MoveStrip league={p.league} />}
      {/* Few pill tabs inside the tab (dont-reinvent-the-wheel: the sports apps' Scores · Standings), each its own address. */}
      <nav aria-label="Schedule" data-schedule-views className="mt-3 flex items-center gap-2 max-[359px]:gap-1.5">
        {views.map(([v, label]) => (
          <NavLink
            key={v}
            href={`${paths.league(p.league, "schedule")}${v === "scores" ? "" : `?view=${v}`}`}
            replace
            aria-current={view === v ? "page" : undefined}
            data-schedule-pill={v}
            className={`nd-press grid h-11 flex-none place-items-center rounded-full px-4 text-body-small font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground max-[359px]:px-3 max-[359px]:text-detail ${view === v ? "chosen" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}
          >
            {label}
          </NavLink>
        ))}
        {/* Which games: open, a grey lift; a filter on, a dot on the funnel, so a narrowed list never hides why. */}
        {view === "scores" && p.lnow?.on && (
          <button
            type="button"
            data-filter-toggle
            data-filtered={filter !== "all" || undefined}
            aria-expanded={filtersOpen}
            aria-controls="schedule-filters"
            aria-label={filter === "all" ? "Filter games" : `Filter games: ${filter === "yours" ? "your teams" : filter === "couch" ? "the couch’s" : "one group"}`}
            onClick={() => setFiltersOpen(!filtersOpen)}
            className={`nd-press relative ml-auto grid size-11 flex-none place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-foreground ${filtersOpen ? "chosen" : filter !== "all" ? "text-foreground outline-1 -outline-offset-1 outline-edge" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}
          >
            <Funnel className="size-[18px]" aria-hidden />
            {filter !== "all" && <i aria-hidden className="absolute right-2 top-2 size-2 rounded-full bg-foreground ring-2 ring-background" />}
          </button>
        )}
      </nav>
      {view === "standings" ? <LeagueStandings league={p.league} name={p.name} lnow={p.lnow} /> : view === "playoffs" ? <PlayoffPicture league={p.league} name={p.name} lnow={p.lnow} /> : <LeagueSchedule {...p} filter={filter} setFilter={setFilter} filtersOpen={filtersOpen} />}
    </div>
  );
}

function LeagueSchedule({ league, name, lnow, loading, filter, setFilter, filtersOpen }: { league: string; name: string; lnow: LeagueNow | null; loading: boolean; filter: Filter; setFilter: (f: Filter) => void; filtersOpen: boolean }) {
  const now = useNow();
  const today = eastToday(now);
  const { steps, current, byDay } = lnow ? stepsOf(lnow, today, now) : { steps: [], current: null, byDay: false };
  const [chosen, setChosen] = useState<string | null>(null);
  const key = chosen ?? current;
  const step = steps.find((s) => s.key === key) ?? null;

  if (!lnow) return loading ? <RowsLoading /> : <LeagueDays league={league} leagueName={name} />;
  if (!lnow.on) return <NotOn league={league} name={name} lnow={lnow} now={now} />;
  // A league with neither weeks nor game days listed (a tour's, a calendar the provider didn't give): the week from today.
  if (!steps.length || !step) return <LeagueDays league={league} leagueName={name} />;
  const i = steps.indexOf(step);
  return (
    <div data-league-scores={byDay ? "day" : "week"}>
      <Switcher steps={steps} chosen={step.key} byDay={byDay} onChoose={setChosen} away={step.key !== current} />
      <ScoresList key={step.key} league={league} lnow={lnow} step={step} next={steps[i + 1] ?? null} onNext={(k) => setChosen(k)} byDay={byDay} today={today} now={now} filter={filter} setFilter={setFilter} filtersOpen={filtersOpen} />
    </div>
  );
}

/** Nobody plays till then: "No games until Saturday, Dec 26", "in 3 days". */
function NoGamesTill({ day, today }: { day: string; today: string }) {
  const left = Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
  return (
    <SportsLabel aside={left > 0 ? <span className="flex-none text-detail text-muted-foreground">{left === 1 ? "tomorrow" : `in ${left} days`}</span> : null}>
      {`No games until ${new Date(`${day}T12:00:00`).toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}`}
    </SportsLabel>
  );
}

/** Out of season, or before it: the day it's back, your team's first game, whoever else plays that day, and how the last one finished. (It was one line on
 *  an empty page.) */
function NotOn({ league, name, lnow, now }: { league: string; name: string; lnow: LeagueNow; now: number }) {
  const { teams, meId } = useTableTeams(league);
  const mine = teams.filter((t) => t.followers.some((f) => f.id === meId));
  const team = mine.find((t) => t.followers.some((f) => f.id === meId && f.myTeam)) ?? mine[0] ?? null;
  const sched = useTeamSchedule(league, team?.id ?? null).data;
  const opener = sched?.games.find((g) => g.at && !g.calledOff && g.stage !== "pre" && !begun(g, now)) ?? null;
  const day = lnow.back;
  const first = useLeagueWeek(league, day, day, !!day);
  const openerDay = opener?.at ? eastDay(opener.at) : null;
  const theirs = useLeagueWeek(league, openerDay, openerDay, !!openerDay);
  const card = useGameCards(league);
  const lead = opener ? (theirs.games.find((g) => g.id === opener.id) ?? null) : null;
  const rest = first.games.filter((g) => g.id !== lead?.id);
  const table = useLeagueStandings(league).data?.standings ?? null;
  const last = table?.season ?? null;
  const went = !!team && !!table && !!answerOf(league, table, team.id, true);
  // Your team's leads the first day where it plays then; else it has a line of its own after it.
  const same = !!lead && openerDay === day;
  const all = `${paths.league(league, "schedule")}?view=standings`;
  return (
    <div data-scores-off className="pb-2">
      {day && (
        <section data-scores-back={day}>
          <NoGamesTill day={day} today={eastToday(now)} />
          {same && lead && (
            <div data-scores-yours="1">
              <SportsLabel>{`Your team · ${team!.short}`}</SportsLabel>
              {card(lead, { yours: [team!.id] })}
            </div>
          )}
          {same && rest.length > 0 && <SportsLabel>That day too</SportsLabel>}
          {rest.length > 0 ? (
            <Tiles games={rest} draw={card} />
          ) : (
            !first.loading && !lead && <p className="type-body text-muted-foreground">{`${name}’s first games show here once they’re set.`}</p>
          )}
        </section>
      )}
      {lead && !same && (
        <section data-scores-yours="1">
          <SportsLabel>{`${theTeams(team!.short)} first game`}</SportsLabel>
          {card(lead, { yours: [team!.id] })}
        </section>
      )}
      {!day && <p className="type-body mt-5 text-muted-foreground">{`${name}’s next season shows here once its days are set.`}</p>}
      {/* How the last one went, for your team, in a sentence; and the whole table a tap away. */}
      {went && table && team && (
        <section data-last-season={last ?? ""}>
          <SportsLabel
            aside={
              <NavLink href={all} replace data-last-table className="nd-press -my-3 inline-flex h-11 flex-none items-center gap-0.5 text-body-small font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-foreground">
                Standings <ChevronRight className="size-4" aria-hidden />
              </NavLink>
            }
          >
            {last ? `How ${last} finished` : "Last season"}
          </SportsLabel>
          <Answer league={league} s={table} team={team} meId={meId} over className="" />
        </section>
      )}
      {last && !went && (
        <NavLink href={all} replace data-last-table className="nd-press mt-5 flex min-h-[60px] items-center gap-3 rounded-[4px] bg-card px-3.5 py-2 focus-visible:outline-2 focus-visible:outline-foreground">
          <span className="type-row min-w-0 flex-1">{`How ${last} finished`}</span>
          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        </NavLink>
      )}
    </div>
  );
}

/** The weeks (or game days) as one scroller of chips, the chosen one marked by a foreground rule (the tab bar's form, not its
 *  yellow: the check, one yellow a view, kept for a move); away from now, This week (or Today) pinned at its end. */
function Switcher({ steps, chosen, byDay, onChoose, away }: { steps: Step[]; chosen: string; byDay: boolean; onChoose: (k: string | null) => void; away: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  // Scrolled so the chosen chip sits second from the left (the one before it says there's a past), on open and on a jump back.
  useLayoutEffect(() => {
    const box = ref.current;
    const chip = box?.querySelector<HTMLElement>(`[data-step="${chosen}"]`);
    if (!box || !chip) return;
    if (chip.offsetLeft >= box.scrollLeft && chip.offsetLeft + chip.offsetWidth <= box.scrollLeft + box.clientWidth) return;
    box.scrollLeft = Math.max(0, chip.offsetLeft - chip.offsetWidth - 8);
  }, [chosen]);
  return (
    <div className="sticky top-[calc(var(--nd-top,0px)+var(--league-bar,96px))] z-10 -mx-4 flex items-stretch border-b border-border bg-background">
      <div
        ref={ref}
        role="group"
        aria-label={byDay ? "Game days" : "Weeks"}
        data-scores-switcher
        className="flex min-w-0 flex-1 snap-x gap-1 overflow-x-auto px-2 [scrollbar-width:none] [mask-image:linear-gradient(90deg,transparent,#000_10px,#000_calc(100%_-_20px),transparent)]"
      >
        {steps.map((s) => {
          const on = s.key === chosen;
          return (
            <button
              key={s.key}
              type="button"
              data-step={s.key}
              data-now={s.now || undefined}
              aria-pressed={on}
              aria-label={`${s.label}, ${s.sub}`}
              onClick={() => onChoose(s.key)}
              className={`relative flex h-14 flex-none snap-start flex-col items-center justify-center gap-[3px] rounded-[3px] focus-visible:outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--foreground)] ${byDay ? "w-14" : "min-w-[78px] px-2.5"} ${on ? "text-foreground" : "text-muted-foreground"}`}
            >
              <span className="type-caption whitespace-nowrap text-row leading-none tracking-[0.03em]">{s.label}</span>
              {/* Now's chip says so, lit only while chosen (the check: two chips looked chosen). */}
              <span className={`whitespace-nowrap text-[12px] leading-none ${s.now ? "font-bold" : ""}`}>{s.sub}</span>
              {on && <i aria-hidden className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-[2px] bg-foreground" />}
            </button>
          );
        })}
      </div>
      {away && (
        <button
          type="button"
          data-scores-now
          onClick={() => onChoose(null)}
          className="nd-press flex flex-none items-center gap-0.5 border-l border-border pl-3 pr-3 text-body-small font-semibold focus-visible:outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--foreground)]"
        >
          {steps.find((s) => s.now)?.sub ?? "Now"}
          <ChevronRight className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** Which games the Schedule shows: every game, your teams', the couch's, or one division's or conference's ("g:" or "p:" and its id). */
const NOBODY_IN: { userId: string; name: string; game: string }[] = [];
type Filter = "all" | "yours" | "couch" | `g:${string}` | `p:${string}`;

/** The league's divisions and conferences as the picker lists them: each conference (none in a one-level league) and its divisions,
 *  each division's teams; and a group's teams and name by its filter. Null when the league's groups can't narrow anything. */
function groupsOf(s: Standings | null) {
  if (!s || s.groups.length < 2) return null;
  const tops = s.parents.length ? s.parents.map((p) => ({ id: p.id, name: p.short ?? p.name, groups: s.groups.filter((g) => g.parent === p.id) })) : [{ id: null, name: null, groups: s.groups }];
  const teamsOf = (f: Filter) =>
    f.startsWith("g:") ? new Set(s.groups.find((g) => g.id === f.slice(2))?.entries.map((e) => e.team)) : new Set(s.groups.filter((g) => g.parent === f.slice(2)).flatMap((g) => g.entries.map((e) => e.team)));
  const nameOf = (f: Filter) => (f.startsWith("g:") ? s.groups.find((g) => g.id === f.slice(2))?.name : (s.parents.find((p) => p.id === f.slice(2))?.short ?? s.parents.find((p) => p.id === f.slice(2))?.name)) ?? null;
  return { tops, teamsOf, nameOf, word: viewWords(s)?.group ?? "Group" };
}

/** The chosen week's (or day's) games: the couch's first, then every other game a day at a time, each the shared game row. */
function ScoresList({ league, lnow, step, next, onNext, byDay, today, now, filter, setFilter, filtersOpen }: { league: string; lnow: LeagueNow; step: Step; next: Step | null; onNext: (k: string) => void; byDay: boolean; today: string; now: number; filter: Filter; setFilter: (f: Filter) => void; filtersOpen: boolean }) {
  // A game day reads its Monday-to-Sunday week (one read a week, so the next chip in it is instant).
  const from = byDay ? mondayOf(step.from) : step.from;
  const to = byDay ? addDays(from, 6) : step.to;
  const week = useLeagueWeek(league, from, to);
  const home = useHome().data;
  const { teams, solo, meId, ready } = useTableTeams(league);
  const mine = useMySportsGames(true).data?.games;
  const hide = useHideSports(league);
  // Nothing drawn until Hide sports scores is known: a moment's open row would be a spoiler (scores.tsx useHideSportsKnown).
  const known = useHideSportsKnown();
  const scores = useGameScores();
  const talk = useRoomCounts(league, useCurrentCouch(home)?.id ?? null).data?.counts ?? {};
  const [showing, setShowing] = useState(false);
  const [picking, setPicking] = useState(false);
  const nav = useNav();
  const picker = groupsOf(useLeagueStandings(league).data?.standings ?? null);
  const inGroup = picker && (filter.startsWith("g:") || filter.startsWith("p:")) ? picker.teamsOf(filter) : null;
  const groupName = inGroup ? picker!.nameOf(filter) : null;

  const days = week.days.filter((d) => d.day >= step.from && d.day <= step.to);
  const games = days.flatMap((d) => d.games);
  const played = new Map((mine ?? []).filter((m) => m.league === league).map((m) => [m.event, m]));
  const fansBy = new Map(teams.map((t) => [t.id, t.followers as Fan[]]));
  const yoursOf = (g: WeekGame) => played.has(g.id) || g.sides.some((s) => (fansBy.get(s.id) ?? []).some((f) => f.id === meId));
  const ours = (g: WeekGame) => played.has(g.id) || g.sides.some((s) => fansBy.has(s.id));
  const keep = (g: WeekGame) => (inGroup ? g.sides.some((x) => inGroup.has(x.id)) : filter === "yours" ? yoursOf(g) : filter === "couch" ? ours(g) : true);
  const card = useGameCards(league);
  // This week's foot (sports/your-games.tsx StakeFoot) under a game you have a stake in, and your team's win's lap on its final.
  const couchId = useCurrentCouch(home)?.id ?? null;
  const { live, coming, finished, couch } = useMatchups(league, lnow);
  const stakes = new Map([...live, ...coming, ...finished, ...couch].map((m) => [m.event, m]));
  const watchingAll = useWatching(couchId, league).data?.watching ?? NOBODY_IN;
  const [joining, setJoining] = useState<JoinGame | null>(null);
  const mineIds = useMemo(() => new Set(teams.filter((t) => t.followers.some((f) => f.id === meId)).map((t) => `${league}|${t.id}`)), [teams, league, meId]);
  const lapsQ = useLaps(solo ? null : couchId, league, []);
  const openLap = useOpenLap(lapsQ.data?.open);
  const [sheetLap, setSheetLap] = useState<OpenLap | null>(null);
  const lapOn = !solo && couchId && openLap ? openLap.event : null;
  // Hidden games that have begun (not ones you're watching as if live: those wait for "I've watched it").
  const held = useHeldGames(league);
  const covered = known && hide && held.games.length > 0;
  const yourTeams = teams.filter((t) => t.followers.some((f) => f.id === meId));
  const label = byDay ? (step.from === today ? "today" : `${weekdayOf(step.from)} ${md(step.from)}`) : step.label;

  const momentKey = games.map((g) => `${g.id}${!begun(g, now) ? "p" : isOn(g, !scores(g).open, now) ? "o" : "x"}`).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `games` is made anew each time it's drawn, by what the key says
  const onNowGames = useMemo(() => games.map((g) => onGame(g, !begun(g, now) ? "pre" : isOn(g, !scores(g).open, now) ? "on" : "over")), [momentKey]);
  // Those on now with a lobby open (sports/lobbies.tsx): first on the page, each with who's in under its card.
  const { on: lobbiesOn, room } = useOnNow(onNowGames, now, watchingAll, mineIds, meId);
  const { tap: watchWith, sheet: withSheet } = useLobbyDoor();
  const lobbyOf = new Map(lobbiesOn.map((x) => [x.game.id, x]));

  // A game with its rows under it: Watch along with who's in (`up`: those on now, first on the page), your team's win to react to, your games on it, who's
  // watching and the couch's to join, and the couch's talk about it, a link into its thread (BACKLOG 254 q: a count, never a word, so nothing about the game
  // shows). On a tile half the phone's width each says it shorter; your team's section has the room.
  const draw = (g: WeekGame, o: GameLook & { up?: boolean; under?: React.ReactNode } = {}) => {
    const { up = false, under = null, ...look } = o;
    const tight = !look.yours && !look.wide;
    const stake = stakes.get(g.id) ?? null;
    return card(g, {
      ...look,
      watchUnder: up,
      foot: (pick) => (
        <>
          {up && <LobbyRow event={g.id} x={lobbyOf.get(g.id) ?? null} onClick={watchWith} tight={tight} />}
          {lapOn === g.id && openLap && !tight && <LapRow lap={openLap} laps={lapsQ.data?.laps ?? []} meId={meId} onTake={setSheetLap} slim />}
          {under}
          {stake && <StakeHead m={stake} pick={pick} tight={tight} />}
          {stake && <StakeFoot m={stake} couchId={couchId} onJoin={setJoining} watching={up ? NOBODY_IN : watchingAll.filter((w) => w.game === g.id && w.userId !== meId)} tight={tight} />}
          {!!talk[g.id] && (
            <NavLink
              href={`${paths.league(league, "chat")}?thread=${encodeURIComponent(g.id)}`}
              replace
              data-row-thread={g.id}
              className={`nd-press flex min-h-11 items-center gap-1.5 border-t border-border text-detail font-semibold text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${tight ? "px-2.5" : "px-3"}`}
            >
              <MessageCircle className="size-4 flex-none" aria-hidden />
              <span className="flex-1">
                {talk[g.id]} {talk[g.id] === 1 ? "message" : "messages"}
              </span>
              <ChevronRight className="size-4 flex-none" aria-hidden />
            </NavLink>
          )}
        </>
      ),
    });
  };
  const dayName = (d: string) => `${d === today ? "Today · " : ""}${new Date(`${d}T12:00:00`).toLocaleDateString([], { weekday: d === today ? "short" : "long", month: "short", day: "numeric" })}`;

  return (
    <div data-scores-list={step.key}>
      {/* The spoiler shield (BACKLOG 427): scores hidden, how many are held now (the hold window's: a week, a day), Show all. One
          game shows by holding its cover on its card. Only while some are: with none it said "Scores hidden" over a Show all that did nothing. */}
      {covered && (
        <ShieldRow
          held={held.games.length}
          onShowAll={() => setShowing(true)}
        />
      )}
      {/* (And whose teams are whose: without it the night drew in one order, then again in another with yours on top.) */}
      {!known || !ready || (hide && !held.ready) || (week.loading && !games.length) ? (
        <RowsLoading yours={yourTeams.length > 0} />
      ) : week.error && !games.length ? (
        <p data-scores-failed className="mt-5 flex flex-wrap items-center gap-x-2 text-detail text-muted-foreground">
          {byDay ? "This day's games didn't load." : `${step.label}'s games didn't load.`}
          <button type="button" onClick={() => void week.refetch()} className="nd-press inline-flex h-11 items-center font-semibold text-foreground underline underline-offset-[3px]">
            Try again
          </button>
        </p>
      ) : !games.length ? (
        <p data-scores-empty className="mt-5 flex flex-wrap items-center gap-x-2 text-detail text-muted-foreground">
          {step.to < today ? `No games ${byDay ? "on " : "in "}${label}.` : `No games listed for ${label} yet.`}
          {next && (
            <button type="button" data-scores-next onClick={() => onNext(next.key)} className="nd-press inline-flex h-11 items-center gap-0.5 font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-foreground">
              {byDay ? `${weekdayOf(next.from)} ${md(next.from)}` : next.label} <ChevronRight className="size-4" aria-hidden />
            </button>
          )}
        </p>
      ) : (
        <>
          {/* Filters (the user's note: "filterable by team/division/league"): every game, your teams', the couch's, and a division or
              conference from the picker (its chip names the one chosen). One row, scrolled sideways if a long name needs it. */}
          {filtersOpen && (
          <div id="schedule-filters" role="group" aria-label="Which games" data-schedule-filter={filter} className={`-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] ${covered ? "animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none" : ""}`}>
            {(solo ? (["all", "yours"] as const) : (["all", "yours", "couch"] as const)).map((f) => (
              <button
                key={f}
                type="button"
                data-filter={f}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={`nd-press h-11 flex-none rounded-full px-4 text-body-small font-semibold ${filter === f ? "chosen" : "outline-1 -outline-offset-1 outline-edge text-muted-foreground"}`}
              >
                {f === "all" ? "All" : f === "yours" ? "Your teams" : "Couch’s"}
              </button>
            ))}
            {picker && (
              <button
                type="button"
                data-filter="group"
                // Chosen, it's the row's last and longest chip: scrolled whole into view (at 390 its name runs past the edge).
                ref={(el) => {
                  if (el && inGroup) el.parentElement?.scrollTo({ left: el.offsetLeft + el.offsetWidth - el.parentElement.clientWidth + 16 });
                }}
                aria-pressed={!!inGroup}
                aria-haspopup="dialog"
                onClick={() => setPicking(true)}
                className={`nd-press inline-flex h-11 flex-none items-center gap-1 rounded-full pl-4 pr-3 text-body-small font-semibold ${inGroup ? "chosen" : "outline-1 -outline-offset-1 outline-edge text-muted-foreground"}`}
              >
                {groupName ?? picker.word}
                <ChevronDown className="size-4" aria-hidden />
              </button>
            )}
          </div>
          )}
          {(() => {
            const order = [...days.filter((d) => d.day >= today), ...days.filter((d) => d.day < today).reverse()];
            // (A held one by the clock: sinking to the finals as it ended said it had.)
            const sorted = (gs: WeekGame[], first?: (g: WeekGame) => boolean) => inDay(gs, { now, held: (g) => !scores(g).open, first });
            const byId = new Map(games.map((g) => [g.id, g]));
            // Those on now that you can watch with everybody, each with its way in under it.
            const live = room ? (lobbiesOn.length ? lobbiesOn.map((x) => x.game.id) : onNowGames.filter((g) => g.moment === "on").map((g) => g.id)).flatMap((id) => byId.get(id) ?? []).filter(keep) : [];
            const liveIds = new Set(live.map((g) => g.id));
            // Your teams at the top (the user, 2026-12-06: "your followed teams should be at the top of the schedule"), each game of theirs this week (or day)
            // in a section of its own (2026-12-26), saying its day and time; they don't repeat in the days below. Not over one division's or conference's
            // games, which already say whose. By a stake, never a state, so where a game sits gives nothing away.
            const mineIn = (g: WeekGame) => yourTeams.filter((t) => g.sides.some((x) => x.id === t.id));
            const pinned = inGroup ? [] : order.flatMap((d) => sorted(d.games.filter((g) => keep(g) && mineIn(g).length > 0)));
            const pinnedIds = new Set(pinned.map((g) => g.id));
            const lead = live.filter((g) => !pinnedIds.has(g.id));
            const leadIds = new Set(lead.map((g) => g.id));
            // In a day, the games you play on that game alone first (a week's Pick'em plays every game, so it lifts none), then the rest.
            const mineFirst = (g: WeekGame) => (stakes.get(g.id)?.mine.length ?? 0) > 0;
            // Your team's win to react to: on its game where that's here; else under your team's next one; else (they don't play this week) a row of its own.
            const lapAt = !lapOn || !openLap ? null : pinnedIds.has(lapOn) ? lapOn : (pinned.find((g) => g.sides.some((x) => x.id === openLap.team.id))?.id ?? "alone");
            const lap = (slim: boolean) => openLap && <LapRow lap={openLap} laps={lapsQ.data?.laps ?? []} meId={meId} onTake={setSheetLap} standalone slim={slim} />;
            const yours = pinned.map((g) => {
              const of = mineIn(g);
              return (
                <section key={g.id} data-scores-yours={of.map((t) => t.id).join()}>
                  <SportsLabel>{`${of.length > 1 ? "Your teams" : "Your team"} · ${of.map((t) => t.short).join(" and ")}`}</SportsLabel>
                  {draw(g, { yours: of.map((t) => t.id), up: liveIds.has(g.id), under: lapAt === g.id && lapOn !== g.id ? <div data-lap-elsewhere={lapOn!}>{lap(true)}</div> : null })}
                </section>
              );
            });
            const onNowSection = lead.length > 0 && (
              <section data-scores-on={lead.length}>
                <SportsLabel>On now</SportsLabel>
                <Tiles games={lead} draw={(g, o) => draw(g, { ...o, up: true })} />
              </section>
            );
            // What's on that you can watch with everybody leads the page (the user, 2026-12-25), unless your own team's is what's on.
            const yoursOn = pinned.some((g) => isOn(g, !scores(g).open, now));
            return (
              <>
                {lapAt === "alone" && (
                  <div data-lap-elsewhere={lapOn!} className="mt-3 overflow-hidden rounded-[4px] bg-card">
                    {lap(false)}
                  </div>
                )}
                {/* The list opened on the next day there is: today has none. */}
                {byDay && step.now && step.from > today && <NoGamesTill day={step.from} today={today} />}
                {yoursOn ? [yours, onNowSection] : [onNowSection, yours]}
                {/* The order you'd ask about it (the user, 2026-11-29: "seeing a game from Wednesday first does not feel right"): today
                    and the days to come, soonest first, then the days played, the latest first; in a day, the game on now, then what's
                    to come by kickoff, then the finals, the latest first. */}
                {order.map((d) => {
                  const shown = sorted(d.games.filter((g) => keep(g) && !pinnedIds.has(g.id) && !leadIds.has(g.id)), mineFirst);
                  if (!shown.length) return null;
                  return (
                    <section key={d.day} data-scores-day={d.day}>
                      <SportsLabel>{dayName(d.day)}</SportsLabel>
                      <Tiles games={shown} draw={draw} />
                    </section>
                  );
                })}
              </>
            );
          })()}
          {!games.some(keep) && (
            <p data-schedule-none className="mt-4 text-detail text-muted-foreground">
              {inGroup ? `No ${groupName ?? "team of theirs"} games` : filter === "yours" ? "None of your teams play" : "None of the couch’s teams play"} {byDay ? "this day" : "this week"}.
            </p>
          )}
        </>
      )}
      {couchId && <LapSheet lap={sheetLap} league={league} couchId={couchId} gifs={!!lapsQ.data?.gifs} onClose={() => setSheetLap(null)} />}
      {withSheet}
      {couchId && <JoinGameSheet door={couchId} game={joining} onOpenChange={(o) => !o && setJoining(null)} />}
      {picker && (
        <Sheet open={picking} onOpenChange={setPicking} title="Show the games of">
          <div data-schedule-picker className="flex flex-col pb-1">
            <PickRow on={!inGroup} data="all" onClick={() => (setFilter("all"), setPicking(false))}>
              Every team
            </PickRow>
            {picker.tops.map((top) => (
              <div key={top.id ?? "all"} className="mt-2 border-t border-edge pt-2">
                {top.id && (
                  <PickRow on={filter === `p:${top.id}`} data={`p:${top.id}`} strong onClick={() => (setFilter(`p:${top.id}`), setPicking(false))}>
                    {top.name}
                  </PickRow>
                )}
                {top.groups.map((g) => (
                  <div key={g.id} className={top.id ? "pl-3" : ""}>
                    <PickRow on={filter === `g:${g.id}`} data={`g:${g.id}`} onClick={() => (setFilter(`g:${g.id}`), setPicking(false))}>
                      {g.name}
                    </PickRow>
                    {/* Its teams: one tapped opens that team's schedule (the spec's "a team row tapped, or the picker"). */}
                    <div className="flex flex-wrap gap-1 pb-1">
                      {g.entries.map((e) => (
                        <button
                          key={e.team}
                          type="button"
                          data-picker-team={e.team}
                          aria-label={`${e.short}: their schedule`}
                          onClick={() => {
                            setPicking(false);
                            nav.push(paths.team(league, e.team));
                          }}
                          className="nd-press grid size-11 place-items-center rounded-[4px] focus-visible:outline-2 focus-visible:outline-foreground"
                        >
                          <TeamMark abbr={e.abbreviation} color={e.color} alt={e.alt} size="sm" team={teamKeyOf(league, e.team)} />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Sheet>
      )}
      <ShowAllSheet open={showing} onOpenChange={setShowing} names={held.games.map(gameName)} onShow={() => showGames(held.games, league)} />
    </div>
  );
}

/** A row of the picker: a division or conference, a check on the one shown. */
function PickRow({ on, data, strong, onClick, children }: { on: boolean; data: string; strong?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      data-pick={data}
      aria-pressed={on}
      onClick={onClick}
      className={`nd-press flex h-11 w-full items-center justify-between gap-3 text-left text-row focus-visible:outline-2 focus-visible:outline-foreground ${strong ? "font-bold" : "font-semibold"}`}
    >
      <span className="truncate">{children}</span>
      {on && <Check className="size-4 flex-none" aria-hidden />}
    </button>
  );
}

/** Games two across, the last of an odd number the width of the row; one across on the narrowest phones. */
function Tiles({ games, draw }: { games: WeekGame[]; draw: (g: WeekGame, o: GameLook) => React.ReactNode }) {
  return (
    <ul data-tiles={games.length} className="grid grid-cols-2 gap-2 max-[339px]:grid-cols-1">
      {games.map((g, i) => {
        const wide = i === games.length - 1 && i % 2 === 0;
        return (
          <li key={g.id} className={wide ? "col-span-full" : "min-w-0"}>
            {draw(g, { wide })}
          </li>
        );
      })}
    </ul>
  );
}

/** The page's own shape while it reads: your team's section, where you follow one here, then tiles two across. */
function RowsLoading({ yours = false }: { yours?: boolean }) {
  return (
    <div aria-busy aria-label="Loading games" className="mt-12 animate-pulse motion-reduce:animate-none">
      {yours && <div className="mb-12 h-[244px] rounded-[4px] bg-secondary" />}
      <div className="grid grid-cols-2 gap-2 max-[339px]:grid-cols-1">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-[124px] rounded-[4px] bg-secondary max-[339px]:h-[76px]" />
        ))}
      </div>
    </div>
  );
}
