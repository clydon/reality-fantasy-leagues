"use client";

import { useTableTeams, useUpcomingGames } from "../../screens/league-page";
import { fanOf } from "@/lib/sports/couch-table";
import { eastDay } from "@/lib/sports/hold";
import type { LeagueNow } from "@/lib/sports/league-now";
import { firstGame } from "@/lib/sports/us-start";
import type { WeekGame } from "../../data";
import { openMakeGame } from "../make-open";
import { isOn, useGameScores, useNow } from "../scores";
import { openSports, useLeagueWeek } from "../sheets";
import type { SportTarget } from "../start-handoff";

/**
 * A league's Start a game (its Games tab; the Games page, for somebody here for a sport): the wall, on the league's own season (src/new/start/sport-wall.tsx). Its one game is yours or the
 * couch's own rivalry first, the one asked for (`event`), else whatever's next; what's on now is a row over the covers, for the rest of it. `onPicks`: the way to the week's own picks, which
 * are always on, so Pick'em goes there and none is started.
 */
export function useLeagueStart(p: { league: string; name: string; lnow: LeagueNow | null; onPicks: (() => void) | null }): (event?: string | null) => void {
  const target = useLeagueTarget(p);
  return (event = null) => openSports({ kind: "start", target: target(event) });
}

/** What it opens on, for the wall where it stands on a page (the Games page: src/new/play/new-game.tsx). */
export function useLeagueTarget({ league, name, lnow, onPicks }: Parameters<typeof useLeagueStart>[0]): (event?: string | null) => Extract<SportTarget, { kind: "slate" }> {
  const now = useNow();
  const { teams, meId } = useTableTeams(league);
  const pre = !!lnow?.pre;
  const upcoming = useUpcomingGames(league, lnow).filter((g) => g.sides.length === 2);
  const week = useLeagueWeek(league, lnow?.from ?? null, lnow?.to ?? null).games;
  const scores = useGameScores();
  // (One that's held goes by the clock: going as it ended said it had.)
  const held = (g: WeekGame) => ((s) => s.started && !s.open)(scores({ id: g.id, league, at: g.at, state: g.state, final: g.final }));
  const live = pre ? [] : week.filter((g) => g.sides.length === 2 && isOn(g, held(g), now));
  const mine = new Set(teams.filter((t) => t.followers.some((f) => f.id === meId)).map((t) => t.id));
  const yours = (g: WeekGame) => g.sides.some((s) => mine.has(s.id));
  /** Two of you, one on each side. */
  const between = (g: WeekGame) => {
    const fans = g.sides.flatMap((s) => ((t) => (t && fanOf(t, meId)) ?? [])(teams.find((t) => t.id === s.id)));
    return fans.length === 2 && fans[0].id !== fans[1].id;
  };
  // (Three days ahead is as far as a league with games every night is asked to look before it's whatever's next.)
  const soon = (g: WeekGame) => (lnow?.week && lnow.to ? eastDay(Date.parse(g.at!)) <= lnow.to : Date.parse(g.at!) - now < 3 * 86_400_000);
  const first = pre ? null : firstGame(upcoming, { soon, yours, between });
  return (event = null) => ({
    kind: "slate",
    league,
    leagueName: name,
    event: (event && upcoming.some((g) => g.id === event) ? event : first?.id) ?? undefined,
    also: [...live].sort((a, b) => Number(yours(b)) - Number(yours(a))).slice(0, 2).map((g) => ({ id: `on-now-${g.id}`, title: `${g.sides[0].short} at ${g.sides[1].short}`, sub: "On now. Play the rest of it", onPick: () => openMakeGame({ league, event: g.id }) })),
    instead: onPicks ? { "sp-pickem": onPicks } : undefined,
  });
}
