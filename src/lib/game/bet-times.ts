import { ticketTimes } from "./likely.js";

/** A question as a screen has it, as far as what it pays goes (server/answers.ts QuestionView). */
export interface Paying {
  odds: "even" | "pool" | number | null;
  /** A yes or no paying by how likely each is. */
  oddsOf?: Record<string, number>;
  ticket: { min: number; pays: number[]; likely?: true; /** What that comes to at the most, where the game says. */ most?: number } | null;
}

/** What a right bet returns, times what's on it: even money 2. By the answer where each pays its own. */
export const timesOf = (q: Pick<Paying, "odds" | "oddsOf">, answer: unknown): number => q.oddsOf?.[String(answer)] ?? (typeof q.odds === "number" ? q.odds : 2);

/** What a ticket wins with these bets on it, times what's on it (none of it the stake back), or null with too few. As the engine pays it (game-spec/answers.js ticketTimes): two names on one bet come true twice as
 *  often, so they pay half. */
export function ticketWins(t: NonNullable<Paying["ticket"]>, parts: { q: Pick<Paying, "odds" | "oddsOf">; answer: unknown }[]): number | null {
  if (parts.length < t.min) return null;
  if (!t.likely) return t.pays[parts.length - t.min] ?? null;
  return Math.round((ticketTimes(parts.map((p) => timesOf(p.q, p.answer) / (Array.isArray(p.answer) ? p.answer.length : 1)), t.most) - 1) * 100) / 100;
}
