import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";

/** Whether it's a sport's game (scored by its stats, or asking about its games): it counts weeks, never episodes. */
const ofSport = (draft: LeagueState) => StateLogic.StatsLogic.on(draft) || StateLogic.StatsLogic.readsGames(draft);

/** What a pool's or question game's night asks, for its first night (lane 7 part 5, the watch along's; part 6, the Games row's before
 *  the start too): "4 questions", "rank who goes home", "everyone starts with 500", "pick 2 each episode", "3 lives each", "points at the
 *  finale"; null for any other game (modules.ts firstNightWords says those in the game's own terms). */
export function asksWords(draft: LeagueState): string | null {
  const g = StateLogic.gameOf(draft) as unknown as { ask?: { asked?: string; answer?: string }[]; score?: { bank?: { start?: number } | null }; get?: { each?: number }; rank?: { by?: string } };
  const each = (g.ask ?? []).filter((q) => q.asked !== "once");
  if (StateLogic.piecesOf(draft).hasCalls && !StateLogic.pickEmCallsOn(draft)) return "calls as the episode plays";
  // Only a game whose points are its once-asked questions (season calls): a team game with a finale call (Outlast's "Who wins?")
  // scores every episode (lane 7 part 6: Couch Cup's first night said "points at the finale").
  if (!each.length && (g.ask ?? []).length && !StateLogic.piecesOf(draft).hasRoster) return "points at the finale";
  if (g.score?.bank?.start != null) return `everyone starts with ${g.score.bank.start.toLocaleString("en-US")}`;
  if (each.some((q) => q.answer === "confidence")) return "rank who goes home";
  if (each.length === 1 && each[0].answer === "trivia") return "trivia on each episode";
  const sport = ofSport(draft);
  // (An episode's questions are five: docs/PLAN-story-games.md.)
  const n = each.reduce((k, q) => k + (q.answer === "see" ? 5 : 1), 0);
  // (A ceremony's are its awards, and how it's won is what there is to say of it.)
  const ballot = each.find((q) => (q as { awards?: boolean }).awards) as { longShots?: boolean; films?: string } | undefined;
  if (ballot?.films) return "a point for every award yours win";
  if (ballot) return ballot.longShots ? "long shots pay more" : "most right wins";
  if (each.length) return `${n} ${n === 1 ? "question" : "questions"} ${sport ? "a week" : "an episode"}`;
  const pieces = StateLogic.piecesOf(draft);
  if (pieces.hasWeeklyPicks && StateLogic.PickEmLogic.byMoments(draft)) {
    const k = g.get?.each ?? 1;
    return `pick ${k} each episode`;
  }
  const lives = pieces.hasWeeklyPicks ? StateLogic.PickEmLogic.parts(draft)?.lives : null;
  if (typeof lives === "number" && lives > 1) return `${lives} lives each`;
  // What wins it, or what it does for you, where nothing's asked by name (lane 7 part 13: "4 playing" said nothing of the game).
  const stages = StateLogic.StageLogic.on(draft) ? StateLogic.StageLogic.stages(draft) : [];
  if (stages.length && stages[0].name) return `${stages.length} stages · ${stages[0].name} first`;
  // (Three people for $100: everybody on it counts, and who they are is what there's to do. As its tile in Start a game has it.)
  const paid = StateLogic.PaidLogic.config(draft);
  if (paid) return `${g.get?.each} people for $${paid.total}`;
  const best = StateLogic.ActiveRosterLogic.bestOf(draft);
  if (best) return `your best ${best} count each ${sport ? "week" : "episode"}`;
  if (g.rank?.by === "weeks") return `win the most ${sport ? "weeks" : "episodes"}`;
  if (g.rank?.by === "worth") return "the most valuable team wins";
  // Drafted once and nothing to set (Outlast, Out of a hat): what the team does for you.
  if (pieces.hasRoster && !pieces.hasActiveRoster) return "your whole team counts";
  return null;
}

/** A bank's game (the Betting pool): its standing is the bank (lane 7 part 5). */
export const isBank = (draft: LeagueState): boolean => !!(StateLogic.gameOf(draft) as unknown as { score?: { bank?: unknown } }).score?.bank;
