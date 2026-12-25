// A team's page never tells a game that's held from you (docs/design-round/look-league-spec.md, "a held game covers itself"): the record, the place in the
// table, the streak, the season's bars and the best players' numbers are as they stood before it, or aren't there. ESPN's own table counts it as soon as it's
// over, so that waits whole. The page itself is drawn (helpers/draw.js), for somebody whose scores wait and somebody whose don't, with a real table (the NFL's
// of 2026-11-22, where the Bills are 8-1). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { draw } = require("./helpers/draw.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { readStandings } = jiti("../src/lib/server/sports/espn.ts");

const [NFL, NHL] = ["football/nfl", "hockey/nhl"];
const AT = "2026-11-22T17:00:00Z";
const table = (file, league) => readStandings(league, require(`./fixtures/espn-standings/${file}.json`), "2026-11-22T16:55:00.000Z");
const jets = { id: "20", name: "New York Jets", short: "Jets", abbreviation: "NYJ", color: "125740" };
const one = (id, at, result, score, opponent = jets) => ({ id, at, state: result ? "post" : "pre", final: !!result, stage: "regular", home: true, opponent, score: score ?? null, result: result ?? null, calledOff: false, tbd: false, network: null, seasonId: null });

// The Bills: seven wins and a loss, then Thursday's, 31 to 7. The table's 8-1, first, five in a row, +88.
const LAST = one("thu", "2026-11-20T01:15:00Z", "W", [31, 7]);
const bills = ["W", "W", "W", "L", "W", "W", "W", "W"].map((r, i) => one(`g${i}`, new Date(Date.parse("2026-09-13T17:00:00Z") + i * 7 * 86_400_000).toISOString(), r, r === "W" ? [24, 17] : [13, 20]));
const season = (league, team, games) => ({ league, leagueName: league.split("/")[1].toUpperCase(), team: { league, ...team }, against: null, season: 2026, games: [...games, one("next", "2026-11-29T18:00:00Z")], series: [], next: "next", whole: null });
/** The week's games as the league lists them: Thursday's over, unless it's somebody else's. */
const week = (sides) => ({ days: [{ day: "2026-11-19", games: [{ id: LAST.id, league: NFL, at: LAST.at, state: "post", final: true, called: null, note: null, network: null, line: null, clock: null, tbd: false, sides: sides.map((s, i) => ({ ...s, name: s.short, home: !!i, winner: null, record: null, score: i ? 31 : 7 })) }] }], down: [] });
const THURSDAY = week([jets, { id: "2", short: "Bills", abbreviation: "BUF", color: "00338d" }]);
const now = (league) => ({ league, leagueName: league.split("/")[1].toUpperCase(), season: "2026", on: true, pre: false, stage: "regular", week: "Week 11", from: "2026-11-18", to: "2026-11-24", back: null, weeks: [{ label: "Week 11", from: "2026-11-18", to: "2026-11-24" }], days: [], regular: null });
/** The Bills' best by the numbers up to a game: Allen's yards a game with Thursday's in them, and without. */
const best = (yards, games) => ({ chips: [{ key: "passing", label: "Passing", cols: [{ id: "PYDS/G", short: "YDS/G", label: "Passing yards a game", of: { PYDS: 1 }, per: "game", better: "higher", digits: 1 }] }], names: {}, rows: [{ id: "77", name: "Josh Allen", short: "Allen", number: "17", photo: null, team: "2", tag: { label: "BUF", colour: "#00338d", name: "Bills" }, sub: "QB", games, stats: { GP: games, PYDS: yards * games, PA: 40 * games } }], through: null, source: "ESPN" });

function bearing({ league = NFL, team = { id: "2", name: "Buffalo Bills", short: "Bills", abbreviation: "BUF", color: "00338d" }, games = [...bills, LAST], hides = true, listed = THURSDAY, recordings = [], windowFrom = "2026-11-18T05:00:00.000Z", standings = table("nfl", NFL) } = {}) {
  const page = draw("src/new/screens/team-page.tsx", "TeamSchedulePane", { league, team: team.id, against: null, onAll() {} }, {
    at: AT,
    address: `/league/${league}/schedule?team=${team.id}`,
    answers: [
      ...(hides === null ? [] : [[["profile"], { hideSportsScores: hides, ownScores: { seasons: {}, leagues: {} } }]]),
      [["home"], { user: { id: "me", name: "Alex", colour: null, picture: null }, couches: [], shows: [], moves: [] }],
      [["your-teams"], { teams: [], leagues: [] }],
      [["my-sports-games"], { games: [], seasons: [], times: [] }],
      ...(windowFrom ? [[["sports-held"], { windows: { [league]: windowFrom }, shown: [] }]] : []),
      [["sports-recordings"], { recordings }],
      [["league-now", league], now(league)],
      [["league-standings", league], { standings }],
      ...(listed ? [[["sports-week", "2026-11-18", league, true, "2026-11-24"], listed]] : []),
      [["team-schedule", league, team.id, null], season(league, team, games)],
      [["league-rosters", league, null], { have: {}, hurt: {} }],
      [["team-players", league, team.id, null], best(301.5, 9)],
      [["team-players", league, team.id, LAST.at], best(288.4, 8)],
    ],
  });
  // (The line under the name on its plate, up to its Follow.)
  const plate = /data-team-plate[\s\S]*?<\/h2>([\s\S]*?)<\/div>/.exec(page.html)?.[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/ ?Follow(ing)?\b.*$/, "").trim() ?? "";
  return { ...page, plate, said: [page.text, ...page.labels].join(" | "), covered: (page.html.match(/data-strip-held/g) ?? []).length };
}
/** What only somebody told Thursday's game could know. */
const NEW = [/8W 1L/, /\b8-1\b/, /\b1st\b/, /\+88\b/, /\bW5\b/, /Won 5/, /31\s*-\s*7/, /8 won/, /301\.5/];
const tellsNothing = (p, when) => NEW.forEach((x) => assert.doesNotMatch(p.said, x, when));

test("last night's game held: the record as it was before it, no place, no streak, its bar covered, the best's numbers without it", () => {
  const p = bearing();
  tellsNothing(p, "held");
  assert.equal(p.plate, "7W 1L");
  assert.equal(p.covered, 1);
  assert.doesNotMatch(p.html, /data-team-standing=/, "the table counts it, so there's none");
  assert.match(p.text, /288\.4/, "Allen's, up to that game");
  assert.match(p.text, /Started/, "and that it's been on is said");
});

test("while the page is still finding out what's held, it tells nothing either", () => {
  tellsNothing(bearing({ listed: null }), "the week's games aren't in yet");
  tellsNothing(bearing({ windowFrom: null }), "nor how far back the hold goes");
  tellsNothing(bearing({ hides: null }), "nor whether their scores wait");
});

test("watching it as if live holds it too, for somebody whose scores show", () => {
  const p = bearing({ hides: false, recordings: [{ game: LAST.id, league: NFL, name: "Jets at Bills", startsAt: LAST.at }] });
  tellsNothing(p, "as if live");
  assert.equal(p.plate, "7W 1L");
});

test("somebody whose scores show, and anybody once it's been seen by its age, is told it all", () => {
  for (const p of [bearing({ hides: false }), bearing({ hides: false, listed: null }), bearing({ windowFrom: "2026-11-21T05:00:00.000Z" })]) {
    assert.equal(p.plate, "8W 1L · 1st in AFC East");
    assert.equal(p.covered, 0);
    assert.match(p.html, /data-team-standing=/);
    assert.match(p.text, /301\.5/);
  }
});

test("a game that isn't theirs: the table waits for it, and their own record is whole", () => {
  const p = bearing({ listed: week([{ id: "15", short: "Dolphins", abbreviation: "MIA", color: "008e97" }, { id: "17", short: "Patriots", abbreviation: "NE", color: "002244" }]), games: [...bills, { ...LAST, id: "older", at: "2026-11-16T18:00:00Z" }] });
  assert.equal(p.plate, "8W 1L", "every game of theirs may be told, the place may not");
  assert.doesNotMatch(p.html, /data-team-standing=/);
});

test("hockey's record has a number only its table knows, so while that waits there's none", () => {
  const p = bearing({ league: NHL, team: { id: "1", name: "Boston Bruins", short: "Bruins", abbreviation: "BOS", color: "fdb71a" }, listed: { ...THURSDAY, days: THURSDAY.days.map((d) => ({ ...d, games: d.games.map((g) => ({ ...g, league: NHL })) })) }, standings: table("nhl", NHL) });
  assert.equal(p.plate, "");
  tellsNothing(p, "hockey");
});
