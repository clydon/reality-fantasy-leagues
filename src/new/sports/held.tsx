"use client";

import { useLeaguesNow, type WeekGame } from "../data";
import { toast } from "../ui/toast";
import { useLeagueWeek } from "./sheets";
import { showScores, unshowScore, useFirstHeld, useGameScores, useMayHold, useNow } from "./scores";
import { windowDays } from "@/lib/sports/hold";

// The spoiler shield on a league's pages (BACKLOG 427; docs/design-round/spoiler-shield-journey.md): the games held from you now.
// Only the hold window's can be (hold.ts windowDays): a weekly league's current week, a daily league's latest day (read with the two before it).

/** "Bills at Chiefs". */
export const gameName = (g: WeekGame) => `${g.sides[0].short} at ${g.sides[1].short}`;

/** The league's games in its hold window, held or not. `ready`: they're in, or none could be held from you. */
function useWindowGames(league: string, enabled = true): { games: WeekGame[]; ready: boolean } {
  const q = useLeaguesNow(enabled ? [league] : [])[0];
  const now = useNow();
  const days = q?.data ? windowDays(q.data, now) : null;
  // (Its calendar can't be read: from today on is what there is.)
  const failed = !days && !!q?.isError;
  const week = useLeagueWeek(league, days?.from ?? null, days?.to ?? null, enabled && (!!days || failed));
  const may = useMayHold(league, enabled);
  return { games: week.games, ready: ((!!days || failed) && !week.loading) || !may };
}

/** The league's games held from you now (begun, in its window, not shown, not seen), not ones you're watching as if live. */
export function useHeldGames(league: string): { games: WeekGame[]; ready: boolean } {
  const week = useWindowGames(league);
  const score = useGameScores();
  const games = week.games.filter((g) => {
    const s = score(g);
    return s.started && !s.open && !s.recording;
  });
  return { games, ready: week.ready };
}

/** When the first of the league's games held from you now began (ISO), or null when none is: what its players' numbers count up to
 *  (docs/PLAN-player-stats.md 1.5: a sport you're hiding counts through the last game you've seen). `known`: false until it can say, and nothing
 *  should be read before it does. */
export function useHeldFrom(league: string, enabled = true): { from: string | null; known: boolean } {
  const { games, ready } = useWindowGames(league, enabled);
  const first = useFirstHeld(games);
  return { from: first.from, known: first.known && ready };
}

/** Show these games' scores, kept with your account, with one take-back for them all (a reveal can't be unseen, only covered again). */
export function showGames(games: WeekGame[], league: string) {
  if (!games.length) return;
  const words = games.length === 1 ? `${gameName(games[0])} shown` : `${games.length} games shown`;
  void showScores(games.map((g) => g.id), league, { here: () => toast(words, { undo: () => games.forEach((g) => unshowScore(g.id, league)), label: "Hide again" }) });
}
