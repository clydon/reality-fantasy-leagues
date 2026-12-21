import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";

/** What a pool's or question game's night asks, for its first night (lane 7 part 5, the watch along's; part 6, the Games row's before
 *  the start too): "4 questions", "rank who goes home", "everyone starts with 500", "pick 2 a night", "3 lives each", "points at the
 *  finale"; null for any other game (modules.ts firstNightWords says those in the game's own terms). */
export function asksWords(draft: LeagueState): string | null {
  const g = StateLogic.gameOf(draft) as unknown as { ask?: { asked?: string; answer?: string }[]; score?: { bank?: { start?: number } | null }; get?: { each?: number } };
  const each = (g.ask ?? []).filter((q) => q.asked !== "once");
  if (StateLogic.piecesOf(draft).hasCalls && !StateLogic.pickEmCallsOn(draft)) return "calls as the episode plays";
  // Only a game whose points are its once-asked questions (season calls): a team game with a finale call (Outlast's "Who wins?")
  // scores every episode (lane 7 part 6: Couch Cup's first night said "points at the finale").
  if (!each.length && (g.ask ?? []).length && !StateLogic.piecesOf(draft).hasRoster) return "points at the finale";
  if (g.score?.bank?.start != null) return `everyone starts with ${g.score.bank.start.toLocaleString("en-US")}`;
  if (each.some((q) => q.answer === "confidence")) return "rank who goes home";
  if (each.length) return `${each.length} ${each.length === 1 ? "question" : "questions"}`;
  const pieces = StateLogic.piecesOf(draft);
  if (pieces.hasWeeklyPicks && StateLogic.PickEmLogic.byMoments(draft)) {
    const k = g.get?.each ?? 1;
    return `pick ${k} a night`;
  }
  const lives = pieces.hasWeeklyPicks ? StateLogic.PickEmLogic.parts(draft)?.lives : null;
  if (typeof lives === "number" && lives > 1) return `${lives} lives each`;
  return null;
}

/** A bank's game (the Betting pool): its standing is the bank (lane 7 part 5). */
export const isBank = (draft: LeagueState): boolean => !!(StateLogic.gameOf(draft) as unknown as { score?: { bank?: unknown } }).score?.bank;
