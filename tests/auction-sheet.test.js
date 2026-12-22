// The auction (lane 7 part 15): a sheet of sealed bids that can always be paid for (src/lib/game/auction-sheet.ts), the bids it opens
// (state-logic.js AuctionLogic.settle, draft-view.ts auctionLots), and what the app says while they're out (modules.ts lifeWords,
// action-items.js) and of an over or under between episodes (modules.ts lineWords).
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { backupsOf, lower, moneyLeft, openingBid, raise, sheetWords } = jiti("../src/lib/game/auction-sheet.ts");
const { auctionLots } = jiti("../src/lib/game/draft-view.ts");
const { lifeWords, lineWords } = jiti("../src/lib/game/modules.ts");
const S = require("../src/lib/game/state-logic.js");
const { actionItems } = require("../src/lib/game/action-items.js");

const m = { total: 100, floor: 1, need: 4 };
const add = (rows, id) => [...rows, { castawayId: id, bid: openingBid(rows, m) }];

test("a sheet left as it arrives spends it all, evenly, and a fifth is a backup just under the lowest, costing nothing", () => {
  let rows = [];
  for (const id of ["a", "b", "c", "d"]) rows = add(rows, id);
  assert.deepEqual(rows.map((r) => r.bid), [25, 25, 25, 25]);
  assert.equal(moneyLeft(rows, m), 0);
  rows = add(rows, "e");
  assert.equal(rows[4].bid, 24);
  assert.equal(moneyLeft(rows, m), 0);
  assert.deepEqual([...backupsOf(rows, 4)], ["e"]);
  // The backup is whoever is lowest, never whoever was tapped last: bids settle from the highest down.
  assert.deepEqual([...backupsOf(lower(rows, "b", 5, m), 4)], ["b"]);
});

test("the money left is what's left whoever you win: your four highest bids, never the backups", () => {
  const rows = [["a", 40], ["b", 30], ["c", 20], ["d", 5], ["e", 5]].map(([castawayId, bid]) => ({ castawayId, bid }));
  assert.equal(moneyLeft(rows, m), 5);
  // A backup up to $10 would take the fourth place's: $100 at most, and no further.
  const up = raise(rows, "e", 5, m);
  assert.equal(up[4].bid, 10);
  assert.equal(moneyLeft(up, m), 0);
  assert.equal(raise(up, "e", 5, m), up, "nothing left: the same rows, so the control is off");
  assert.equal(raise(up, "d", 5, m)[3].bid, 10, "a fifth bid under the four that count costs nothing");
});

test("a step takes what's there when there's less, and a dollar is kept for each place with no bid", () => {
  const one = [{ castawayId: "a", bid: 95 }];
  assert.equal(raise(one, "a", 5, m)[0].bid, 97);
  assert.equal(raise(raise(one, "a", 5, m), "a", 1, m)[0].bid, 97);
  assert.equal(openingBid(raise(one, "a", 5, m), m), 1);
  assert.equal(lower([{ castawayId: "a", bid: 3 }], "a", 5, m)[0].bid, 1);
  // By fives it lands on the fives, up and down.
  assert.deepEqual([raise([{ castawayId: "a", bid: 1 }], "a", 5, m)[0].bid, raise([{ castawayId: "a", bid: 24 }], "a", 5, m)[0].bid, lower([{ castawayId: "a", bid: 24 }], "a", 5, m)[0].bid], [5, 25, 20]);
});

test("what the sheet would do as it stands, in one line", () => {
  const n = (k) => Array.from({ length: k }, (_, i) => ({ castawayId: `c${i}`, bid: 1 }));
  assert.equal(sheetWords([], m, true), "Bid on 4, or be given whoever's left");
  assert.equal(sheetWords([], m, false), "Bid on 4, or play 4 short");
  assert.equal(sheetWords(n(2), m, true), "Bid on 2 more, or be given whoever's left");
  assert.equal(sheetWords(n(3), m, false), "Bid on 1 more, or play 1 short");
  assert.equal(sheetWords(n(4), m, true), "Money you don't bid goes unused");
  const all = (k) => Array.from({ length: k }, (_, i) => ({ castawayId: `c${i}`, bid: 25 }));
  assert.equal(sheetWords(all(4), m, true), "Lower one to raise another, or add a backup");
  assert.equal(sheetWords(all(6), m, true), "4 bids, and 2 backups if you're outbid");
});

/** A league of three at an open auction, two each from $10, eight in the cast. */
function auction(fallback) {
  const s = S.defaultState();
  s.players = [];
  s.draftOrder = [];
  for (const who of ["Alex", "Riley", "Sam"]) S.addPlayer(s, who);
  s.settings.leagueTypeId = "active-roster";
  s.settings.setupComplete = true;
  S.applyCastImport(s, { tribes: [{ name: "One", color: "#888888" }], castaways: "ABCDEFGH".split("").map((n) => ({ id: n, name: `${n} Person`, photoUrl: null, tribeName: "One" })) });
  const problems = S.setGame(s, { ...S.gameOf(s), get: { by: "draft", each: 2, order: "auction", own: "exclusive", budget: { total: 10, ...(fallback ? { fallback } : {}) } }, count: { start: 1 } }, {});
  assert.deepEqual(problems, []);
  S.forceStartDraft(s);
  const cast = Object.fromEntries(s.castaways.map((c) => [c.name[0], c.id]));
  const seat = Object.fromEntries(s.players.map((p) => [p.name, p.id]));
  return { s, cast, seat };
}

test("the bids that open are the bids that were made, dearest first, each with the ones it beat", () => {
  const { s, cast, seat } = auction();
  const bid = (list) => list.map(([k, n]) => ({ castawayId: cast[k], bid: n }));
  assert.ok(S.AuctionLogic.settle(s, { [seat.Alex]: bid([["A", 6], ["B", 4], ["C", 3]]), [seat.Riley]: bid([["A", 5], ["C", 2]]), [seat.Sam]: bid([["C", 2]]) }, "seed"));
  assert.deepEqual(s.auction.bids[cast.A], [[seat.Alex, 6], [seat.Riley, 5]]);
  const lots = auctionLots(s);
  assert.deepEqual(lots.filter((l) => !l.filled).map((l) => [Object.keys(cast).find((k) => cast[k] === l.castawayId), l.price]), [["A", 6], ["B", 4], ["C", 2]]);
  assert.deepEqual(lots[0].others, [{ playerId: seat.Riley, bid: 5 }]);
  // C went for $2 with Alex's $3 on them: Alex's team was full by then. Riley's $2 and Sam's were a tie.
  const c = lots.find((l) => l.castawayId === cast.C);
  assert.deepEqual(c.others.find((o) => o.playerId === seat.Alex), { playerId: seat.Alex, bid: 3, why: "full" });
  assert.equal(c.tied, true);
  // Everyone's team is full: the places no bid won are last, at the lowest price, with no bids to tell.
  assert.ok(s.players.every((p) => s.castaways.filter((x) => x.ownerIds.includes(p.id)).length === 2));
  assert.ok(lots.slice(3).every((l) => l.filled && l.price === 1 && !l.others.length));
});

test("one settled before its bids were kept has nothing to open", () => {
  const { s } = auction();
  S.AuctionLogic.settle(s, {}, "seed");
  delete s.auction.bids;
  assert.ok(auctionLots(s).every((l) => l.filled && !l.others.length));
});

test("bids are a move until they're in, with what not bidding costs", () => {
  const { s, seat } = auction();
  const [item] = actionItems(s, seat.Alex, null).filter((x) => x.kind === "blindDraft");
  assert.equal(item.text, "Place your bids");
  assert.deepEqual([item.draft, item.budget], ["auction", { total: 10, each: 2 }]);
  assert.equal(item.remind, "Place your bids, or be given whoever's left");
  S.AuctionLogic.setLockedPlayerIds(s, [seat.Alex]);
  assert.equal(actionItems(s, seat.Alex, null).some((x) => x.kind === "blindDraft"), false);
  const short = auction("short");
  assert.equal(actionItems(short.s, short.seat.Alex, null).find((x) => x.kind === "blindDraft").remind, "Place your bids, or start with no team");
});

test("a draft made in secret says whom it waits for", () => {
  const say = (yours, of, waiting) => lifeWords({ life: "draft", game: "Auction League", draft: { yours, sealed: { of, waiting } } }).line;
  assert.equal(say(true, "bids", ["Jordan"]), "Place your bids");
  assert.equal(say(false, "bids", ["Jordan Bell", "Sam"]), "Bids in · waiting for Jordan and Sam");
  assert.equal(say(false, "bids", ["Jordan", "Sam", "Riley"]), "Bids in · waiting for Jordan and 2 more");
  assert.equal(say(false, "picks", ["Sam"]), "Picks in · waiting for Sam");
});

test("an over or under says the count and your side, and the verdict only once it's past the line", () => {
  const say = (side, n) => lineWords({ side, line: 6.5, n, what: "Idols played" });
  assert.equal(say("over", 4), "You said over 6.5 · idols played: 4 so far");
  assert.equal(say("under", 4), "You said under 6.5 · idols played: 4 so far");
  assert.equal(say("over", 11), "You said over 6.5 · right, idols played: 11");
  assert.equal(say("under", 11), "You said under 6.5 · wrong, idols played: 11");
});
