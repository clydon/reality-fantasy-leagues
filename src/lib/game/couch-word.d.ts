/** The couch's word on one thing about one episode, as couch-word.js's rule makes it. */
export type Word =
  | { state: "none" }
  | { state: "said"; answer: unknown; until: number }
  | { state: "final"; answer: unknown }
  | { state: "disputed"; answers: unknown[]; until: number }
  | { state: "void" };
export function wordOf(says: { by: string; answer: unknown; at: number }[], o?: { alone?: boolean; now?: number }): Word;
export const DISPUTE_HOURS: number;
