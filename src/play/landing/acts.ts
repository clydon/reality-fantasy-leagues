// What the door's two phones play. They're the app itself (real.tsx): in the big one a game, the NFL's party first, in the small one a show's watch along. Here is only which
// moment is up for how long. The friends are the front page's, made up, and so is what they say.
import type { Screen } from "./real";

export type Who = "you" | "maya" | "dev" | "sam" | "riley";
/** The front page's own people (src/front2/kit/faces.json); you're whoever's on this phone. */
export const FRIENDS: Record<Exclude<Who, "you">, { name: string; face: string; colour: string }> = {
  maya: { name: "Maya", face: "woman.afro.glasses.smile", colour: "#a76bb0" },
  dev: { name: "Dev", face: "man.cap.shades.smirk", colour: "#f2804b" },
  riley: { name: "Riley", face: "frog.party.open.tongue", colour: "#5089c9" },
  sam: { name: "Sam", face: "toast.egg.happy.grin", colour: "#8db85e" },
};

export type League = "nfl" | "nba" | "mlb" | "nhl";
export type Surface = "football" | "basketball" | "baseball" | "hockey" | "soccer" | "golf" | "racing" | "mma" | "tennis";
/** One moment: which state of its screen, for how long (ms), and whether a finger's on the answer. */
export interface Moment {
  state: number;
  ms: number;
  tap?: true;
}
export interface Scene {
  screen: Screen;
  league: League;
  /** The two teams' colours, away first. */
  colours: [string, string];
  moments: Moment[];
  /** The one that's up for somebody who's asked for less motion. */
  best: number;
}
export const SCENES: Record<League, Scene> = {
  nfl: {
    screen: "nfl", league: "nfl", colours: ["4b92db", "fb4f14"], best: 5,
    moments: [{ state: 0, ms: 1700 }, { state: 0, ms: 420, tap: true }, { state: 1, ms: 1100 }, { state: 2, ms: 1700 }, { state: 3, ms: 900 }, { state: 4, ms: 2300 }, { state: 5, ms: 2200 }],
  },
  nba: { screen: "nba", league: "nba", colours: ["860038", "1d428a"], best: 2, moments: [{ state: 0, ms: 1900 }, { state: 1, ms: 1600 }, { state: 2, ms: 3000 }] },
  mlb: { screen: "mlb", league: "mlb", colours: ["bd3039", "003087"], best: 2, moments: [{ state: 0, ms: 1900 }, { state: 1, ms: 1600 }, { state: 2, ms: 3000 }] },
  nhl: { screen: "nhl", league: "nhl", colours: ["ce1126", "0f6a7a"], best: 2, moments: [{ state: 0, ms: 1900 }, { state: 1, ms: 1600 }, { state: 2, ms: 3000 }] },
};
export const ORDER: League[] = ["nfl", "nba", "mlb", "nhl"];
/** When each is played, by month and day (a season over New Year's ends before it starts). */
const PLAYED: Record<League, [from: number, to: number]> = { nfl: [801, 215], nba: [1015, 620], mlb: [320, 1105], nhl: [1001, 625] };
/** The four of them, those being played first: the NFL whenever it is. */
export function inSeason(day: Date): League[] {
  const at = (day.getMonth() + 1) * 100 + day.getDate();
  const on = (l: League) => (([a, b]) => (a < b ? at >= a && at <= b : at >= a || at <= b))(PLAYED[l]);
  return [...ORDER.filter(on), ...ORDER.filter((l) => !on(l))];
}

export interface ShowAct {
  key: string;
  name: string;
  /** Its watch along. */
  screen: Screen;
  /** How its picture sits on its tile further down: how tall the person is, of the picture's height, and moved over by. */
  tall: number;
  over: number;
}
/** Competition and reality, never a drama (the user, 2026-12-27). */
export const SHOWS: ShowAct[] = [
  { key: "survivor", name: "Survivor", screen: "survivor", tall: 1.5, over: 0 },
  { key: "challenge", name: "The Challenge", screen: "challenge", tall: 0.98, over: 4 },
  { key: "bigbrother", name: "Big Brother", screen: "house", tall: 1.35, over: 0 },
  { key: "traitors", name: "The Traitors", screen: "traitors", tall: 1.02, over: 0 },
];
/** A show's turn: from its way in (which it rests on) to who's still in it, friends and Reddit as it goes, and a friend's own question with your face put down on it. Nothing on it's guessed and
 *  nothing's scored: a show live has no scoring by itself. */
export const SHOW_MOMENTS: Moment[] = [{ state: 0, ms: 900 }, { state: 1, ms: 1600 }, { state: 2, ms: 1200 }, { state: 3, ms: 1500 }, { state: 3, ms: 420, tap: true }, { state: 4, ms: 1500 }, { state: 5, ms: 1200 }, { state: 6, ms: 1500 }];

/** Every sport there is, in the order people here care: what there is to do with it, said plainly, and where. The NFL's is on this page, and so are the NBA's and the NHL's rooms; the rest is the app's, with your couch.
 *  Only what Start a game has for it today (src/lib/game/start-gallery/sports.json, nothing marked coming). */
export const SPORTS: { key: string; surface: Surface; name: string; more?: string; has: string; colour: string; /** Its page in the app. */ to: string | null }[] = [
  { key: "nfl", surface: "football", name: "NFL", has: "Party rooms, live calls, pick’em, fantasy, squares", colour: "#2f7d3a", to: null },
  { key: "nba", surface: "basketball", name: "NBA", has: "Party rooms, live calls, pick’em, fantasy", colour: "#b5611f", to: "basketball/nba" },
  { key: "mlb", surface: "baseball", name: "MLB", has: "Pick’em, fantasy, home run pool", colour: "#2b7a57", to: "baseball/mlb" },
  { key: "nhl", surface: "hockey", name: "NHL", has: "Party rooms, live calls, pick’em, fantasy", colour: "#2f7fb0", to: "hockey/nhl" },
  { key: "cfb", surface: "football", name: "College football", has: "Pick’em, confidence pool", colour: "#7d2f45", to: "football/college-football" },
  { key: "cbb", surface: "basketball", name: "College hoops", has: "Pick’em, squares", colour: "#34519c", to: "basketball/mens-college-basketball" },
  { key: "soccer", surface: "soccer", name: "Soccer", more: "Premier League, MLS", has: "Pick’em, fantasy", colour: "#167a6b", to: "soccer/eng.1" },
  { key: "racing", surface: "racing", name: "Racing", more: "F1, NASCAR, IndyCar", has: "Pick the podium", colour: "#a3222c", to: "racing/f1" },
  { key: "golf", surface: "golf", name: "Golf", more: "PGA, LPGA, LIV", has: "Pick the winner", colour: "#587a24", to: "golf/pga" },
  { key: "mma", surface: "mma", name: "UFC", has: "Main event picks", colour: "#5b566d", to: "mma/ufc" },
  { key: "tennis", surface: "tennis", name: "Tennis", more: "ATP and WTA", has: "Call the whole draw", colour: "#b0462a", to: "tennis/atp" },
  { key: "wnba", surface: "basketball", name: "WNBA", has: "Pick’em, fantasy", colour: "#8a4a1c", to: "basketball/wnba" },
];
