// A show named to an AI with its country (src/lib/game/show-asked.js), and a write-up about another version of it refused
// (episode-recaps.ts aboutOthers). The Traitors Australia 3 got the American season's write-up (the user, 2026-12-15): the listings
// call every country's version "The Traitors". Pure, no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { askedAs } = require("../src/lib/game/show-asked.js");
const { aboutOthers, recapPrompt } = jiti("../src/lib/server/episode-recaps.ts");
const { showWords } = jiti("../src/lib/game/show-words.ts");

test("a show from elsewhere says where; an American one, or one whose name says it, stays as it is", () => {
  assert.equal(askedAs({ name: "The Traitors", listing: { country: "AU", network: "Network 10" } }), "The Traitors (Australia, Network 10)");
  assert.equal(askedAs({ name: "The Traitors", listing: { country: "GB", network: "BBC One" } }), "The Traitors (United Kingdom, BBC One)");
  assert.equal(askedAs({ name: "The Traitors", listing: { country: null, network: "Prime Video" } }), "The Traitors (Prime Video)");
  assert.equal(askedAs({ name: "The Traitors (US)", listing: { country: "US", network: "NBC" } }), "The Traitors (US)");
  assert.equal(askedAs({ name: "Survivor", listing: { country: "US", network: "CBS" } }), "Survivor");
  assert.equal(askedAs({ name: "The Traitors NZ", listing: { country: "NZ", network: "ThreeNow" } }), "The Traitors NZ");
  assert.equal(askedAs({ name: "Survivor", listing: null }), "Survivor");
  assert.equal(askedAs({ name: "Odd", listing: { country: "??" } }), "Odd");
});

const CAST = ["Cam Merchant", "Rachael Ray-One", "Tully Two", "Kirby Three", "Josh Four"];
const AMERICAN = "The cast rejected Boston Rob’s offer to enter the game, so Alan named Danielle Reyes, Carolyn Wiger, and Bob the Drag Queen as Traitors.";

test("the write-up question names the show's country and who's in the season", () => {
  const p = recapPrompt({ show: "The Traitors (Australia, Network 10)", cast: CAST, seasonLabel: "season 3", kind: "competition", words: showWords({ castaway: "Player", episode: "Episode" }), missing: [{ number: 1, airAt: null, title: null }] });
  assert.match(p, /these episodes of The Traitors \(Australia, Network 10\) \(season 3\)/);
  assert.match(p, /Who's in this season: Cam Merchant, Rachael/);
});

test("a write-up about people who aren't in the season is refused; one shared first name in a batch doesn't save it", () => {
  assert.equal(aboutOthers([AMERICAN], CAST), true);
  assert.equal(aboutOthers(["Cam’s murder opened the season."], CAST), false);
  assert.equal(aboutOthers([AMERICAN, "Josh was banished.", AMERICAN], CAST), true);
  assert.equal(aboutOthers(["Kirby won the shield.", "Nobody left that night.", "Tully was banished."], CAST), false);
  assert.equal(aboutOthers([AMERICAN], CAST.slice(0, 3)), false, "too few to tell by");
});

test("one that says its country to be told from another is asked about as it was before it did", () => {
  const { bareName } = require("../src/lib/game/show-asked.js");
  const listing = { name: "The Traitors", country: "AU", network: "Network 10" };
  assert.equal(askedAs({ name: "The Traitors Australia", listing }), "The Traitors (Australia, Network 10)");
  assert.equal(bareName({ name: "The Traitors Australia", listing }), "The Traitors");
  assert.equal(bareName({ name: "MasterChef Australia", listing: { name: "MasterChef Australia", country: "AU" } }), "MasterChef Australia", "that's what it's called");
  assert.equal(bareName({ name: "Traitors Down Under", listing }), "Traitors Down Under");
  assert.equal(bareName({ name: "The Traitors", listing: null }), "The Traitors");
});
