// The leagues a room can be on: those the app has questions for (src/lib/sports/quick.ts), by ESPN's own name for each, and nothing else that arrives. What a room knows of a sport is what its teams are
// called, and what its quick questions are (night.ts). It never reads a play. Names as ESPN's scoreboard has them, which is how a page says them (src/play/facts.ts `short`).
import made from "./cards.json";
import type { GameOn } from "./protocol";

const LEAGUES: Record<string, readonly string[]> = {
  // (Football's are the ones that are drawn: card.ts.)
  "football/nfl": Object.keys(made.teams),
  "basketball/nba": ["76ers", "Bucks", "Bulls", "Cavaliers", "Celtics", "Clippers", "Grizzlies", "Hawks", "Heat", "Hornets", "Jazz", "Kings", "Knicks", "Lakers", "Magic", "Mavericks", "Nets", "Nuggets", "Pacers", "Pelicans", "Pistons", "Raptors", "Rockets", "Spurs", "Suns", "Thunder", "Timberwolves", "Trail Blazers", "Warriors", "Wizards"],
  "hockey/nhl": ["Avalanche", "Blackhawks", "Blue Jackets", "Blues", "Bruins", "Canadiens", "Canucks", "Capitals", "Devils", "Ducks", "Flames", "Flyers", "Golden Knights", "Hurricanes", "Islanders", "Jets", "Kings", "Kraken", "Lightning", "Mammoth", "Maple Leafs", "Oilers", "Panthers", "Penguins", "Predators", "Rangers", "Red Wings", "Sabres", "Senators", "Sharks", "Stars", "Wild"],
  "baseball/mlb": ["Angels", "Astros", "Athletics", "Blue Jays", "Braves", "Brewers", "Cardinals", "Cubs", "Diamondbacks", "Dodgers", "Giants", "Guardians", "Mariners", "Marlins", "Mets", "Nationals", "Orioles", "Padres", "Phillies", "Pirates", "Rangers", "Rays", "Red Sox", "Reds", "Rockies", "Royals", "Tigers", "Twins", "White Sox", "Yankees"],
};
export const FOOTBALL = "football/nfl";
export const isLeague = (x: unknown): x is string => typeof x === "string" && Object.hasOwn(LEAGUES, x);
/** Whether its two teams are two there are, in its own league: the Giants play in two, the Kings and the Jets and the Rangers too. */
export const realTeams = (g: Pick<GameOn, "league" | "teams">): boolean => isLeague(g.league) && g.teams.length === 2 && g.teams[0][0] !== g.teams[1][0] && g.teams.every(([t]) => LEAGUES[g.league].includes(t));
/** Whose league something's in, where a thing kept since before there was more than one doesn't say. */
export const leagueOf = (x: { league?: string }): string => x.league ?? FOOTBALL;
