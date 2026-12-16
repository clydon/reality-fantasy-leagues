// Types for check.js (an episode's results checked against a show's own sources).
export interface SourceFact {
  kind: string;
  name: string;
  eventType?: string | null;
  method?: string | null;
  units?: number | null;
  juryVotes?: number | null;
  postMerge?: boolean;
}

export interface CheckedFact {
  key: string;
  kind: string;
  name: string;
  eventType: string | null;
  method: string | null;
  units: number | null;
  juryVotes: number | null;
  postMerge: boolean;
  factId: string | null;
  inGames: boolean;
  locked: boolean;
  yes: string[];
  no: string[];
  mark: "missed" | "wrong" | "ok" | "split" | "unchecked" | "differs";
  pick: boolean;
  /** It rests on the AI's look alone. */
  soft: boolean;
  theirUnits: number | null;
  theirMethod: string | null;
  /** Looked up again, and the two answers don't agree on who left. */
  exits?: true;
  /** Looked up again: the other answer's opposite of it ("Picked", "Not picked"), by key. */
  pair?: string;
}

export function checkFacts(input: {
  live?: (SourceFact & { id: string; locked?: boolean })[];
  held?: SourceFact[];
  /** An episode looked up again: every kind of result, and `differs`. */
  again?: boolean;
  sources?: { id: string; soft?: boolean; own: SourceFact[]; onHeld: SourceFact[]; onOthers: Record<string, SourceFact[]> }[];
}): CheckedFact[];

/** An answer's definite values laid over a research payload. */
export function layOver<T>(base: T, answer: { people?: Record<string, unknown>[]; episode?: Record<string, unknown> }): T;

export function keyOf(f: SourceFact): string;
