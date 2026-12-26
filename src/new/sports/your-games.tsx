"use client";

// Your games in a league by the matchup they're on, for its Schedule (screens/league-scores.tsx; docs/design-round/couch-quiet-journey.md, round 22c;
// the user, 2026-12-06: "Is it fair to say game should be just organized by actual game (patriots vs bills)"). A matchup holds your games on it (each
// by its kind, your pick beside it), your team's game, and the couch's games on it you could join: what a game's tile wears in rows under it
// (StakeHead, StakeFoot; `tight`, on a tile half the phone's width). The league's Games tab lists the same games by how long they last (sports/us/our-games.ts).

import { Fragment, useMemo } from "react";
import { Gamepad2 } from "lucide-react";
import { useCouchGames, useCurrentCouch, useHome, useMySportsGames, type GameTimes, type JoinGame, type WeekGame } from "../data";
import { joinable, JoinButton } from "../couch/join-game";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { People } from "../show/whats-on";
import { sportsGameName } from "@/lib/sports/play-name";
import { byStart, startOf } from "@/lib/sports/matchup-order";
import type { LeagueNow } from "@/lib/sports/league-now";
import { begun, isOn, isOver, useGameScores, useNow } from "./scores";
import { Mark, useResults } from "./results";
import { useLeagueGames, useLeagueWeek } from "./sheets";
import { useTableTeams, useUpcomingGames } from "../screens/league-page";

/** One of your games here. */
export type Row = {
  leagueId: string;
  seasonId: string;
  /** "Pick'em · Bills at Chiefs", "Pick'em · Every Cowboys game". */
  name: string;
  /** "Pick'em", "Squares", "A draft". */
  kind: string;
  /** What it's on ("Bills at Chiefs", "Week 16", "Every Cowboys game"). */
  on: string | null;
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
    const open = (games ?? []).filter((g) => g.seasonId && here.has(g.seasonId) && joinable(g) && !g.you?.playing && !g.played && !(g.kickoff && Date.parse(g.kickoff) <= now)).sort((a, b) => soon(a) - soon(b));
    return { shared: open.filter((g) => g.faces.length >= 2), alone: open.filter((g) => g.faces.length < 2), all: open };
  }, [games, seasons, yours, league, now]);
}

/** Your games here, a row each. */
export function useYourRows(league: string): { rows: Row[]; ready: boolean } {
  const { yours, moveOf, ready } = useLeagueGames(league);
  const mine = useMySportsGames(true).data;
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
      on: g.on?.what ?? null,
      t,
      move: m ? { text: m.text, href: m.href, deadline: m.deadline ?? null } : null,
      href: m?.href ?? paths.gamePage(seasonId, g.leagueId),
      pick,
    };
  });
  return { rows, ready: ready && !!mine };
}

/** Your games and the couch's here, by matchup. */
export function useMatchups(league: string, lnow: LeagueNow | null) {
  const now = useNow();
  const { rows, ready } = useYourRows(league);
  const week = useLeagueWeek(league, lnow?.from ?? null, lnow?.to ?? null);
  const upcoming = useUpcomingGames(league, lnow);
  const { teams, meId } = useTableTeams(league);
  const toJoin = useCouchToJoin(league);
  const scores = useGameScores();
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
  for (const r of rows) if (r.t?.event) get(r.t.event, matchupWords(r.name), startOf(r.t)).mine.push(r);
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
  const all = [...groups.values()].sort(byStart);
  const stake = (m: Matchup) => m.mine.length > 0 || m.team;
  return {
    live: all.filter((m) => stake(m) && m.live),
    coming: all.filter((m) => stake(m) && !m.live && !m.over),
    finished: all.filter((m) => stake(m) && m.over).reverse(),
    // Matchups only the couch has a stake in (its teams', its games to join): live first, then by kickoff.
    couch: all.filter((m) => !stake(m) && !m.over && (m.couchTeam || m.join.length > 0)).sort((a, b) => Number(b.live) - Number(a.live) || byStart(a, b)),
    ready,
  };
}

/** "Pick'em (Chiefs)": a game by its kind, with your pick on its matchup when you made one. */
export function stakeWords(r: Row, g: WeekGame | null): string {
  const side = r.pick && g ? g.sides.find((s) => s.id === r.pick)?.short : null;
  return side ? `${r.kind} (${side})` : r.kind;
}

/** Under any of a game's tiles: a row a thumb can hit, its width whatever the tile's is. */
const ROW = "flex min-h-11 items-center gap-2 border-t border-border text-body-small";

/**
 * Your games on this matchup alone, each a link to its game with its mark once it's over ("Squares ✓"; a move due says "to do"). Who wins isn't said once your
 * side of it is lit over it (`pick`, the side the tile shows as yours): over every game of a week it said one thing sixteen times (the user, 2026-12-26). A
 * finished game's mark is held where its score is (sports/results.tsx). Nothing when you play nothing on it.
 */
export function StakeHead({ m, pick, tight = false }: { m: Matchup; pick: string | null; tight?: boolean }) {
  const res = useResults(m.over ? (m.g?.league ?? "") : "", null);
  const markOf = (leagueId: string) => {
    const x = res.seen.find((y) => y.r.leagueId === leagueId);
    const p = x && !x.held && x.r.picks.length === 1 ? x.r.picks[0] : null;
    return p && (p.outcome === "right" || p.outcome === "wrong") ? p.outcome : null;
  };
  const mine = m.mine.filter((r) => r.move || r.kind !== "Who wins" || !pick || (!!r.pick && r.pick !== pick));
  if (!mine.length) return null;
  return (
    <div data-stake-head={m.event} className={`${ROW} ${tight ? "px-2.5" : "px-3"}`}>
      <Gamepad2 className="size-[18px] flex-none text-muted-foreground" aria-label="You're playing" />
      <span className="min-w-0 flex-1 leading-snug">
        {mine.map((r, i) => (
          <Fragment key={r.leagueId}>
            {i > 0 && <span className="text-muted-foreground"> · </span>}
            <span className={tight ? "" : "whitespace-nowrap"}>
              <NavLink href={r.href} data-stake-game={r.leagueId} className="relative z-[1] -my-3.5 py-3.5 font-semibold underline decoration-foreground/30 underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-foreground">
                {r.pick === pick ? r.kind : stakeWords(r, m.g)}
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

/** Under a matchup's tile: who on the couch is watching it, and the couch's games on it you could join (your own games on it: StakeHead). */
export function StakeFoot({ m, couchId, onJoin, watching, tight = false }: { m: Matchup; couchId: string | null; onJoin: (g: JoinGame) => void; watching: { userId: string; name: string }[]; tight?: boolean }) {
  const join = couchId ? m.join : [];
  if (!join.length && !watching.length) return null;
  const pad = tight ? "px-2.5" : "px-3";
  return (
    <div data-stake={m.event} className="flex flex-col">
      {watching.length > 0 && (
        <div className={`${ROW} ${pad}`}>
          <span data-stake-watching={watching.length} className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
            <People faces={watching.map((w) => ({ id: w.userId, name: w.name }))} />
            <span className="min-w-0 leading-tight">{watching.length === 1 ? `${watching[0].name} watching` : `${watching.length} watching`}</span>
          </span>
        </div>
      )}
      {couchId &&
        join.map((j) => (
          <div key={j.leagueId} data-stake-join={j.leagueId} className={`${ROW} py-1.5 ${pad}`}>
            {!tight && <People faces={j.faces.map((f) => ({ id: f.userId, name: f.name }))} />}
            <span className="min-w-0 flex-1 leading-tight">
              <b className="font-semibold">{matchupKind(j)}</b>
              <span className={`text-muted-foreground ${tight ? "block text-detail" : ""}`}>
                {tight ? "" : " · "}
                {j.faces.length} playing
              </span>
            </span>
            <JoinButton couchId={couchId} g={j} onJoin={onJoin} />
          </div>
        ))}
    </div>
  );
}
