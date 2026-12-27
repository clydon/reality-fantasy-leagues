// Types for the part of trivia-research.js the Next app calls (the desk's Research and the bot: a run's question).
import type { Pool } from "pg";
import type { BlindSeason } from "@/lib/server/blind";

export interface TriviaAbout {
  showName: string;
  season: number;
  term?: string;
  cast: { name: string; goesBy?: string; out: number | null }[];
  /** A later episode's out: whoever writes about this one is told only what `blind` says, and never which season it is. */
  later?: boolean;
  blind?: BlindSeason | null;
}
/** Who's in the season and when each left, for a trivia run about episode `n`. */
export function castFor(pool: Pool, seasonId: string, n: number, opts?: { later?: boolean; blind?: ((seasonId: string, through: number) => Promise<BlindSeason>) | null }): Promise<TriviaAbout>;
/** Trivia's question: questions about episode `episode` and the season so far. */
export function buildTriviaPrompt(o: TriviaAbout & { episode: number; airedAt?: string | null }): string;
