import { defaultsFor, sportOf } from "@/lib/sports";
import { canBid, captainTimes, countsAs, countsBy, countsStats, countsToo, fromTeams, onlyTeam, picksPlayers, withCaptain, withToo, type CountsBy } from "@/lib/sports/game-ways";
import { needPositions, statGames } from "@/lib/sports/your-way";
import { lineOf, type BoardSeason, type Spec } from "./game-board";
import type { SportCounts } from "./game-taps";
import type * as Catalogue from "./start-gallery/index.js";

// What the block and its sheets ask the catalogue with (docs/design-round/game-board-shape.md): the season's page, where it is, what a sport has no screen for yet, so it's never offered, and a
// sport's own two ways that aren't the catalogue's. The same for a game nobody's made and one that's there, on the phone and on the server.

type Game = Catalogue.Spec;

/** Bid for where nobody can bid (soccer, a team with no lineup): one made so already goes on as it is. */
export const bidsAnyway = (s: Spec, sport: string | null): boolean => !!sport && s.get?.order === "auction" && !canBid(s as Game, sport);

/** What it asks with goes by, of the game as it is: the same words while none of it's different (use-facts.ts). */
export const turnsOn = (s: Spec, sport: string | null): string => (sport ? JSON.stringify([bidsAnyway(s, sport), s.score?.points ?? null]) : "");

export interface FactsFor {
  /** A sport's league, or null. */
  sport: string | null;
  /** The game as it is (turnsOn). Bid for already where nobody could, it isn't held to that; and what scores says which positions its draft can ask for. */
  on: string;
  /** How it's run ("own": nobody waits for anybody, so nobody goes first). */
  pace: string | null;
  /** The two teams in it, by id, where it's one game at a time between the same two. */
  teams?: readonly string[] | null;
}
export function factsFor(C: typeof Catalogue, page: Parameters<typeof Catalogue.pageFacts>[0], se: BoardSeason, { sport, on, pace, teams = null }: FactsFor): Catalogue.PageFacts {
  const own = { line: lineOf(se), ...(pace === "own" ? { ownPace: true } : {}) };
  if (!sport) return C.pageFacts(page, own);
  const [anyway, points] = JSON.parse(on) as [boolean, Record<string, number> | null];
  return C.pageFacts(page, {
    ...own,
    league: sport,
    needs: needPositions(sportOf(sport), points),
    sportWay: sportWay(sport, teams),
    ...(!anyway ? { holds: (s: Game) => (bidsAnyway(s as Spec, sport) ? "There’s nowhere to bid in this one yet" : null) } : {}),
  });
}

// ---------- a sport's own two (start/pick-from.tsx, what-counts.tsx) ----------

/** A sport's own fantasy points, for a game that's on one thing alone and has none to go back to. */
export const fantasyOf = (league: string): Record<string, number> => ({ ...defaultsFor(sportOf(league)?.id ?? "", league.split("/").pop())?.scoring.points });
/** Whose players it picks from, as it stands: one team's, or both (null). */
export const fromNow = (s: Spec): string[] | null => ((one) => (one ? [one] : null))(onlyTeam(s as Game));
/** What counts as it stands. */
export const countsNow = (s: Spec, league: string): SportCounts => ({ by: countsBy(s as Game, league), too: countsToo(s as Game, league)?.on ?? false, captain: captainTimes(s as Game) ?? 0 });

/** A tap on one of them, made: nothing where it isn't one of theirs, whoever sent it. */
const sportWay =
  (league: string, teams: readonly string[] | null): NonNullable<Catalogue.PageFacts["sportWay"]> =>
  (s, tap) => {
    if ("from" in tap) return picksPlayers(s) && (tap.from === null || (Array.isArray(tap.from) && tap.from.length > 0 && tap.from.every((id) => teams?.includes(id)))) ? fromTeams(s, tap.from && [...tap.from]) : s;
    const { by, too, captain } = (tap.counts ?? {}) as Partial<SportCounts>;
    let next = s;
    if (countsStats(s, league) && by !== countsBy(s, league) && (by === "fantasy" || statGames(sportOf(league)).some((g) => g.id === by))) next = countsAs(next, league, by as CountsBy, fantasyOf(league));
    const also = countsToo(next, league);
    if (also && typeof too === "boolean" && also.on !== too) next = withToo(next, also.key, too);
    return captainTimes(next) !== null && captainTimes(next) !== captain && [0, 1.5, 2].includes(captain as number) ? withCaptain(next, captain as number) : next;
  };
