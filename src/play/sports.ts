// What `@/lib/sports` (src/lib/sports/index.ts) is on gameyourshow.com/play: football alone. scripts/play/build.js puts this in the
// index's place in that page's bundle, so the calls' own code (make-game.ts and the rest) runs there as it is, without the other sports'
// readers, defaults and specs (docs/PLAN-guests.md, slice 1). The page asks football's questions only; the next sport is one more line.
import { Football } from "../lib/sports/football";

export * from "../lib/sports/window";

/** The one league the page plays: the odds are its own (call-prompt.ts saysOdds). */
export const LEAGUE = "football/nfl";
const FOOTBALL = new Football();

/** index.ts sportOf, for the one there is. */
export const sportOf = (league: string) => (league.startsWith("football/") ? FOOTBALL : null);
export const football = FOOTBALL;
