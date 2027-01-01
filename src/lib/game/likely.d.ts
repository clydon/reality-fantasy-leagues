/** What a right bet on somebody by name (or a team) pays, times what's on it. */
export function nameTimes(o: { of: number; usual?: number; last?: boolean; team?: boolean }): number;
/** A yes or no, by the share of episodes it's happened in on the show. */
export function yesNoTimes(share: number | null | undefined, yes: boolean): number;
/** A ticket: its parts multiplied. */
export function ticketTimes(parts: number[], most?: number): number;
export const LEAST: number;
export const MOST: number;
