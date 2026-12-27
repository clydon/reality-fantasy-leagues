// What the two phones on the door play: in the big one a question on a game, a sport at a time and the NFL first; in the small one a call on a show. The friends are the front
// page's, made up, and so is everything that happens: city letters for the sides (never a team's name or logo), no score, nobody named off a team or a cast, and nothing about
// how any season went.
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
export interface Act {
  league: League;
  /** Two cities' letters, by the front page's marks. */
  pair: [string, string];
  when: string;
  ask: string;
  answers: [string, string];
  /** What came of it, and which answer that made right. */
  came: string;
  right: 0 | 1;
  /** Who said which. */
  says: Record<Who, 0 | 1>;
  /** What's said of it, in turn; "r" is Reddit. */
  talk: [Who | "r", string][];
}
const NFL: Act[] = [
  { league: "nfl", pair: ["BUF", "DEN"], when: "2 minutes to halftime", ask: "A touchdown before halftime?", answers: ["Yes", "No"], came: "Touchdown!", right: 0, says: { dev: 0, maya: 1, you: 0, sam: 0, riley: 1 }, talk: [["dev", "CALLED IT"], ["maya", "nooooo"], ["r", "that was a catch in every other century"]] },
  { league: "nfl", pair: ["KC", "SF"], when: "3rd quarter", ask: "Points on this drive?", answers: ["Yes", "No"], came: "Intercepted!", right: 1, says: { maya: 1, dev: 0, riley: 1, you: 1, sam: 0 }, talk: [["maya", "thank you for throwing"], ["sam", "I had pizza riding on that"], ["r", "why is he throwing"]] },
];
const OTHERS: Act[] = [
  { league: "nba", pair: ["BOS", "PHX"], when: "Tips off in 5", ask: "Who wins tonight?", answers: ["Boston", "Phoenix"], came: "At the buzzer!", right: 1, says: { riley: 1, you: 1, dev: 0, sam: 1, maya: 0 }, talk: [["sam", "from THERE?"], ["dev", "foul. foul! FOUL"], ["r", "off the glass. off the GLASS"]] },
  { league: "mlb", pair: ["SEA", "ATL"], when: "Top of the 1st", ask: "More than 8 runs?", answers: ["Yes", "No"], came: "Gone!", right: 0, says: { dev: 0, you: 0, maya: 1, riley: 0, sam: 1 }, talk: [["dev", "BACK. BACK. GONE"], ["maya", "I feel sick"], ["r", "that ball has left the state"]] },
  { league: "nhl", pair: ["MTL", "BOS"], when: "Puck drops in 10", ask: "Who wins the 1st period?", answers: ["Montreal", "Boston"], came: "Off the post, in!", right: 0, says: { maya: 0, sam: 1, you: 0, riley: 1, dev: 0 }, talk: [["maya", "SHOOT IT"], ["sam", "HOW did that go in"], ["r", "the goalie is still looking for it"]] },
];
/** The NFL, then the rest; or one league's alone. */
export const ACTS: Act[] = [NFL[0], ...OTHERS];
export const actsOf = (l: League): Act[] => (l === "nfl" ? NFL : OTHERS.filter((a) => a.league === l));

export interface ShowAct {
  key: string;
  name: string;
  /** How its picture sits in the phone: how tall the person is, of the picture's height, and moved over by. */
  tall: number;
  over: number;
  ask: string;
  answers: [string, string];
  came: string;
  right: 0 | 1;
  says: Partial<Record<Who, 0 | 1>>;
  talk: [Who, string];
}
/** Competition and reality, never a drama (the user, 2026-12-27). What's asked is what always happens on it, so it tells nobody anything. */
export const SHOWS: ShowAct[] = [
  { key: "survivor", name: "Survivor", tall: 1.5, over: 0, ask: "An idol tonight?", answers: ["Yes", "No"], came: "Found one!", right: 0, says: { sam: 0, maya: 0, dev: 1 }, talk: ["maya", "DIG DEEP. drink"] },
  { key: "challenge", name: "The Challenge", tall: 0.98, over: 4, ask: "Is it trucks again?", answers: ["Yes", "No"], came: "It’s trucks", right: 0, says: { dev: 0, riley: 0, sam: 1 }, talk: ["dev", "always trucks"] },
  { key: "bigbrother", name: "Big Brother", tall: 1.35, over: 0, ask: "Is the veto used?", answers: ["Yes", "No"], came: "Not used!", right: 1, says: { maya: 0, riley: 1, dev: 1 }, talk: ["maya", "USE THE VETO"] },
  { key: "traitors", name: "The Traitors", tall: 1.02, over: 0, ask: "“I’m a Faithful” by breakfast?", answers: ["Yes", "No"], came: "In 40 seconds", right: 0, says: { riley: 0, maya: 0, sam: 1 }, talk: ["riley", "he’s SO lying"] },
];

/** Every sport there is, in the order people here care: what there is to do with it, said plainly, and where. The NFL's is on this page; the rest is the app's, with your couch.
 *  Only what Start a game has for it today (src/lib/game/start-gallery/sports.json, nothing marked coming). */
export const SPORTS: { key: string; surface: Surface; name: string; more?: string; has: string; colour: string; /** Its page in the app. */ to: string | null }[] = [
  { key: "nfl", surface: "football", name: "NFL", has: "Party rooms, live calls, pick’em, fantasy, squares", colour: "#2f7d3a", to: null },
  { key: "nba", surface: "basketball", name: "NBA", has: "Pick’em, fantasy, watch along", colour: "#b5611f", to: "basketball/nba" },
  { key: "mlb", surface: "baseball", name: "MLB", has: "Pick’em, fantasy, home run pool", colour: "#2b7a57", to: "baseball/mlb" },
  { key: "nhl", surface: "hockey", name: "NHL", has: "Pick’em, fantasy, watch along", colour: "#2f7fb0", to: "hockey/nhl" },
  { key: "cfb", surface: "football", name: "College football", has: "Pick’em, confidence pool", colour: "#7d2f45", to: "football/college-football" },
  { key: "cbb", surface: "basketball", name: "College hoops", has: "Pick’em, squares", colour: "#34519c", to: "basketball/mens-college-basketball" },
  { key: "soccer", surface: "soccer", name: "Soccer", more: "Premier League, MLS", has: "Pick’em, fantasy", colour: "#167a6b", to: "soccer/eng.1" },
  { key: "racing", surface: "racing", name: "Racing", more: "F1, NASCAR, IndyCar", has: "Pick the podium", colour: "#a3222c", to: "racing/f1" },
  { key: "golf", surface: "golf", name: "Golf", more: "PGA, LPGA, LIV", has: "Pick the winner", colour: "#587a24", to: "golf/pga" },
  { key: "mma", surface: "mma", name: "UFC", has: "Main event picks", colour: "#5b566d", to: "mma/ufc" },
  { key: "tennis", surface: "tennis", name: "Tennis", more: "ATP and WTA", has: "Call the whole draw", colour: "#b0462a", to: "tennis/atp" },
  { key: "wnba", surface: "basketball", name: "WNBA", has: "Pick’em, fantasy", colour: "#8a4a1c", to: "basketball/wnba" },
];
/** Somebody watching each of them, and what they say, for the page where people lead. */
export const FANS: Record<string, [Who, string]> = {
  nfl: ["dev", "go for it. GO FOR IT"],
  nba: ["sam", "from THERE?"],
  mlb: ["maya", "he’s STEALING"],
  nhl: ["riley", "SHOOT IT"],
  cfb: ["dev", "the BAND"],
  cbb: ["maya", "one more shot"],
  soccer: ["sam", "GOOOOAL"],
  racing: ["riley", "box box box"],
  golf: ["dev", "shhh"],
  mma: ["maya", "I can’t look"],
  tennis: ["sam", "that was OUT"],
  wnba: ["riley", "AND one"],
};
