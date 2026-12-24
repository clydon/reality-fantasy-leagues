"use client";

import { useLeaguesNow, type WeekGame } from "../data";
import { toast } from "../ui/toast";
import { useLeagueWeek } from "./sheets";
import { showScores, unshowScore, useGameScores, useNow } from "./scores";
import { eastDay } from "@/lib/sports/hold";

// The spoiler shield on a league's pages (BACKLOG 427; docs/design-round/spoiler-shield-journey.md): the games held from you now.
// Only the hold window's can be (hold.ts): a weekly league's current week, a daily league's latest day (read with the two before it).

/** "Bills at Chiefs". */
export const gameName = (g: WeekGame) => `${g.sides[0].short} at ${g.sides[1].short}`;

/** The league's games held from you now (begun, in its window, not shown, not seen), not ones you're watching as if live. */
export function useHeldGames(league: string): { games: WeekGame[]; ready: boolean } {
  const lnow = useLeaguesNow([league])[0]?.data ?? null;
  const now = useNow();
  const weekly = !!lnow?.weeks.length;
  const from = lnow ? (weekly ? lnow.from : eastDay(now, -2)) : null;
  const to = lnow ? (weekly ? lnow.to : eastDay(now, 0)) : null;
  const week = useLeagueWeek(league, from, to, !!from);
  const score = useGameScores();
  const games = week.games.filter((g) => {
    const s = score(g);
    return s.started && !s.open && !s.recording;
  });
  return { games, ready: !!lnow && !week.loading };
}

/** Show these games' scores, kept with your account, with one take-back for them all (a reveal can't be unseen, only covered again). */
export function showGames(games: WeekGame[], league: string) {
  if (!games.length) return;
  const words = games.length === 1 ? `${gameName(games[0])} shown` : `${games.length} games shown`;
  void showScores(games.map((g) => g.id), league, { here: () => toast(words, { undo: () => games.forEach((g) => unshowScore(g.id, league)), label: "Hide again" }) });
}
