// An auction draft is offered on a show and nowhere on a sport, by every way in: Start a game's tiles, search and draft choices, Randomize,
// a typed game and the server's own check. A show has the room to bid in (lane 7 part 15: new/show/draft.tsx AuctionRoom); a sport's whole
// league of players has no sheet of bids yet (start-gallery/sports.json `held`). It was off everywhere till that room was built: nothing on a
// screen could place a bid, and everyone was dealt a random team at Episode 1. A game that already has one still loads and settles, a
// sport's too. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const G = require("../src/lib/game/game-spec/index.js");
const S = require("../src/lib/game/state-logic.js");
const Gallery = require("../src/lib/game/start-gallery/index.js");
const Sports = require("../src/lib/game/start-gallery/sports.js");
const W = require("../src/lib/game/game-words/manual.js");
const T = require("../scripts/engine-capabilities.js");
const F = require("./fixtures/game-words/small-ask.json");
const { waysNow } = jiti("../src/new/couch/gallery-bold/draft-words.ts");

const LEAGUES = [["football", "football/nfl"], ["basketball", "basketball/nba"], ["baseball", "baseball/mlb"], ["hockey", "hockey/nhl"]];
const auction = { preset: "outlast", get: { by: "draft", each: 2, order: "auction", own: "exclusive", budget: { total: 100 } } };
const sportBase = Sports.SPORT_BASES.find((b) => b.id === "sp-auction");
const sportAuction = (league) => Sports.sportSpec(sportBase, league, { from: 1, to: null });
/** The same game as both stages of a game in stages. */
const staged = (game) => ({ stages: [{ id: "a", name: "A", game: { ...game, span: { from: 1, to: 3 } } }, { id: "b", name: "B", game: { ...game, span: { from: 4, to: null } } }] });
const orderWaits = (spec) => G.specWaitsFor(spec).map((w) => w.at).filter((at) => /get\.order$/.test(at));

test("a show offers it: its tile's option plays on Survivor 51, and bids are one of the ways to draft", () => {
  const pg = Gallery.pageFacts(F.pages.s51);
  const row = Gallery.galleryFor(pg, { from: pg.from, to: null }).find((v) => v.id === "auction");
  assert.equal(row.state, "plays", row.why);
  assert.deepEqual(waysNow("snake"), ["draw", "blind", "auction", "snake"]);
});

test("a sport doesn't: its tile waits on every league's season, and its draft choices leave bids out", () => {
  for (const [sport, espn] of LEAGUES) {
    const page = Gallery.pageFacts(T.ctxOf({ sport, espn, show: `${espn} season` }), { show: `${espn} season` });
    const row = Sports.sportGallery(page).find((r) => r.id === "sp-auction");
    assert.equal(row.state, "coming", espn);
    assert.equal(row.why, "Coming: Bidding on a whole league of players", espn);
  }
  assert.deepEqual(waysNow("snake", false), ["draw", "blind", "snake"]);
  assert.ok(waysNow("auction", false).includes("auction"), "a game that has bids still says so");
});

test("a typed or sent one plays on a show and is refused on a sport, on its own or as a stage; the words we give the AI say the same", () => {
  assert.deepEqual(G.specWaitsFor(auction), []);
  assert.deepEqual(orderWaits(staged(auction)), []);
  for (const [, espn] of LEAGUES) {
    assert.deepEqual(G.specWaitsFor(sportAuction(espn)).map((w) => w.at), ["get.order"], espn);
    assert.equal(orderWaits(staged(sportAuction(espn))).length, 2, espn);
  }
  // Snake and the rest of a sport's drafts aren't touched.
  assert.deepEqual(G.specWaitsFor(Sports.sportSpec(Sports.SPORT_BASES.find((b) => b.id === "sp-league"), "football/nfl", { from: 1, to: null })), []);
  const offers = (words) => /\bauction = /.test(words.split("CAN'T YET")[0]);
  assert.ok(offers(W.manualFor({ show: "Survivor" }, { kind: "show" })), "among a show's values that play");
  assert.ok(!offers(W.manualFor(null, { kind: "sport" })), "never among a sport's");
});

test("a game that already has an auction still loads as one, a sport's too", () => {
  const read = (spec) => {
    const s = S.migrateLeagueState({ settings: {}, players: [], castaways: [], episodes: [] });
    s.settings = G.withSpec(s.settings, G.fullSpec(spec));
    return S.migrateLeagueState(JSON.parse(JSON.stringify(s)));
  };
  assert.equal(S.AuctionLogic.on(read(auction)), true);
  assert.equal(S.getLeagueType(read(auction)).id, "classic-draft");
  assert.equal(S.AuctionLogic.on(read(sportAuction("football/nfl"))), true);
});
