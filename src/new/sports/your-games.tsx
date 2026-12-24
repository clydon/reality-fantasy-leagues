"use client";

// Your games in a league, organized by the game they're on (docs/design-round/couch-quiet-journey.md, round 22c; the user, 2026-12-06:
// "Is it fair to say game should be just organized by actual game (patriots vs bills). If you don't care about the game you probably
// wouldn't touch it at all no matter the description of the game we made"). A matchup holds your games on it (each by its kind, your
// pick beside it), your team's game, and the couch's games on it you could join; a game over several matchups (a week's Pick'em, a
// team's season) is a longer game, a row of its own. Grouped by when the matchup is played: on now, coming up, finished; the
// matchups only the couch has a stake in fold into one line. The front page draws each matchup as its game card with what you play
// under it (league-page.tsx); the Games tab as a compact head with its games as rows (MatchupList, below).

import { Fragment, useMemo, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Gamepad2 } from "lucide-react";
import { useCouchGames, useCurrentCouch, useHome, useMySportsGames, type GameTimes, type JoinGame, type WeekGame } from "../data";
import { joinable, JoinButton } from "../couch/join-game";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { LaunchRow, People } from "../show/whats-on";
import { sportsGameName } from "@/lib/sports/play-name";
import { moveWords } from "@/lib/sports/game-glance";
import { teamKeyOf } from "@/lib/sports/team-badge";
import type { LeagueNow } from "@/lib/sports/league-now";
import { ordinal } from "@/lib/sports/team-season";
import { begun, clockOf, dayOf, isOn, isOver, useGameScores, useNow, ShowButton } from "./scores";
import { finishedMoment } from "@/lib/sports/hide";
import { FinalScore, FinishedRow, Mark, PICKS_KEYS, PicksLine, YourPicksPage, rowName, rowsOn, useGlances, useResults } from "./results";
import { usePushedPage } from "../ui/page";
import { useLeagueGames, useLeagueWeek } from "./sheets";
import { SportsLabel, TeamMark } from "./parts";
import { HeldShow } from "./glance-words";
import { useTableTeams, useUpcomingGames } from "../screens/league-page";

/** One of your games here. */
export type Row = {
  leagueId: string;
  seasonId: string;
  /** "Pick'em · Bills at Chiefs", "Pick'em · Every Cowboys game". */
  name: string;
  /** "Pick'em", "Squares", "A draft". */
  kind: string;
  t: GameTimes | undefined;
  move: { text: string; href: string; deadline: string | null } | null;
  href: string;
  /** Your pick on its game, a team's id (mine.ts MyGame.pick), for a game on one matchup. */
  pick: string | null;
};

/** A matchup that matters here: your games on it, your team's or the couch's, the couch's games on it to join. */
export type Matchup = {
  event: string;
  /** The league's own read of it (this week's and next's), else null (further off: words and a time only). */
  g: WeekGame | null;
  /** "Bills at Chiefs". */
  title: string;
  at: string | null;
  live: boolean;
  over: boolean;
  mine: Row[];
  join: JoinGame[];
  team: boolean;
  couchTeam: boolean;
  /** Its score is held: all its head says ("Started 8:15 PM"). */
  held: string | null;
};

const called = (g: WeekGame) => !!g.called && g.called !== "suspended";
const matchupWords = (name: string) => (name.includes(" · ") ? name.slice(name.indexOf(" · ") + 3) : name);
const joinName = (j: JoinGame) => sportsGameName({ name: j.name, on: j.on, event: j.event ?? null });
const matchupKind = (j: JoinGame) => joinName(j).split(" · ")[0];

/** A team's game this week: on now, else its next, else its last (league-page.tsx's weekGameOf, for a matchup). */
function teamGame(team: string, games: WeekGame[], now: number, held: (g: WeekGame) => boolean): WeekGame | null {
  const its = games.filter((g) => g.sides.some((s) => s.id === team) && !called(g));
  return its.find((g) => isOn(g, held(g), now)) ?? its.find((g) => !begun(g, now)) ?? its.filter((g) => begun(g, now)).pop() ?? null;
}

/** The couch's games in this league you could join: with someone in them besides their maker, and those only their maker plays. */
export function useCouchToJoin(league: string) {
  const couch = useCurrentCouch(useHome().data);
  const { yours } = useLeagueGames(league);
  const seasons = useMySportsGames(true).data?.seasons;
  const games = useCouchGames(couch?.id ?? null, !!couch).data?.games;
  const now = useNow();
  return useMemo(() => {
    const here = new Set([...(seasons ?? []).filter((s) => s.league === league).map((s) => s.seasonId), ...yours.map((y) => y.seasonId)]);
    // A game on one game that has started is closed to new picks: not offered (BACKLOG 424 e).
    // Soonest first (lane 6 part 11: in the couch's own order, made-first, Tuesday's game led while today's waited under "13 more").
    const soon = (g: JoinGame) => (g.kickoff ? Date.parse(g.kickoff) : Infinity);
    const open = (games ?? []).filter((g) => g.seasonId && here.has(g.seasonId) && joinable(g) && !g.you?.playing && !(g.kickoff && Date.parse(g.kickoff) <= now)).sort((a, b) => soon(a) - soon(b));
    return { shared: open.filter((g) => g.faces.length >= 2), alone: open.filter((g) => g.faces.length < 2), all: open };
  }, [games, seasons, yours, league, now]);
}

/** Your games and the couch's here, by matchup. */
export function useMatchups(league: string, lnow: LeagueNow | null) {
  const now = useNow();
  const { yours, moveOf, ready } = useLeagueGames(league);
  const mine = useMySportsGames(true).data;
  const week = useLeagueWeek(league, lnow?.from ?? null, lnow?.to ?? null);
  const upcoming = useUpcomingGames(league, lnow);
  const { teams, meId } = useTableTeams(league);
  const toJoin = useCouchToJoin(league);
  const scores = useGameScores();
  const rows: Row[] = yours.map(({ g, seasonId }) => {
    const m = moveOf(g.leagueId);
    const t = (mine?.times ?? []).find((x) => x.leagueId === g.leagueId);
    const name = sportsGameName({ name: g.name, gameName: g.gameName, on: g.on ?? null, event: t?.event ?? null });
    const pick = t?.event ? ((mine?.games ?? []).find((x) => x.event === t.event && x.leagueId === g.leagueId)?.pick ?? null) : null;
    return {
      leagueId: g.leagueId,
      seasonId,
      name,
      kind: name.split(" · ")[0],
      t,
      move: m ? { text: m.text, href: m.href, deadline: m.deadline ?? null } : null,
      href: m?.href ?? paths.gamePage(seasonId, g.leagueId),
      pick,
    };
  });
  const byId = new Map([...week.games, ...upcoming].map((g) => [g.id, g]));
  const groups = new Map<string, Matchup>();
  const get = (event: string, words: string, at: string | null) => {
    let m = groups.get(event);
    if (!m) {
      const g = byId.get(event) ?? null;
      m = { event, g, title: g ? `${g.sides[0].short} at ${g.sides[1].short}` : words, at: g?.at ?? at, live: false, over: false, mine: [], join: [], team: false, couchTeam: false, held: null };
      groups.set(event, m);
    }
    return m;
  };
  const longer: Row[] = [];
  for (const r of rows) {
    if (r.t?.event) get(r.t.event, matchupWords(r.name), r.t.next).mine.push(r);
    else longer.push(r);
  }
  const heldGame = (g: WeekGame) => {
    const s = scores({ id: g.id, league, at: g.at, state: g.state, final: g.final });
    return s.started && !s.open;
  };
  const followed = teams.filter((t) => t.followers.some((f) => f.id === meId));
  for (const t of followed) {
    const g = teamGame(t.id, week.games, now, heldGame);
    if (g) get(g.id, "", g.at).team = true;
  }
  for (const t of teams.filter((x) => !followed.includes(x))) {
    const g = teamGame(t.id, week.games, now, heldGame);
    if (g) get(g.id, "", g.at).couchTeam = true;
  }
  // The couch's games on one matchup with someone in them besides their maker (one person's games fold into Playing alone, on the
  // Games tab only).
  for (const j of toJoin.shared) if (j.event) get(j.event, matchupWords(joinName(j)), j.kickoff ?? null).join.push(j);
  for (const m of groups.values()) {
    if (m.g) {
      m.live = isOn(m.g, false, now);
      m.over = begun(m.g, now) && !m.live;
    } else {
      m.live = m.mine.some((r) => !!r.t?.live.includes(m.event));
      m.over = !m.live && m.mine.length > 0 && m.mine.every((r) => !!r.t?.ended);
    }
    // Its score held: where it's listed goes by the clock, never by its ending (its move from Live now to Results said it was over).
    const at = m.g?.at ?? m.at ?? m.mine.find((r) => r.t?.at)?.t?.at ?? null;
    const s = at && (m.live || m.over) ? scores(m.g ? { id: m.g.id, league, at, state: m.g.state, final: m.g.final } : { id: m.event, league, at, state: "in", final: false }) : null;
    m.held = s && s.started && !s.open ? s.when : null;
    if (m.held) {
      m.over = isOver({ at, state: "in", final: false }, true, now);
      m.live = !m.over;
    }
  }
  const at = (m: Matchup) => (m.at ? Date.parse(m.at) : Infinity);
  const all = [...groups.values()].sort((a, b) => at(a) - at(b) || a.title.localeCompare(b.title));
  const stake = (m: Matchup) => m.mine.length > 0 || m.team;
  const nextOf = (r: Row) => (r.t?.next ? Date.parse(r.t.next) : Infinity);
  return {
    live: all.filter((m) => stake(m) && m.live),
    coming: all.filter((m) => stake(m) && !m.live && !m.over),
    finished: all.filter((m) => stake(m) && m.over).reverse(),
    // Matchups only the couch has a stake in (its teams', its games to join): live first, then by kickoff.
    couch: all.filter((m) => !stake(m) && !m.over && (m.couchTeam || m.join.length > 0)).sort((a, b) => Number(b.live) - Number(a.live) || at(a) - at(b)),
    longer: longer.sort((a, b) => Number(!!b.t?.live.length) - Number(!!a.t?.live.length) || nextOf(a) - nextOf(b) || a.name.localeCompare(b.name)),
    rows,
    ready: ready && !!mine,
  };
}

/** "Pick'em (Chiefs)": a game by its kind, with your pick on its matchup when you made one. */
export function stakeWords(r: Row, g: WeekGame | null): string {
  const side = r.pick && g ? g.sides.find((s) => s.id === r.pick)?.short : null;
  return side ? `${r.kind} (${side})` : r.kind;
}

/**
 * The top of a matchup's card when you play a game on it (the user, 2026-12-06: "make it look more upfront in the schedule view that
 * a game is being played on it"): a band across the card, your games on it each a link to its game ("You're playing Pick'em ✗ ·
 * Over/under ✓"; a move due says "to do"), so a card of yours is told from the rest while scrolling. A finished game's mark is held
 * where its score is (sports/results.tsx). Nothing when you play nothing on it.
 */
export function StakeHead({ m }: { m: Matchup }) {
  const res = useResults(m.over ? (m.g?.league ?? "") : "", null);
  const markOf = (leagueId: string) => {
    const x = res.seen.find((y) => y.r.leagueId === leagueId);
    const p = x && !x.held && x.r.picks.length === 1 ? x.r.picks[0] : null;
    return p && (p.outcome === "right" || p.outcome === "wrong") ? p.outcome : null;
  };
  if (!m.mine.length) return null;
  return (
    <div data-stake-head={m.event} className="flex min-h-11 items-center gap-2.5 border-b border-border bg-foreground/[0.06] px-3.5 py-1.5 text-body-small">
      <Gamepad2 className="size-[18px] flex-none" aria-hidden />
      <span className="min-w-0 flex-1 leading-snug">
        <span className="text-muted-foreground">You&rsquo;re playing </span>
        {m.mine.map((r, i) => (
          <Fragment key={r.leagueId}>
            {i > 0 && <span className="text-muted-foreground"> · </span>}
            <span className="whitespace-nowrap">
              <NavLink href={r.href} data-stake-game={r.leagueId} className="relative z-[1] -my-3.5 py-3.5 font-semibold underline decoration-foreground/30 underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-foreground">
                {stakeWords(r, m.g)}
              </NavLink>
              {markOf(r.leagueId) && (
                <span className="ml-1.5 inline-flex translate-y-[3px]">
                  <Mark outcome={markOf(r.leagueId)!} size={13} />
                </span>
              )}
              {r.move && <span className="font-semibold text-chyron-line"> to do</span>}
            </span>
          </Fragment>
        ))}
      </span>
    </div>
  );
}

/**
 * Under a matchup's card: who on the couch is watching it, and the couch's games on it you could join (your own games on it are its
 * head: StakeHead).
 */
export function StakeFoot({ m, couchId, onJoin, watching }: { m: Matchup; couchId: string | null; onJoin: (g: JoinGame) => void; watching: { userId: string; name: string }[] }) {
  const join = couchId ? m.join : [];
  if (!join.length && !watching.length) return null;
  return (
    <div data-stake={m.event} className="flex flex-col border-t border-border px-3.5 py-1.5 text-[13.5px]">
      {watching.length > 0 && (
        <div className="flex min-h-10 items-center">
          <span data-stake-watching={watching.length} className="flex flex-none items-center gap-1.5 text-muted-foreground">
            <People faces={watching.map((w) => ({ id: w.userId, name: w.name }))} />
            {watching.length === 1 ? `${watching[0].name} watching` : `${watching.length} watching`}
          </span>
        </div>
      )}
      {couchId &&
        join.map((j) => (
          <div key={j.leagueId} data-stake-join={j.leagueId} className="flex min-h-12 items-center gap-2.5 border-t border-border first:border-t-0">
            <People faces={j.faces.map((f) => ({ id: f.userId, name: f.name }))} />
            <span className="min-w-0 flex-1 truncate">
              <b className="font-semibold">{matchupKind(j)}</b>
              <span className="text-muted-foreground"> · {j.faces.length} playing</span>
            </span>
            <JoinButton couchId={couchId} g={j} onJoin={onJoin} />
          </div>
        ))}
    </div>
  );
}

/** A matchup's compact head (the Games tab): both teams' marks, the matchup, and when (Live, or its kickoff). */
function MatchupHead({ m, league, final }: { m: Matchup; league: string; final?: ReactNode }) {
  const [away, home] = m.g?.sides ?? [];
  return (
    <div data-matchup-head={m.event} className="mt-3 flex min-h-10 items-center gap-2">
      {away && home && (
        <span className="flex flex-none items-center gap-1">
          <TeamMark abbr={away.abbreviation} color={away.color} size="xs" team={teamKeyOf(league, away.id)} />
          <TeamMark abbr={home.abbreviation} color={home.color} size="xs" team={teamKeyOf(league, home.id)} />
        </span>
      )}
      <b className="type-head min-w-0 flex-1 truncate">{m.title}</b>
      {final ?? <small className={`flex-none text-detail ${m.live ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
        {m.held ? (
          m.held
        ) : m.live ? (
          <span className="inline-flex items-center gap-1.5">
            <i aria-hidden className="size-[7px] rounded-full bg-live" />
            Live
          </span>
        ) : m.over ? (
          "Final"
        ) : m.at ? (
          `${dayOf(m.at)} ${clockOf(m.at)}`
        ) : null}
      </small>}
      {/* Held while it's on: Show once, on the head (part 4's check: its rows said "game score hidden" each, with no Show). */}
      {m.held && !final && m.g && <ShowButton ids={[m.g.id]} league={league} name={m.title} className="-my-1" />}
    </div>
  );
}

/** A row of one of your games: its kind under a matchup's head (or its whole name, a longer game), faces or Just you, its state. */
function GameRow({ r, name, meId, faces, couch, now, matchup = false, so = null, bots = 0, league = null }: { r: Row; name: string; meId: string; faces: { userId: string; name: string }[] | undefined; couch: boolean; now: number; matchup?: boolean; so?: string | null; bots?: number; league?: string | null }) {
  const live = !!r.t?.live.length;
  // On a couch, a game nobody else plays says so where the faces go; solo (no couch) every game is yours alone, so nothing's said.
  const alone = couch && !!faces && faces.filter((f) => f.userId !== meId).length === 0;
  // The move's time: its own deadline, else the next game's kickoff (a one-game game locks at it); under a matchup's head, which says
  // its kickoff, none.
  const by = matchup ? null : (r.move?.deadline ?? r.t?.next ?? null);
  const soon = !!by && Date.parse(by) - now < 24 * 3600_000;
  // Under a matchup's head its time is the head's: a row says only what's yours ("All set", "Live now", "Ended").
  const when = live ? "Live now" : r.t?.ended ? "Ended" : !matchup && r.t?.next ? `${dayOf(r.t.next)} ${clockOf(r.t.next)}` : "All set";
  return (
    <LaunchRow
      data={{ "data-your-game": r.leagueId, "data-due": r.move ? "yes" : undefined, "data-alone": alone ? "yes" : undefined }}
      name={name}
      kind={matchup}
      href={r.href}
      // A longer game held (`league`: "3 results hidden"): Show where the chevron goes (lane 6, BACKLOG 590 (b)), beside the row's link.
      whole={!league || !r.href}
      right={league && r.href ? <HeldShow league={league} leagueIds={[r.leagueId]} fallback={<NavLink href={r.href} tabIndex={-1} aria-hidden className="flex h-16 items-center"><ChevronRight className="size-4 flex-none text-muted-foreground" /></NavLink>} /> : undefined}
      second={
        <>
          {alone ? (
            <small className="flex-none text-detail font-semibold text-muted-foreground">{bots ? `You and ${bots === 1 ? "a bot" : `${bots} bots`} ·` : "Just you ·"}</small>
          ) : (
            faces && faces.length > 0 && <People faces={faces.map((f) => ({ id: f.userId, name: f.name }))} you={{ id: meId, in: true }} />
          )}
          {r.move && <i data-your-due className="size-2 flex-none rounded-full bg-chyron-line" aria-label="Needs you" />}
          {r.move ? (
            // The move in ink (the strip is its yellow: the One Chyron Rule), its time after it, in chyron-line only inside a day
            // (DESIGN.md, Up next: "Under 24 hours the time is in chyron-line in the list").
            <small className="min-w-0 truncate text-detail font-semibold text-foreground">
              {/* A week's picks short, its count kept beside a time ("Pick 3 more · Wed 1:00 PM": lane 6 part 12). */}
              {moveWords(r.move.text)}
              {by && <span className={soon ? "text-chyron-line" : "font-normal text-muted-foreground"}>{` · ${dayOf(by)} ${clockOf(by)}`}</span>}
            </small>
          ) : (
            // A game's own words where it has them (lib/sports/game-glance.ts: "Your pick: Eagles · score held", "Tied 2nd · 1 point
            // behind Jordan"), else its time.
            <small className={`min-w-0 truncate text-detail ${live || so ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
              {so ?? when}
            </small>
          )}
        </>
      }
    />
  );
}

function GroupLabel({ children }: { children: ReactNode }) {
  return <p className="type-label mt-4 pb-0.5 text-muted-foreground">{children}</p>;
}

/** Your games' faces, by game (the couch's games read): a row's people. */
function useFaces() {
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const games = useCouchGames(couch?.id ?? null, !!couch).data?.games;
  const facesOf = useMemo(() => new Map((games ?? []).map((g) => [g.leagueId, g.faces])), [games]);
  // Round e3x: its computer players, the seats without an account (a game "Just you" had one).
  const botsOf = useMemo(() => new Map((games ?? []).map((g) => [g.leagueId, Math.max(0, g.players - g.faces.length)])), [games]);
  return { couch: !!couch, meId: home?.user.id ?? "", facesOf, botsOf };
}

/** Your longer games (over several matchups: a week's Pick'em, a team's season), a row each with its whole name. */
export function LongerGames({ rows, label = "Longer games", league, lnow }: { rows: Row[]; label?: string; league?: string; lnow?: LeagueNow | null }) {
  const { couch, meId, facesOf, botsOf } = useFaces();
  const now = useNow();
  const res = useResults(league ?? "", lnow ?? null);
  const glance = useGlances(league ?? "", res, now);
  if (!rows.length) return null;
  // A longer game's words (a week's picked, right of settled, your place: game-glance.ts), else its picks so far as far as you've
  // seen ("2 of 3 right so far"), from the results read: only its games open to you.
  const soFar = (leagueId: string) => {
    if (!league || !res.ready) return null;
    const g = glance.get(leagueId);
    if (g) return g.line;
    const c = res.counted.filter((x) => x.r.leagueId === leagueId && (x.p.outcome === "right" || x.p.outcome === "wrong"));
    return c.length ? `${c.filter((x) => x.p.outcome === "right").length} of ${c.length} right so far` : null;
  };
  return (
    <section data-longer-games={rows.length} className="mt-2">
      <SportsLabel>{label}</SportsLabel>
      <div className="flex flex-col">
        {rows.map((r) => (
          <GameRow key={r.leagueId} r={r} name={r.name} meId={meId} faces={couch ? facesOf.get(r.leagueId) : undefined} bots={botsOf.get(r.leagueId) ?? 0} couch={couch} now={now} so={soFar(r.leagueId)} league={r.move ? null : (league ?? null)} />
        ))}
      </div>
    </section>
  );
}

/** The last game day's results the tab opens on. */
const DONE_FEW = 3;

/**
 * The Games tab's Your games here, by matchup: each matchup's head (its teams' marks, when), your games on it as rows by their kind,
 * grouped Live now, Coming up, Finished (folded); then the longer games. A matchup with only your team on it isn't listed here: the
 * tab is the games, This week the matchups.
 */
export function MatchupList({ league, lnow }: { league: string; lnow: LeagueNow | null }) {
  const { live, coming, finished, longer, ready, rows } = useMatchups(league, lnow);
  const { couch, meId, facesOf, botsOf } = useFaces();
  const now = useNow();
  const res = useResults(league, lnow);
  const scores = useGameScores();
  const picks = usePushedPage("picks", PICKS_KEYS);
  const glance = useGlances(league, res, now);
  const [allDone, setAllDone] = useState(false);
  if (!ready) return rows.length ? <div aria-busy data-your-games-loading className="mt-6 h-[150px] animate-pulse rounded-[4px] bg-card" /> : null;
  if (!rows.length) return null;
  // BACKLOG 471, 10: a game of places (a draft) being played: your place so far, or Held while its score is (the review: "Live now"
  // alone, so you had to open the game to learn anything). A game of picks keeps its own words.
  const soFar = (r: Row): string | null => {
    const g = glance.get(r.leagueId);
    // Under its matchup's head, which says it's on: the pick alone, never "· score hidden" on every row (the check, l6-glance-critique.md).
    if (g) return g.line.replace(/ · (game )?(score|result) hidden$/, "");
    const x = res.ready ? res.seen.find((y) => y.r.leagueId === r.leagueId) : null;
    if (!x || x.r.asks || x.r.over) return null;
    if (x.held) return "Hidden";
    return x.r.you.place != null ? `${ordinal(x.r.you.place)} of ${x.r.players} · ${(Math.round(x.r.you.points * 10) / 10).toLocaleString("en-US")} so far` : null;
  };
  const block = (ms: typeof live) =>
    ms
      .filter((m) => m.mine.length)
      .map((m) => (
        <div key={m.event} data-matchup={m.event} className="flex flex-col">
          <MatchupHead m={m} league={league} />
          {m.mine.map((r) => (
            // The pick is said in the row's line (game-glance.ts: "Your pick: Eagles"), so the name is the game's alone.
            <GameRow key={r.leagueId} r={r} name={glance.has(r.leagueId) ? r.kind : stakeWords(r, m.g)} meId={meId} faces={couch ? facesOf.get(r.leagueId) : undefined} bots={botsOf.get(r.leagueId) ?? 0} couch={couch} now={now} matchup so={soFar(r) ?? (m.held ? "Hidden" : null)} />
          ))}
        </div>
      ));
  const liveB = block(live);
  // Your moves first (the part 11 check: alex's due Call it and "3 to go" sat under ten rows already settled): a longer game or a matchup
  // with a move of yours due leads the tab as Your move, over what's on (lane 6 part 62's critique: "It's your turn to draft" was below
  // the first view, under seven live rows that needed nothing).
  const dueOn = (m: Matchup) => m.mine.some((r) => !!r.move);
  const dueB = block(coming.filter(dueOn));
  const comingB = block(coming.filter((m) => !dueOn(m)));
  const dueLonger = longer.filter((r) => !!r.move);
  // Results (docs/design-round/sports-results-first-view.md): the newest game day's finished matchups, open, each head its final and
  // each game its outcome; the days before are on Your picks (All results).
  const dayOfM = (m: Matchup) => (m.at ? new Date(m.at).toLocaleDateString("en-CA", { timeZone: "America/New_York" }) : "");
  const mineDone = finished.filter((m) => m.mine.length);
  const newest = mineDone.map(dayOfM).sort().pop() ?? null;
  const today = mineDone.filter((m) => dayOfM(m) === newest);
  const shownIds = new Set(today.flatMap((m) => m.mine.map((r) => r.leagueId)));
  const earlier = res.seen.filter((x) => x.done && !shownIds.has(x.r.leagueId)).length;
  const doneB = today.map((m) => {
    const g = m.g;
    const fin = res.byId.get(m.event) ?? null;
    // Held as its game is, the week's or (a week gone by) the result's own; held too when neither is known (hide.ts finishedMoment).
    const sc = scores(finishedMoment(g ? { id: g.id, league, at: g.at, state: g.state, final: g.final } : null, fin, league));
    const held = !res.ready || !(g || fin) ? { when: "Final" } : sc.started && !sc.open ? { when: sc.when } : null;
    return (
      <div key={m.event} data-matchup={m.event} data-matchup-over className="flex flex-col">
        <MatchupHead m={m} league={league} final={res.ready || res.error ? <FinalScore g={fin} held={held} league={league} /> : /* Not in yet: no word for it ("Hidden" stood beside finals anybody could see). */ <span aria-busy className="block h-4 w-20 flex-none animate-pulse rounded-[3px] bg-secondary motion-reduce:animate-none" />} />
        {/* One row a pick (a week's Pick'em's pick on this game too), each game the same order everywhere; any game of yours the
            results haven't read yet keeps its plain row. */}
        {rowsOn(res, m.event).map((x) => (
          <FinishedRow key={`${x.r.leagueId}:${x.r.events[0]}`} s={x} sides={res.sides} name={rowName(x)} faces={couch && !x.part ? facesOf.get(x.r.leagueId) : undefined} meId={meId} />
        ))}
        {m.mine
          .filter((r) => !res.seen.some((x) => x.r.leagueId === r.leagueId))
          .map((r) => (
            <GameRow key={r.leagueId} r={r} name={stakeWords(r, m.g)} meId={meId} faces={couch ? facesOf.get(r.leagueId) : undefined} bots={botsOf.get(r.leagueId) ?? 0} couch={couch} now={now} matchup />
          ))}
      </div>
    );
  });
  return (
    <section data-your-games={rows.length} className="mt-2">
      <PicksLine league={league} lnow={lnow} onOpen={() => picks.show()} />
      <YourPicksPage league={league} lnow={lnow} open={picks.open} onClose={picks.close} />
      <LongerGames rows={dueLonger} label="Your move" league={league} lnow={lnow} />
      {dueB.length > 0 && !dueLonger.length && <SportsLabel>Your move</SportsLabel>}
      {dueB}
      {(liveB.length > 0 || comingB.length > 0) && <SportsLabel>Your games here</SportsLabel>}
      {liveB.length > 0 && (
        <>
          <GroupLabel>Live now</GroupLabel>
          {liveB}
        </>
      )}
      {comingB.length > 0 && (
        <>
          <GroupLabel>Coming up</GroupLabel>
          {comingB}
        </>
      )}
      <LongerGames rows={longer.filter((r) => !r.move)} league={league} lnow={lnow} />
      {doneB.length > 0 && (
        <section data-your-games-results={doneB.length}>
          <SportsLabel
            aside={
              earlier > 0 ? (
                <button type="button" data-your-games-all-results onClick={() => picks.showWith({ to: "results" })} className="nd-press -my-2 flex h-11 items-center gap-0.5 text-body-small font-semibold text-muted-foreground focus-visible:outline-2 focus-visible:outline-foreground">
                  All results <ChevronRight className="size-4" aria-hidden />
                </button>
              ) : null
            }
          >
            Results
          </SportsLabel>
          {/* A Sunday of thirteen put what you could play next four screens down: the first few, the rest a tap on, in place. */}
          <div className="-mt-3">{allDone ? doneB : doneB.slice(0, DONE_FEW)}</div>
          {doneB.length > DONE_FEW && (
            <button type="button" data-your-games-more={doneB.length - DONE_FEW} aria-expanded={allDone} onClick={() => setAllDone((a) => !a)} className="nd-press flex min-h-11 w-full items-center gap-1 text-body-small font-semibold text-muted-foreground">
              {allDone ? "Fewer" : `${doneB.length - DONE_FEW} more results`}
              <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${allDone ? "rotate-180" : ""}`} aria-hidden />
            </button>
          )}
        </section>
      )}
    </section>
  );
}

/** The couch's games to join by matchup (the Games tab): each matchup's head, its games as rows (the caller's, with Join). */
export function JoinByMatchup({ league, lnow, games, row }: { league: string; lnow: LeagueNow | null; games: JoinGame[]; row: (g: JoinGame, name: string, kind?: boolean) => ReactNode }) {
  const week = useLeagueWeek(league, lnow?.from ?? null, lnow?.to ?? null);
  const upcoming = useUpcomingGames(league, lnow);
  const now = useNow();
  const scores = useGameScores();
  const byId = new Map([...week.games, ...upcoming].map((g) => [g.id, g]));
  const groups = new Map<string, JoinGame[]>();
  const other: JoinGame[] = [];
  for (const j of games) {
    if (j.event) groups.set(j.event, [...(groups.get(j.event) ?? []), j]);
    else other.push(j);
  }
  const ms: Matchup[] = [...groups.entries()]
    .map(([event, js]) => {
      const g = byId.get(event) ?? null;
      const s = g ? scores({ id: g.id, league, at: g.at, state: g.state, final: g.final }) : null;
      const held = !!s && s.started && !s.open;
      return {
        event,
        g,
        title: g ? `${g.sides[0].short} at ${g.sides[1].short}` : matchupWords(joinName(js[0])),
        at: g?.at ?? js[0].kickoff ?? null,
        live: !!g && isOn(g, held, now),
        over: !!g && isOver(g, held, now),
        mine: [],
        join: js,
        team: false,
        couchTeam: false,
        held: held ? s!.when : null,
      };
    })
    .sort((a, b) => (a.at ? Date.parse(a.at) : Infinity) - (b.at ? Date.parse(b.at) : Infinity));
  return (
    <>
      {ms.map((m) => (
        <div key={m.event} data-join-matchup={m.event} className="flex flex-col">
          <MatchupHead m={m} league={league} />
          {m.join.map((j) => row(j, matchupKind(j), true))}
        </div>
      ))}
      {other.map((j) => row(j, joinName(j)))}
    </>
  );
}
