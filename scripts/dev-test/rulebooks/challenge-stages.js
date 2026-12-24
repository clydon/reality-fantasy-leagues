/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a made-up season of The Challenge whose shape changes three times, as a rulebook: teams, then pairs, then everyone on their own, then a final of
// two days with people cut on the way. No season's own format: which episode each starts in, who's on which team and who's paired with whom are all made up
// (every-show-world.js draws the rest of it). `plan`: what a season on it does, for made-up-season.js.
const { chance } = require("../made-up-season");

const blocks = {
  schema: 1,
  kind: "competition",
  show: "The Challenge",
  tagline: "Teams, then pairs, then everyone for themselves",
  premise: "Challengers start in three teams. Win the daily challenge and you can't be sent to the elimination; lose an elimination and you go home. Partway through the teams end and everybody still in plays in a pair, then on their own, and whoever is left runs a two-day final.",
  cast: {
    unit: "people", singular: "challenger", plural: "challengers", usualSize: 24, groups: { type: "sides", singular: "team", change: "atPhases" },
    properties: [{ key: "status", name: "Status", plural: "Statuses", values: ["Veteran", "Rookie"], changes: "never", main: true }],
  },
  season: {
    phases: [
      { id: "teams", name: "Teams", starts: { type: "episode", n: 1 }, changes: [], summary: "Three teams of eight. The team that wins the daily challenge is safe." },
      { id: "pairs", name: "Pairs", starts: { type: "announced" }, changes: [], groups: { type: "couples", singular: "pair", change: "never" }, summary: "The teams are over. Everybody still in is in a pair, and a pair wins together and goes home together." },
      { id: "onTheirOwn", name: "On their own", starts: { type: "announced" }, changes: [], groups: null, summary: "The pairs are over. Everybody plays for themselves." },
      { id: "theFinal", name: "The Final", starts: { type: "announced" }, changes: ["segmentsChange"], summary: "Whoever's left races for two days, and the slowest are cut after each." },
    ],
    finale: { decidedBy: "firstToFinish", finalists: 8, summary: "Whoever is still in after two days runs the last leg, and the first across the line wins." },
  },
  segments: [
    { id: "dailyChallenge", name: "Daily Challenge", summary: "Win it and you can't be sent to the elimination.", decidedBy: "result", takesPart: "groupsThenEach", decides: "winner", onTheLine: "safety", often: "everyEpisode", until: "theFinal", groupWin: "won" },
    { id: "houseVote", name: "House Vote", summary: "Everybody who didn't win the daily votes somebody into the elimination.", decidedBy: "vote", voters: "cast", takesPart: "everyone", onTheLine: "atRisk", often: "everyEpisode", until: "theFinal", skippedBy: "dailyChallenge" },
    { id: "elimination", name: "Elimination", summary: "Two face off, or two pairs. The loser goes home.", decidedBy: "headToHead", takesPart: "atRisk", decides: "winner", onTheLine: "goingHome", often: "everyEpisode", until: "theFinal" },
    { id: "dayOne", name: "Day One", summary: "The first day of the final. The last to finish are cut.", decidedBy: "result", takesPart: "everyone", decides: "fullOrder", onTheLine: "goingHome", often: "onePhase", phase: "theFinal", cuts: 2, places: "place" },
    { id: "dayTwo", name: "Day Two", summary: "The second day. The last to finish are cut again.", decidedBy: "result", takesPart: "everyone", decides: "fullOrder", onTheLine: "goingHome", often: "onePhase", phase: "finale", cuts: 3, places: "place" },
    { id: "lastLeg", name: "The Last Leg", summary: "The run to the finish line.", decidedBy: "result", takesPart: "everyone", decides: "fullOrder", onTheLine: "nothing", often: "onePhase", phase: "finale", places: "place" },
  ],
  waysOut: [
    { id: "eliminated", name: "Lost the elimination", means: "out", cause: { segment: "elimination" } },
    { id: "disqualified", name: "Disqualified", means: "out", cause: "removed" },
    { id: "quit", name: "Quit", means: "out", cause: "ownChoice" },
    { id: "medicallyRemoved", name: "Medically removed", means: "out", cause: "medical" },
    { id: "cutDayOne", name: "Cut on day one of the final", means: "finalist", cause: { segment: "dayOne" } },
    { id: "cutDayTwo", name: "Cut on day two of the final", means: "finalist", cause: { segment: "dayTwo" } },
    { id: "finalist", name: "Finished the final", means: "finalist" },
    { id: "winner", name: "Winner", means: "winner" },
  ],
  twists: [],
  customMoments: [
    { id: "captain", label: "Served as team captain", during: { segment: "dailyChallenge" }, counted: "yesNo", answeredBy: "research", reliability: "usually" },
    { id: "volunteered", label: "Volunteered for the elimination", during: { segment: "elimination" }, counted: "yesNo", answeredBy: "research", reliability: "usually" },
    { id: "gotInAFight", label: "Got in a fight", counted: "yesNo", answeredBy: "research", reliability: "usually" },
  ],
  points: { dailyChallengeWon: 2, eliminationWon: 4, houseVoteAtRisk: -0.5, houseVoteZeroVotes: 0.5, houseVoteSurvivedVotes: 1, houseVoteVotedWithMajority: 0, houseVoteVotedAgainstMajority: 0, captain: 1, gotInAFight: 0, eliminated: -2, disqualified: -5, quit: -5, medicallyRemoved: 0, dayOneFirst: 3, dayOneLast: 0, dayTwoFirst: 3, dayTwoLast: 0, lastLegFirst: 0, lastLegLast: 0, cutDayOne: 2, cutDayTwo: 3, finalist: 4, winner: 8 },
  leftOut: [],
};

const PAIRS_FROM = 6;
const OWN_FROM = 9;
const FINAL_FROM = 13;
const TEAMS = ["Red Team", "Gold Team", "Green Team"];

/** Its season: three teams dealt at random, whoever's left paired up from Episode 6, on their own from 9, the final over the last two. */
function plan(cast) {
  const R = chance(41);
  const men = R.some(cast.filter((c) => c.props?.gender === "Man"), 99);
  const women = R.some(cast.filter((c) => c.props?.gender === "Woman"), 99);
  const team = new Map([...men, ...women].map((c, i) => [c.name, TEAMS[i % 3]]));
  return {
    groups: team,
    phaseStarts: { teams: 1, pairs: PAIRS_FROM, onTheirOwn: OWN_FROM, theFinal: FINAL_FROM },
    going: { 1: 1, 2: 1, 3: 2, 4: 1, 5: 1, 6: 2, 7: 2, 8: 2, 9: 1, 10: 1, 11: 1, 12: 1, 13: 2 },
    // A man and a woman of those left, by first name; then nobody's with anybody.
    movesAt: {
      [PAIRS_FROM]: (alive, call) => {
        const [m, w] = [alive.filter((x) => men.some((c) => c.name === x)), alive.filter((x) => women.some((c) => c.name === x))];
        const rest = [...m.slice(w.length), ...w.slice(m.length)];
        const two = [...Array.from({ length: Math.min(m.length, w.length) }, (_, i) => [m[i], w[i]]), ...Array.from({ length: Math.floor(rest.length / 2) }, (_, i) => [rest[2 * i], rest[2 * i + 1]])];
        return two.flatMap(([a, b]) => [[a, `${call(a)} & ${call(b)}`], [b, `${call(a)} & ${call(b)}`]]);
      },
    },
  };
}

module.exports = { ...blocks, plan };
Object.defineProperty(module.exports, "plan", { enumerable: false, value: plan });
