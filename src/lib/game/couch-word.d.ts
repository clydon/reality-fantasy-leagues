/** The couch's word on one question about one episode, as couch-word.js's rule (the couch's own moments' rule) makes it. */
export type Word =
  | { state: "none" }
  | { state: "final"; answer: unknown; by: "runner" | "agreed" }
  | { state: "waiting"; answers: { answer: unknown; votes: number }[] };
export function wordOf(says: { by: string; answer: unknown; at: number }[], o?: { runners?: Iterable<string> }): Word;
