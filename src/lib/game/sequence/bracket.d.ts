// Types for a bracket question's pieces (./bracket.js, docs/PLAN-start-a-game-gpt.md track L, L4 part 2).
import type { SportsGameFacts } from "../game-spec";

/** A draw as a card's facts have it: its first round (by its distance from the final), who enters where, each round's matches
 *  and winners so far, and whether its final is won. */
export interface BracketField {
  first: number | null;
  entrants: Record<string, number>;
  matches: Record<number, [string, string][]>;
  winners: Record<number, string[]>;
  over: boolean;
}
/** A bracket answer: each round's winners by its distance from the final ("1" the final). */
export type BracketAnswer = Record<string, string[]>;

/** The draw a league's playoffs are, as a bracket question names it. */
export const PLAYOFFS: "playoffs";
export function bracketOf(bouts: SportsGameFacts["bouts"], cls: string): BracketField;
export function bracketProblem(value: unknown, field?: BracketField | null): string | null;
export function bracketPoints(q: { points?: number; rounds?: "double" | "same" }, field: BracketField | null, answer: unknown): number;
export function roundWorth(q: { points?: number; rounds?: "double" | "same" }, k: number, first: number): number;

/** A pick's state on the draw so far: won that round, lost at or before it, or still to play. */
export type PickState = "right" | "out" | "open";
/** How one bracket stands on a draw as played (lane 6 part 24): see bracket.js bracketStanding. */
export interface BracketStanding {
  first: number;
  /** The round on (its distance from the final). */
  now: number;
  right: number;
  decided: number;
  points: number;
  possible: number;
  champion: string | null;
  championOut: { k: number; by: string } | null;
  over: boolean;
  rounds: {
    k: number;
    worth: number;
    matches: { a: string; b: string; winner: string | null; mine: string | null }[];
    picks: { id: string; state: PickState }[];
    still: { id: string; state: PickState }[];
    done: boolean;
  }[];
}
export function bracketStanding(q: { points?: number; rounds?: "double" | "same" }, field: BracketField | null, answer: unknown): BracketStanding | null;
