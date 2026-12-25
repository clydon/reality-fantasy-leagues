"use client";

import { eastDay } from "@/lib/sports/matchup";
import { teamsToldOn } from "@/lib/sports/hide";
import { useSportsHeld, useSportsWeek } from "../data";
import { useGameScores, useMayHold, useNow } from "./scores";

const NONE: ReadonlySet<string> = new Set();

/**
 * The teams of a league whose record waits for you (hide.ts teamsToldOn), for a list with games still to come: each of the league's games since your hold's
 * window, by the phone's own rule for whether its score is held. None for somebody nothing's held from, and nothing's read for them. Null till it's known:
 * no record is drawn before.
 */
export function useRecordsHeld(league: string | null, enabled = true): ReadonlySet<string> | null {
  const may = useMayHold(league ?? "", enabled && !!league) && enabled && !!league;
  const now = useNow();
  const since = useSportsHeld(may).data?.windows[league ?? ""];
  const games = useSportsWeek(since ? eastDay(since) : null, league ? [league] : [], may && !!since, { only: true, to: eastDay(now) }).data;
  const scores = useGameScores(may);
  if (!may) return NONE;
  if (!games) return null;
  return teamsToldOn(
    games.days.flatMap((d) => d.games).filter((g) => g.league === league),
    (g) => ((s) => s.started && !s.open)(scores(g))
  );
}
