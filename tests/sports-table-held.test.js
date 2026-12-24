// A league's Standings and Playoffs never show a table with a held game counted in it, not even for the moment before the week's games are in and it can say
// which are held (2026-12-24: it was up whole till then). Drawn from the app's own screens (helpers/draw.js), on the NFL's real table of 2026-11-22.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { draw } = require("./helpers/draw.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { readStandings } = jiti("../src/lib/server/sports/espn.ts");

const NFL = "football/nfl";
const now = { league: NFL, leagueName: "NFL", season: "2026", on: true, pre: false, stage: "regular", week: "Week 11", from: "2026-11-18", to: "2026-11-24", back: null, weeks: [{ label: "Week 11", from: "2026-11-18", to: "2026-11-24" }], days: [], regular: null };
const side = (id, short, score, home) => ({ id, short, name: short, abbreviation: short.slice(0, 3).toUpperCase(), color: "123456", home, score, winner: null, record: null });
const thursday = { id: "thu", league: NFL, at: "2026-11-20T01:15:00Z", state: "post", final: true, called: null, note: null, network: null, line: null, clock: null, tbd: false, sides: [side("20", "Jets", 7, false), side("2", "Bills", 31, true)] };
const says = (name, { hides, week = true, recordings = [] }) => {
  const page = draw("src/new/screens/league-standings.tsx", name, { league: NFL, name: "NFL", lnow: now }, {
    at: "2026-11-22T17:00:00Z",
    address: "/league/football/nfl/schedule?view=standings",
    answers: [
      [["profile"], { hideSportsScores: hides, ownScores: { seasons: {}, leagues: {} } }],
      [["home"], { user: { id: "me", name: "Alex", colour: null, picture: null }, couches: [], shows: [], moves: [] }],
      [["your-teams"], { teams: [], leagues: [] }],
      [["sports-held"], { windows: { [NFL]: "2026-11-18T05:00:00.000Z" }, shown: [] }],
      [["sports-recordings"], { recordings }],
      [["league-now", NFL], now],
      [["league-standings", NFL], { standings: readStandings(NFL, require("./fixtures/espn-standings/nfl.json"), "2026-11-22T16:55:00.000Z") }],
      ...(week ? [[["sports-week", "2026-11-18", NFL, true, "2026-11-24"], { days: [{ day: "2026-11-19", games: [thursday] }], down: [] }]] : []),
    ],
  });
  return [page.text, ...page.labels].join(" | ");
};
// (The Chiefs', which is in both: a team that rests has none in the bracket.)
const RECORD = /\b8-2\b/;

for (const name of ["LeagueStandings", "PlayoffPicture"])
  test(`${name}: told to somebody whose scores show, held while a game in it is, and never up before that's known`, () => {
    assert.match(says(name, { hides: false }), RECORD);
    assert.match(says(name, { hides: false, week: false }), RECORD, "nothing could be held from them: they wait for nothing");
    assert.doesNotMatch(says(name, { hides: true }), RECORD);
    assert.doesNotMatch(says(name, { hides: true, week: false }), RECORD, "the week's games aren't in yet");
    assert.doesNotMatch(says(name, { hides: false, recordings: [{ game: "thu", league: NFL, name: "Jets at Bills", startsAt: thursday.at }] }), RECORD, "watching it as if live");
  });
