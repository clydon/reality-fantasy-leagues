// A sport's players' numbers stop at the first game that's held from you, wherever they're listed (docs/PLAN-player-stats.md 1.5; docs/SPORTS-NOTES.md). Each list
// read the league's games from today on, so on a Sunday Thursday's game, still held, was in everybody's season, and past midnight so was last night's
// (2026-12-24). Drawn from the app's own screens (helpers/draw.js): what they ask the server for is what they'd show. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const { draw } = require("./helpers/draw.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") } });
const { windowDays, holdFrom, eastMidnight } = jiti("../src/lib/sports/hold.ts");

const [NFL, NBA] = ["football/nfl", "basketball/nba"];
const side = (id, short, score, home = false) => ({ id, short, name: short, abbreviation: short.slice(0, 3).toUpperCase(), color: "123456", home, score, winner: null, record: null });
const game = (league, id, at, over = false) => ({ id, league, at, state: over ? "post" : "pre", final: over, called: null, note: null, sides: [side("1", "Bills", over ? 20 : null), side("2", "Jets", over ? 10 : null, true)], network: null, line: null, clock: null, tbd: false });
const week = (...days) => ({ days: days.map(([day, ...games]) => ({ day, games })), down: [] });
const nfl = { league: NFL, leagueName: "NFL", season: "2026", on: true, pre: false, stage: "regular", week: "Week 15", from: "2026-12-16", to: "2026-12-22", back: null, weeks: [{ label: "Week 15", from: "2026-12-16", to: "2026-12-22" }], days: [], regular: null };
const nba = { ...nfl, league: NBA, leagueName: "NBA", season: "2026-27", week: "Week 10", from: "2026-12-21", to: "2026-12-27", weeks: [], days: ["2026-12-22", "2026-12-23", "2026-12-25"] };

// Sunday noon in the East; Thursday's game is over and hasn't been seen.
const thursday = game(NFL, "thu", "2026-12-18T01:15:00Z", true);
const sunday = game(NFL, "sun", "2026-12-20T21:25:00Z");
const SUNDAY = {
  at: "2026-12-20T17:00:00Z",
  address: "/league/football/nfl/players",
  answers: [
    [["league-now", NFL], nfl],
    [["sports-week", "2026-12-16", NFL, true, "2026-12-22"], week(["2026-12-17", thursday], ["2026-12-20", sunday])],
    [["sports-week", null, NFL, true, null], week(["2026-12-20", sunday])],
  ],
};
// Half past midnight; last night's game went to overtime and ended at one minute to.
const night = game(NBA, "wed", "2026-12-24T00:00:00Z", true);
const MIDNIGHT = {
  at: "2026-12-24T05:30:00Z",
  address: "/league/basketball/nba/players",
  answers: [
    [["league-now", NBA], nba],
    [["sports-week", "2026-12-22", NBA, true, "2026-12-24"], week(["2026-12-23", night])],
    [["sports-week", null, NBA, true, null], week(["2026-12-25", game(NBA, "fri", "2026-12-25T17:00:00Z")])],
  ],
};
/** Somebody's switches: scores after they've watched, or straight away. */
const who = (hides, o = {}) => [
  [["profile"], { hideSportsScores: hides, ownScores: { seasons: {}, leagues: {} } }],
  [["sports-held"], { windows: o.windows ?? { [NFL]: "2026-12-16T05:00:00.000Z", [NBA]: "2026-12-24T00:00:00.000Z" }, shown: [] }],
  [["sports-recordings"], { recordings: o.recordings ?? [] }],
];
/** What a screen asks a league's players' numbers up to: [null] is all of them. */
const upTo = (page) => page.asked.filter((k) => k[0] === "league-players").map((k) => k[2]);
const screens = [
  ["the league's Players", "src/new/stats/league-players.tsx", "LeaguePlayers", (league) => ({ league })],
  ["a player's card", "src/new/face/face.tsx", "AthleteFace", (league) => ({ league, who: { id: "9", name: "Jo Back" }, open: true, onOpenChange() {} })],
];

for (const [what, file, name, props] of screens) {
  test(`${what}: up to the first game held, Thursday's on a Sunday and last night's past midnight`, () => {
    for (const [when, league, held] of [[SUNDAY, NFL, thursday.at], [MIDNIGHT, NBA, night.at]]) {
      const see = (answers) => upTo(draw(file, name, props(league), { ...when, answers: [...when.answers, ...answers] }));
      assert.deepEqual(see(who(true)), [held], `${league}: held`);
      assert.deepEqual(see(who(true, { windows: { [league]: when.at } })), [null], `${league}: seen by its age, so it counts`);
      assert.deepEqual(see(who(false)), [null], `${league}: somebody whose scores show`);
      assert.deepEqual(see(who(false, { recordings: [{ game: league === NFL ? "thu" : "wed", league }] })), [held], `${league}: watching it as if live, whatever the switch says`);
    }
  });
}

test("nothing's asked for before it's known which games are held; somebody whose scores show waits for nothing", () => {
  const without = (key, x) => x.filter(([k]) => k[0] !== key);
  const see = (answers) => draw(screens[0][1], screens[0][2], { league: NFL }, { ...SUNDAY, answers }).fetching.filter((k) => k[0] === "league-players").map((k) => k[2]);
  assert.deepEqual(see([...without("sports-week", SUNDAY.answers), ...who(true)]), [], "its week isn't in yet");
  assert.deepEqual(see(SUNDAY.answers), [], "nor whether their scores wait");
  assert.deepEqual(see([...without("sports-week", SUNDAY.answers), ...who(false)]), [null]);
});

test("the days read always reach back to where the hold begins", () => {
  const starts = { "2026-12-23": "2026-12-24T00:00:00Z", "2026-12-25": "2026-12-25T17:00:00Z" };
  for (const [say, lnow, now] of [
    ["a Sunday in the NFL", nfl, "2026-12-20T17:00:00Z"],
    ["the NFL's week's first day", nfl, "2026-12-16T06:00:00Z"],
    ["between a college season's weeks", { ...nfl, from: null, to: null }, "2026-12-15T17:00:00Z"],
    ["past midnight in the NBA", nba, "2026-12-24T05:30:00Z"],
    ["the NBA with a night off", nba, "2026-12-25T06:00:00Z"],
    ["a tour's week", { ...nfl, weeks: [], days: [] }, "2026-12-20T17:00:00Z"],
  ]) {
    const t = Date.parse(now);
    assert.ok(eastMidnight(windowDays(lnow, t).from) <= holdFrom(lnow, starts, t), say);
  }
});

test("every list of a league's players' numbers asks the one that reads the whole window", () => {
  const bare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(path.join(dir, f.name)) : /\.tsx?$/.test(f.name) ? [path.join(dir, f.name)] : []));
  const asks = (re) => files(path.join(root, "src/new")).filter((f) => re.test(bare(fs.readFileSync(f, "utf8")))).map((f) => path.relative(root, f).split(path.sep).join("/")).sort();
  assert.deepEqual(asks(/\buseFirstHeld\(/), ["src/new/sports/held.tsx", "src/new/sports/scores.tsx"], "a list of games of your own choosing leaves some out: held.tsx useHeldFrom(league)");
  const lists = asks(/\buseLeaguePlayers\(/).filter((f) => f !== "src/new/data.ts");
  assert.ok(lists.length > 3);
  assert.deepEqual(lists.filter((f) => !asks(/\buseHeldFrom\(/).includes(f)), []);
});
