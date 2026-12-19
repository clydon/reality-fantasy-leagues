"use client";

import { useMemo } from "react";
import { useCurrentCouch, useGameCall, useHome, useLeaguesNow, useMatchup, useMatchupCouch, useMatchupGame, useWatching, type MatchupCouchGame, type MatchupGame, type PickMatchup } from "../../data";
import { useGameScore, useNow } from "../scores";
import { useWeekPicks } from "../week-picks";
import { eastDay } from "@/lib/sports/team-season";

// The matchup screen's model (docs/design-round/matchup-spec.md): one game's reads gathered once, in the order the screen asks for them,
// with what the spoiler shield holds already decided (`held`: nothing that is a result may show while it's true). The screen draws;
// this decides.

export type Moment = "pre" | "live" | "final" | "off";

export interface MatchupModel {
  ready: boolean;
  missing: boolean;
  league: string;
  event: string;
  game: MatchupGame | null;
  moment: Moment;
  /** The score held from you (scores held, a final you haven't seen, watching it as if live, behind on your own clock). */
  held: boolean;
  /** Its week as its league cuts it ("Week 12"), from the game's own day: never a team's season's game count. */
  week: string | null;
  leagueName: string;
  meId: string;
  couchId: string | null;
  /** The couch's games it counts in, the read's order (a call first). */
  games: MatchupCouchGame[];
  /** Who on the couch is watching it now (the live view's presence). */
  watching: { userId: string; name: string }[];
  /** The pick-matchup read (records going in, home and away records, the last five, points a game, who's hurt, the line). */
  matchup: PickMatchup | null;
}

export function useMatchupModel(league: string, event: string): MatchupModel {
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const couchId = couch?.id ?? null;
  const gq = useMatchupGame(league, event);
  const game = gq.data?.game ?? null;
  const cq = useMatchupCouch(couchId, league, event);
  const sc = useGameScore(game ? { id: event, at: game.at, state: game.state, final: game.state === "post" } : null);
  const mq = useMatchup(league, event, game?.sides[0].id ?? "", game?.sides[1].id ?? "", !!game);
  const wq = useWatching(couchId, league);
  const now = useLeaguesNow([league])[0]?.data ?? null;
  const day = game?.at ? eastDay(game.at) : null;
  const week = useMemo(() => (day && now ? (now.weeks.find((w) => day >= w.from && day <= w.to)?.label ?? null) : null), [day, now]);
  const moment: Moment = !game ? "pre" : game.state === "in" ? "live" : game.state === "post" ? "final" : "pre";
  return {
    ready: !!game && !!home && (!couchId || cq.isFetched),
    missing: gq.isError,
    league,
    event,
    game,
    moment,
    held: !!game && game.state !== "pre" && !sc.open,
    week,
    leagueName: now?.leagueName ?? league.split("/").pop()!.toUpperCase(),
    meId: home?.user.id ?? "",
    couchId,
    games: cq.data?.games ?? [],
    watching: (wq.data?.watching ?? []).filter((w) => w.game === event).map((w) => ({ userId: w.userId, name: w.name })),
    matchup: mq.data ?? null,
  };
}

/**
 * A side picked in a couch game on this matchup: the couch's Call it (its first tap starts it, a later one joins), or your week's
 * Pick'em (one sheet for the week: this game's pick in it). Resolves to what the screen says after ("Picked · 3 of 7 in your
 * Pick'em"), or nothing.
 */
export function usePickWriters(league: string, couchId: string | null) {
  const call = useGameCall(couchId, league);
  const week = useWeekPicks(league);
  return {
    call: (event: string, home: string, side: string | null) => call({ event, team: home, side }),
    week: (event: string, side: string | null) => week.pick(event, side),
    weekSheet: (event: string) => week.sheetOf(event),
  };
}

export { useNow };
