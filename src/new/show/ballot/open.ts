"use client";

import type { GameView } from "../../data";

// A ballot opened from anywhere signed in: its own page (show/game-page.tsx), never a sheet of questions. Which games are one is noted as they're read (data.ts), as "What happens next?"'s are
// (story/open.ts), so whatever opens a game's questions (questions.tsx openSheet: the strip, a card's button, the run of moves) goes there for one of these.

/** Whether what it asks is who wins a ceremony's awards. */
export const isBallotGame = (g: Pick<GameView, "page">) => g.page.questions.some((q) => q.control === "ballot");
const ballots = new Set<string>();
export function noteBallots(games: (Pick<GameView, "leagueId" | "page"> | null | undefined)[]) {
  for (const g of games) if (g?.page && isBallotGame(g)) ballots.add(g.leagueId);
}
export const isBallot = (leagueId: string) => ballots.has(leagueId);
