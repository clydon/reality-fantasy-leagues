// A league's art (src/lib/sports/league-art.ts; docs/design-round/league-art-spec.md): the art a league can wear (its sport's own photo
// first, then Arena) and the one it wears for you; the window of a shared art each league shows; and whose art it wears (yours, else the
// couch's, else the league's own), pictures included.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { artFor, artOf, artInUse, isArtChoice, pictureArt, sportWords, isLeagueKey, LEAGUE_ART, UPLOAD } = jiti("../src/lib/sports/league-art.ts");

const ME = { id: "u-me", name: "alex" };
const NFL = "football/nfl";
const state = (o = {}) => ({ mine: {}, pictures: {}, couch: {}, ...o });

test("no one has chosen: the league's own first, nobody's pick", () => {
  assert.deepEqual(artInUse(NFL, state(), ME), { art: artFor(NFL)[0], from: "default", by: null });
  assert.equal(artInUse(NFL, undefined, ME).art.id, "football-night-v1");
});

test("the couch's pick when you haven't chosen (the owner's, worked out by the server), with whose it is", () => {
  const s = state({ couch: { [NFL]: { art: "event-night-v1", by: "u-owner", name: "conor", picture: null } } });
  const r = artInUse(NFL, s, ME);
  assert.deepEqual([r.art.id, r.from, r.by], ["event-night-v1", "couch", { id: "u-owner", name: "conor" }]);
});

test("your own choice wins over the couch's", () => {
  const s = state({ mine: { [NFL]: "football-night-v1" }, couch: { [NFL]: { art: "event-night-v1", by: "u-owner", name: "conor", picture: null } } });
  assert.deepEqual([artInUse(NFL, s, ME).art.id, artInUse(NFL, s, ME).from], ["football-night-v1", "you"]);
});

test("a picture: yours, or the couch owner's, by its versioned link; only while it's there", () => {
  const mine = artInUse(NFL, state({ mine: { [NFL]: UPLOAD }, pictures: { [NFL]: 1700 } }), ME);
  assert.deepEqual([mine.from, mine.art.name, mine.art.src], ["you", "Your picture", "/api/people/u-me/league-art?league=football%2Fnfl&v=1700"]);
  const theirs = artInUse(NFL, state({ couch: { [NFL]: { art: UPLOAD, by: "u-owner", name: "conor", picture: 42 } } }), ME);
  assert.deepEqual([theirs.from, theirs.art.name, theirs.art.id], ["couch", "conor's picture", "upload:u-owner"]);
  // Chosen, but the picture's gone: the couch's, else the league's own.
  assert.equal(artInUse(NFL, state({ mine: { [NFL]: UPLOAD } }), ME).from, "default");
  assert.deepEqual(pictureArt(NFL, "u", 1, "x").position, "50% 50%");
});

test("the couch's pick is yours when you're the one the couch follows", () => {
  const s = state({ couch: { [NFL]: { art: "event-night-v1", by: ME.id, name: ME.name, picture: null } } });
  assert.equal(artInUse(NFL, s, ME).from, "you");
});

test("a choice a league can take: one of its own, or your picture when there is one", () => {
  assert.ok(isArtChoice(NFL, "event-night-v1", false));
  assert.ok(!isArtChoice("baseball/mlb", "football-night-v1", false));
  assert.ok(isArtChoice(NFL, UPLOAD, true));
  assert.ok(!isArtChoice(NFL, UPLOAD, false));
  assert.ok(!isArtChoice(NFL, 7, true));
});

test("a football league wears Under the lights first, then Arena; any other sport Arena alone", () => {
  assert.deepEqual(artFor("football/nfl").map((a) => a.name), ["Under the lights", "Arena"]);
  assert.deepEqual(artFor("football/college-football").map((a) => a.id), ["football-night-v1", "event-night-v1"]);
  assert.deepEqual(artFor("baseball/mlb").map((a) => a.name), ["Arena"]);
  assert.deepEqual(artFor("soccer/eng.1").map((a) => a.name), ["Arena"]);
});

test("the art you chose, while it's still the league's; else its first", () => {
  assert.equal(artOf("football/nfl").id, "football-night-v1");
  assert.equal(artOf("football/nfl", "event-night-v1").id, "event-night-v1");
  assert.equal(artOf("football/nfl", "gone-v9").id, "football-night-v1");
  // A football photo isn't a baseball league's to wear.
  assert.equal(artOf("baseball/mlb", "football-night-v1").id, "event-night-v1");
});

test("every piece of art is one of the app's own generated files", () => {
  for (const a of LEAGUE_ART) assert.match(a.src, /^\/art\/generated\/league\/[a-z0-9-]+\.webp$/);
});

test("a sport as a sentence says it, and a league's key", () => {
  assert.equal(sportWords("baseball/mlb"), "baseball");
  assert.equal(sportWords("mma/ufc"), "MMA");
  assert.ok(isLeagueKey("soccer/eng.1"));
  assert.ok(!isLeagueKey("football"));
  assert.ok(!isLeagueKey("football/nfl'; drop"));
});

test("two leagues wearing Arena show it through their own windows; each always the same one", () => {
  const windows = new Set(["baseball/mlb", "basketball/nba", "baseball/zt-scm", "basketball/zt-scb", "hockey/nhl"].map((l) => artOf(l).position));
  assert.ok(windows.size > 1, [...windows].join());
  assert.equal(artOf("baseball/mlb").position, artOf("baseball/mlb").position);
  assert.equal(artFor("baseball/mlb")[0].position, artOf("baseball/mlb").position);
});
