// An auction draft isn't offered while nothing on a screen can place a bid (2026-12-22: the draft room draws turns and a blind draft
// only, so an auction's page said "No draft room here" and everyone was dealt a random team at Episode 1). Every way in says no: Start
// a game's tiles, search and draft control, a sport's, Randomize, a typed game and the server's own check; a game that already has one
// still loads and settles. When the bidding room lands, get.order auction goes back to 'now' and this file goes. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const G = require("../src/lib/game/game-spec/index.js");
const S = require("../src/lib/game/state-logic.js");
const Gallery = require("../src/lib/game/start-gallery/index.js");
const Sports = require("../src/lib/game/start-gallery/sports.js");
const W = require("../src/lib/game/game-words/manual.js");
const { waysNow } = jiti("../src/new/couch/gallery-bold/draft-words.ts");

const auction = { preset: "outlast", get: { by: "draft", each: 2, order: "auction", own: "exclusive", budget: { total: 100 } } };

test("no way into Start a game offers an auction: the base waits on every page, a sport's too, and the draft control leaves bids out", () => {
  const base = Gallery.BASES.find((b) => b.id === "auction");
  assert.equal(base.coming, "the bidding room");
  assert.ok(base.spec, "kept, for when the room lands");
  for (const league of ["nfl", "nba"]) assert.equal(Sports.sportSpec(Sports.SPORT_BASES.find((b) => b.id === "sp-auction"), league), null, league);
  assert.deepEqual(waysNow("snake"), ["draw", "blind", "snake"]);
  assert.ok(waysNow("auction").includes("auction"), "a game that has bids still says so");
});

test("a typed or sent auction is refused as waiting, and the words we give the AI list it as one it can't make", () => {
  assert.deepEqual(G.specWaitsFor(auction).map((w) => w.at), ["get.order"]);
  assert.deepEqual(G.specWaitsFor({ stages: [{ id: "a", name: "A", game: { ...auction, span: { from: 1, to: 3 } } }, { id: "b", name: "B", game: { ...auction, span: { from: 4, to: null } } }] }).map((w) => /get\.order$/.test(w.at)), [true, true]);
  const words = W.manualFor({ show: "Survivor" }, []);
  assert.ok(words.split("CAN'T YET")[1].includes("get.order auction"), "in the can't-yet list");
  assert.ok(!words.split("CAN'T YET")[0].includes("auction = "), "never among the values that play");
});

test("a game that already has an auction still loads as one", () => {
  const s = S.createLeagueState ? S.createLeagueState({ name: "t" }) : S.migrateLeagueState({ settings: {}, players: [], castaways: [], episodes: [] });
  s.settings = G.withSpec(s.settings, G.fullSpec(auction));
  const read = S.migrateLeagueState(JSON.parse(JSON.stringify(s)));
  assert.equal(S.AuctionLogic.on(read), true);
  assert.equal(S.getLeagueType(read).id, "classic-draft");
});
