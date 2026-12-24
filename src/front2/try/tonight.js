// The football game that's on, or the next one there is, as somebody would say it: from the list the page came with (scripts/front/games-on.js), nobody asked.
import GAMES from "../football.json";

/** How long a game goes on, in minutes. */
const LASTS = 195;
const SHORT = { Arizona: "ARI", Atlanta: "ATL", Baltimore: "BAL", Buffalo: "BUF", Carolina: "CAR", Chicago: "CHI", Cincinnati: "CIN", Cleveland: "CLE", Dallas: "DAL", Denver: "DEN", Detroit: "DET", "Green Bay": "GB", Houston: "HOU", Indianapolis: "IND", Jacksonville: "JAX", "Kansas City": "KC", "Las Vegas": "LV", Miami: "MIA", Minnesota: "MIN", "New England": "NE", "New Orleans": "NO", Philadelphia: "PHI", Pittsburgh: "PIT", "San Francisco": "SF", Seattle: "SEA", "Tampa Bay": "TB", Tennessee: "TEN", Washington: "WAS" };
/** Two in one city are told apart by their letters in the list; a sentence says the city. */
const CITY = { LAR: "Los Angeles", LAC: "Los Angeles", NYG: "New York", NYJ: "New York" };
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** { when, away, home, awayShort, homeShort }, or null when there's none this season with both sides known. `now`: ms. */
export function nextGame(now, games = GAMES) {
  const g = games.find(([at, away]) => away && at * 6e4 + LASTS * 6e4 > now);
  if (!g) return null;
  const [start, today] = [new Date(g[0] * 6e4), new Date(now)];
  const days = Math.round((midnight(start) - midnight(today)) / 864e5);
  const time = start.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/i, "");
  const day = days === 0 ? (start.getHours() >= 17 ? "Tonight" : "Today") : days === 1 ? "Tomorrow" : start.toLocaleDateString("en-US", { weekday: "long" });
  return { when: start.getTime() <= now ? "On right now" : `${day}, ${time}`, away: CITY[g[1]] ?? g[1], home: CITY[g[2]] ?? g[2], awayShort: SHORT[g[1]] ?? g[1], homeShort: SHORT[g[2]] ?? g[2] };
}
