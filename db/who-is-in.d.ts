import type { Pool, PoolClient } from "pg";

/** Who's in a season and who's out, by its results (docs/PLAN-returns.md); asked by name, in any case. */
export interface WhoIsIn {
  /** Everybody with an exit or a return, in lower case. */
  names: string[];
  /** The exit they're out by at episode k's end (k left out: as far as was read), or null while they're in. */
  exit(name: string, k?: number): { episode: number; method: string | null } | null;
  gone(name: string, k?: number): boolean;
  /** Out going into episode n. */
  goneBefore(name: string, n: number): boolean;
  /** Came back in episode n. */
  backIn(name: string, n: number): boolean;
  /** In the game for any of episode n: in going into it, or back in it. */
  playedIn(name: string, n: number): boolean;
  /** Hasn't come in yet by the end of episode n (left out: as far as was read): somebody who only comes in partway through the season (season_cast.shown_from). */
  toCome(name: string, n?: number): boolean;
  /** Whether they left in episode n, whatever came of them since. */
  leftIn(name: string, n: number): boolean;
  /** What can't be right: a second exit with no return between, a return with no exit before it (names in lower case). */
  doubts(): { name: string; episode: number; what: "exit" | "return" }[];
}
export function whoIsInOf(rows: { n: number; name: string; method?: string | null; back?: boolean }[], later?: [string, number][], through?: number): WhoIsIn;
/** `through`: nothing after this episode is read. `staged`: what's reported and not decided counts too. */
export function whoIsIn(db: Pool | PoolClient, seasonId: string, opts?: { through?: number; staged?: boolean }): Promise<WhoIsIn>;
