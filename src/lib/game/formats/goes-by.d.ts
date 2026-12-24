// Typings for goes-by.js.

/** Someone in a season's cast, as the question and its reading need them. `ask`: nobody has said what they go by. */
export interface GoesByPerson {
  id: string;
  name: string;
  goesBy?: string | null;
  ask: boolean;
}
/** Someone an answer names, and the sentence that shows it. */
export interface GoesByHeard {
  id: string;
  name: string;
  goesBy: string;
  says: string;
}
/** What an answer said that isn't used, and why. */
export interface GoesByLeft {
  name: string;
  said: string;
  why: string;
}
export function buildGoesByPrompt(q: { show: string; number: number | string; name?: string | null; network?: string | null; year?: number | null; names: string[] }): string;
export function readGoesBy(answer: string, cast: GoesByPerson[]): { heard: GoesByHeard[]; left: GoesByLeft[] };
export function agreeGoesBy(first: GoesByHeard[], second: GoesByHeard[], cast: GoesByPerson[]): { fills: GoesByHeard[]; left: GoesByLeft[] };
