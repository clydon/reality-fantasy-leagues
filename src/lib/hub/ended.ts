// How a season's games ended for you, in a title: Home's champion plate (new/hub/champion.tsx) and Channels' finished season
// (lib/hub/channels.ts) say it the same way. Pure (tests/hub-channels.test.js).
import type { PlayingGame } from "@/new/data";

const first = (s: string) => s.split(" ")[0];
/** Won by nobody alone: two or more level at the top, not a win you share as a couch or a team. */
const tiedTop = (g: PlayingGame) => !g.together && (g.winners ?? []).length > 1;

/** Your win first ("You won Lineup League and 2 more", every kind of win of yours counted, a tie never), then your team's, the couch's, a
 *  tie of yours ("You and Riley tied in Pool Party"); null where you won none of them. A game still waiting on someone is won by nobody. */
export function wonWords(games: PlayingGame[], meId: string): { text: string; game: PlayingGame } | null {
  const mine = games.filter((g) => g.won && !g.waiting);
  const wins = mine.filter((g) => !tiedTop(g));
  const game = wins.find((g) => !g.together) ?? wins.find((g) => g.together === "team") ?? wins[0];
  if (game) return { text: `${!game.together ? "You" : game.together === "team" ? "Your team" : "The couch"} won ${game.name}${wins.length > 1 ? ` and ${wins.length - 1} more` : ""}`, game };
  const tied = mine[0];
  if (!tied) return null;
  const others = (tied.winners ?? []).filter((w) => w.userId !== meId).map((w) => first(w.name));
  return { text: `You and ${others.length === 1 ? others[0] : `${others.length} more`} tied in ${tied.name}`, game: tied };
}
