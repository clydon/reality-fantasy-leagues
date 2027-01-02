// What `@/lib/sports` (src/lib/sports/index.ts) is on gameyourshow.com/play: the sports it plays and no others. scripts/play/build.js puts this in the
// index's place in that page's bundle, so the calls' own code (make-game.ts and the rest) runs there as it is, without the other sports'
// readers, defaults and specs (docs/PLAN-guests.md, slice 1). The next sport is a line of `LEAGUES` and one of `HAS`, once it asks at its own breaks (ask-pace.ts).
import { Basketball } from "../lib/sports/basketball";
import { Football } from "../lib/sports/football";
import { Hockey } from "../lib/sports/hockey";

export * from "../lib/sports/window";

/** Football's: the only one there was, so it's what a card, a room or a game that was kept means where it doesn't say. */
export const NFL = "football/nfl";
/** What there is to play, in the order a door has them. */
export const LEAGUES = [NFL, "basketball/nba", "hockey/nhl"];
const HAS = { football: new Football(), basketball: new Basketball(), hockey: new Hockey() };

/** index.ts sportOf, for the ones there are. */
export const sportOf = (league: string) => HAS[league.split("/")[0] as keyof typeof HAS] ?? null;
export const football = HAS.football;
/** A league as it's said beside a game that could be another's: "NBA". */
export const leagueName = (league: string) => (league.split("/")[1] ?? "").toUpperCase();
/** Whether it's one that asks by football's rules: its drives, its snaps, its log. */
export const isFootball = (league: string) => league.startsWith("football/");
