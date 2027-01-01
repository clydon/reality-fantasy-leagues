// Types for results-sanity.js: what an episode's results can't all be at once, and what's odd enough to be looked at.
import type { CheckedFact } from "./sources/check.js";

export interface SanityFact {
  kind: string;
  name: string;
  eventType?: string | null;
  method?: string | null;
  units?: number | null;
}
/** A contest's moments and a vote's, as the season stores them. `alone`: one person wins it, not a side. */
export interface SanityRules {
  contests: { id: string; name: string; alone: boolean; won?: string; second?: string; third?: string; first?: string; last?: string; lost?: string }[];
  votes: { id: string; name: string; none?: string; got?: string; right?: string; wrong?: string; exits: string[] }[];
  /** The ways out that are winning the season, in lower case. */
  wins?: string[];
}
export interface Problem {
  key: string;
  /** It can be so, if a person says it is. False: it can't. */
  sure: boolean;
  text: string;
}
export interface SanityWorth {
  /** What each moment is worth on the show, by type. */
  worth?: Record<string, number>;
  labels?: Record<string, string>;
  /** The most anybody has had in a night so far. */
  best?: number;
}
export function problemsIn(after: SanityFact[], rules: SanityRules | null, o?: SanityWorth & { before?: SanityFact[]; call?: (name: string) => string }): Problem[];
export function bestNight(nights: SanityFact[][], worth: Record<string, number>): number;
export function toHold<T extends SanityFact & { agreed?: boolean }>(coming: T[], standing: SanityFact[], rules: SanityRules | null): T[];
export function settlePicks(marks: CheckedFact[], rules: SanityRules | null, o?: { again?: boolean; struck?: ReadonlySet<string> }): CheckedFact[];
