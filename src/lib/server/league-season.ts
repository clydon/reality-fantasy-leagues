import { CALLED } from "@/lib/game/awards/ballot.js";
import { SEASON_NAME_SQL } from "@/lib/game/season-name.js";

// A league names its season by show slug and season number in its state (settings.showId, settings.wikiSeason),
// not by a column. This joins a league row aliased `l` to its show `s` and season `ss`, the way
// season-decisions.ts and the others do, for the new design's queries (couches, follows, the guard, the show
// space). A league whose season isn't in the catalog drops out of an inner join.
export const LEAGUE_SEASON_JOIN = `JOIN shows s ON s.slug = l.settings->>'showId'
  JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'`;

// The new design's names for the three season games (memory: site-mock-decisions); leagueTypeId is unchanged.
export const GAME_NAMES: Record<string, string> = {
  "classic-draft": "Outlast",
  "active-roster": "Weekly Lineup",
  pickem: "Survival Pool",
  "weekly-calls": "Weekly Calls",
  "weekly-bingo": "Weekly Bingo",
  // A game of questions (step A4 of docs/PLAN-start-a-game-gpt.md): a sheet of them each episode, and a few for the season.
  questions: "Prediction Sheet",
  // A game in stages (step A12 part 1): each stage a game of its own, the overall its table. A working name: U0's to settle.
  stages: "Stages",
};

/** Which of an award show's games a league aliased `l` is, as SQL: 'picks', or how its films are come by ('hat'); null for any other. */
export const BALLOT_SQL = "(SELECT CASE WHEN q->>'awards' = 'true' THEN COALESCE(q->>'films', 'picks') END FROM (SELECT COALESCE(l.settings->'game'->'ask', l.settings->'questions')->0 AS q) one)";

/** A league type's name in the new design ("Weekly Lineup"), from settings.leagueTypeId. An award show is on once: "Bingo", never "Weekly Bingo"; and its game of questions is its ballot. */
export function gameName(leagueTypeId: string | null | undefined, oneNight = false, ballot: string | null = null): string {
  if (ballot) return CALLED[ballot as keyof typeof CALLED] ?? CALLED.picks;
  const name = GAME_NAMES[leagueTypeId || "classic-draft"] ?? "Outlast";
  return oneNight ? name.replace(/^Weekly /, "") : name;
}

/** A league's season by name ("Survivor 51"), as SQL over `leagues l` (null for a league not in the catalog). */
export const LEAGUE_SEASON_NAME = `(SELECT ${SEASON_NAME_SQL} FROM shows s JOIN show_seasons ss ON ss.show_id = s.id
  WHERE s.slug = l.settings->>'showId' AND ss.season_number::text = l.settings->>'wikiSeason')`;
