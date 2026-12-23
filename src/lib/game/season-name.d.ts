/** A season as its name is made from it: its number, and what its network calls it where that's something else. */
export interface SeasonNamed {
  seasonNumber: number | null | undefined;
  seasonCalled: string | null | undefined;
}
/** " 5", ": New Blood", or "" with neither: after the show's name. */
export function seasonTail(s: SeasonNamed | null | undefined): string;
/** "Season 5", "New Blood", or "". */
export function seasonWord(s: SeasonNamed | null | undefined): string;
/** "S5", "New Blood", or null. */
export function seasonShort(s: SeasonNamed | null | undefined): string | null;
export const SEASON_TAIL_SQL: string;
export const SEASON_NAME_SQL: string;
