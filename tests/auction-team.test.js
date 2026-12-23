// A sport's auction, by position (lane 7 part 21): what each player's worth and a first price from it (auction-team.js), a whole legal team as
// a sheet of bids, and how the engine settles one (state-logic.js AuctionLogic): a bid that would leave a position empty is passed over, a
// place's lower bid is a backup, the places nobody won are filled by position, best first, and the computer players bid a legal team. A show's
// auction isn't touched: tests/draft-prices.test.js, and golden. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const Bots = require("../src/lib/game/bot-logic.js");
const T = require("../src/lib/game/auction-team.js");
const { defaultsFor, sportOf, groupOf } = jiti("../src/lib/sports/index.ts");
const { auctionLots } = jiti("../src/lib/game/draft-view.ts");

// Each league's positions: [ESPN's position, how many, the best one's points a game, how much each next one scores less].
const POOL = {
  "football/nfl": [["QB", 40, 24, 0.5], ["RB", 80, 20, 0.35], ["WR", 110, 19, 0.2], ["TE", 50, 14, 0.5], ["PK", 32, 9, 0.1], ["DEF", 32, null, 0]],
  "basketball/nba": [["G", 120, 50, 0.4], ["F", 120, 52, 0.4], ["C", 60, 55, 0.9]],
  "baseball/mlb": [["C", 40, 9, 0.2], ["1B", 40, 11, 0.2], ["2B", 40, 9, 0.2], ["3B", 40, 10, 0.2], ["SS", 40, 11, 0.2], ["LF", 40, 11, 0.2], ["CF", 40, 11, 0.2], ["RF", 40, 12, 0.2], ["SP", 120, 20, 0.15], ["RP", 90, 8, 0.05]],
  "hockey/nhl": [["C", 90, 26, 0.2], ["LW", 70, 23, 0.25], ["RW", 70, 24, 0.25], ["D", 120, 18, 0.1], ["G", 50, 25, 0.5]],
};

/** A league's season auction with `people`, its bidding open; `bots`: which of them are computer players. */
function game(league, people, { bots = [], numbers = true } = {}) {
  const sport = sportOf(league);
  const d = defaultsFor(sport.id, league).specs.season.spec;
  const spec = { ...d, get: { by: "draft", each: d.get.each, order: "auction", own: "exclusive", budget: { total: 200 } } };
  const roster = POOL[league].flatMap(([pos, n, top, step]) => Array.from({ length: n }, (_, i) => [`${pos}${i + 1}`, pos, top === null ? null : Math.max(0.1, Math.round((top - i * step) * 10) / 10)]));
  const s = S.migrateLeagueState({
    settings: { ...G.settingsOf(G.fullSpec(spec)), showFormat: "survivor" },
    players: people.map((id) => ({ id, name: id, color: "#000", active: true, ...(bots.includes(id) ? { automated: true } : {}) })),
    draftOrder: people,
    tribes: [{ id: "t1", name: "Rivertown" }],
    castaways: roster.map(([id]) => ({ id, name: id, status: "active", tribeId: "t1", ownerIds: [], placementOrder: null, exitMethod: null, exitEpisodeId: null })),
    episodes: [{ id: "ep1", number: 1, events: [], scoringEvents: [], bets: [], picks: [], lineups: {} }],
  });
  s.castProps = Object.fromEntries(roster.map(([id, pos]) => [id, { position: pos }]));
  s.castPropDefs = [];
  s.statGroups = Object.fromEntries(roster.map(([id, pos]) => [id, groupOf(sport, pos)]));
  if (numbers) s.castValues = Object.fromEntries(roster.filter((r) => r[2] !== null).map(([id, , v]) => [id, v]));
  S.forceStartDraft(s);
  return s;
}
const FOUR = ["ann", "bo", "cy", "di"];
const teamOf = (out, pid) => out.won.filter((x) => x.playerId === pid).map((x) => x.castawayId);
const whole = (s, ids) => S.SlotLogic.match(s, ids).size === S.SlotLogic.expanded(s).length;
const moneyOf = (s) => ({ size: S.rosterSize(s), total: 200, floor: 1, max: S.AuctionLogic.maxBid(s), most: S.AuctionLogic.maxBids(s) });

test("nobody's team is left without a position: a couch that bids on nobody is given a whole lineup, best first, in every league", () => {
  for (const league of Object.keys(POOL)) {
    const s = game(league, FOUR);
    const out = S.AuctionLogic.outcome(s, {}, "seed");
    for (const p of FOUR) {
      const ids = teamOf(out, p);
      assert.equal(ids.length, S.rosterSize(s), league);
      assert.ok(whole(s, ids), `${league}: ${ids.join(" ")}`);
      assert.equal(out.spent[p], S.rosterSize(s));
    }
    assert.equal(new Set(out.won.map((x) => x.castawayId)).size, 4 * S.rosterSize(s), "nobody twice");
    assert.deepEqual(S.AuctionLogic.outcome(s, {}, "seed"), out, "the same seed fills the same way");
  }
});

test("the lineup is filled before the bench, and the bench isn't six quarterbacks", () => {
  const s = game("football/nfl", FOUR);
  const out = S.AuctionLogic.outcome(s, {}, "seed");
  const starters = out.won.slice(0, 4 * 9).map((x) => x.castawayId);
  for (const id of ["QB1", "QB4", "RB1", "RB8", "WR1", "WR8", "TE1", "TE4", "PK1"]) assert.ok(starters.includes(id), id);
  assert.ok(!starters.includes("QB5"));
  for (const p of FOUR) {
    const count = (pos) => teamOf(out, p).filter((id) => id.startsWith(pos)).length;
    assert.deepEqual([count("PK"), count("DEF")], [1, 1], "one kicker, one defense");
    assert.ok(count("QB") <= 2 && count("RB") >= 3 && count("WR") >= 3, teamOf(out, p).join(" "));
  }
});

test("a position that plays one day in five is worth a fifth of what it scores", () => {
  const at = (pos, games) => Array.from({ length: 12 }, (_, i) => ({ pos, games: games - (i > 9 ? games - 3 : 0) }));
  const plays = T.playsOf([...at("SS", 150), ...at("SP", 30), ...at("RP", 60), { pos: "C", games: 0 }]);
  assert.deepEqual([...plays], [["SS", 1], ["SP", 0.2], ["RP", 0.4]], "by each position's busiest, so one short season doesn't count");
});

test("with no numbers yet it still fills by position", () => {
  const s = game("football/nfl", FOUR, { numbers: false });
  const out = S.AuctionLogic.outcome(s, {}, "seed");
  for (const p of FOUR) assert.ok(whole(s, teamOf(out, p)));
});

test("a bid that would leave a position nobody could fill any more is passed over", () => {
  const s = game("football/nfl", FOUR);
  // Fifteen receivers, a dollar over the lowest each: two start, one is the flex, six sit, and the other six places are positions.
  const ann = Array.from({ length: 15 }, (_, i) => ({ castawayId: `WR${i + 1}`, bid: 13 - Math.min(12, i) }));
  const out = S.AuctionLogic.outcome(s, { ann }, "seed");
  assert.deepEqual(out.won.filter((x) => x.playerId === "ann" && !x.filled).map((x) => x.castawayId), ["WR1", "WR2", "WR3", "WR4", "WR5", "WR6", "WR7", "WR8", "WR9"]);
  assert.ok(whole(s, teamOf(out, "ann")));
  assert.deepEqual(out.passed.map((x) => [x.playerId, x.castawayId, x.why]), ["WR10", "WR11", "WR12", "WR13", "WR14", "WR15"].map((id) => ["ann", id, "place"]));
});

test("a backup is in only if the one over it is lost: one win a place, and the sheet costs its highest bid at each", () => {
  const s = game("football/nfl", FOUR);
  const sheet = [{ castawayId: "RB1", bid: 60, place: 3 }, { castawayId: "RB2", bid: 55, place: 3 }, { castawayId: "WR1", bid: 50, place: 1 }];
  assert.equal(S.AuctionLogic.validateBids(s, "ann", sheet), null);
  const won = (bids) => S.AuctionLogic.outcome(s, bids, "seed").won.filter((x) => x.playerId === "ann" && !x.filled).map((x) => x.castawayId);
  assert.deepEqual(won({ ann: sheet }), ["RB1", "WR1"], "he's hers, so the one behind him isn't bought too");
  assert.deepEqual(won({ ann: sheet, bo: [{ castawayId: "RB1", bid: 61, place: 3 }] }), ["RB2", "WR1"]);
  assert.deepEqual(S.AuctionLogic.outcome(s, { ann: sheet, bo: [{ castawayId: "RB2", bid: 20, place: 3 }] }, "seed").passed, [{ playerId: "ann", castawayId: "RB2", why: "behind" }]);
  assert.match(S.AuctionLogic.validateBids(s, "ann", [{ castawayId: "RB1", bid: 60, place: -1 }]), /place is one on your team/);
  // Kept once it's settled, so the opening can say why a higher bid didn't get him.
  S.AuctionLogic.settle(s, { ann: sheet, bo: [{ castawayId: "RB2", bid: 20, place: 3 }] }, "seed");
  const lot = auctionLots(s).find((l) => l.castawayId === "RB2");
  assert.equal(lot.playerId, "bo");
  assert.deepEqual(lot.others, [{ playerId: "ann", bid: 55, why: "behind" }]);
});

test("a price is what he adds over the best nobody starts: a quarterback scores the most and costs less than a running back", () => {
  const s = game("football/nfl", FOUR);
  const t = S.AuctionLogic.table(s);
  const p = T.pricesOf(t, moneyOf(s));
  assert.ok(p.get("RB1") > p.get("QB1"), `${p.get("RB1")} and ${p.get("QB1")}`);
  assert.ok(p.get("RB1") > p.get("RB4") && p.get("RB4") > p.get("RB9"));
  assert.equal(p.get("QB5"), 1, "the first one nobody would start");
  assert.equal(p.get("DEF1"), 1, "no number, the lowest price");
  // Everything everyone has is about what everyone who'd start is worth.
  const all = [...p.values()].reduce((n, x) => n + x - 1, 0);
  assert.ok(Math.abs(all - 4 * 185) <= 20, `${all}`);
  // More people bidding, and the same quarterback is worth more over the best nobody starts.
  const ten = game("football/nfl", Array.from({ length: 10 }, (_, i) => `p${i}`));
  assert.ok(S.AuctionLogic.table(ten).worth.get("QB1") > t.worth.get("QB1"));
  assert.equal(T.pricesOf(S.AuctionLogic.table(game("football/nfl", FOUR, { numbers: false })), moneyOf(s)), null, "no numbers, no prices");
});

test("a whole sheet: a legal team for all the money and never more, a backup behind each dear one, what you'd bid already kept", () => {
  for (const league of Object.keys(POOL)) {
    const s = game(league, FOUR);
    const t = S.AuctionLogic.table(s);
    const m = moneyOf(s);
    const prices = T.pricesOf(t, m);
    const stars = [];
    for (let seat = 0; seat < 4; seat++) {
      const sheet = T.wholeSheet(t, { ...m, prices, seat });
      const mains = T.placesOf(sheet).map((g) => g[0]);
      assert.equal(mains.length, m.size, league);
      assert.ok(whole(s, mains.map((r) => r.castawayId)), league);
      assert.equal(T.costOf(sheet), 200, `${league}: every dollar`);
      assert.equal(S.AuctionLogic.validateBids(s, FOUR[seat], sheet), null);
      const behind = sheet.filter((r) => !mains.includes(r));
      assert.ok(behind.length > 3 && behind.every((r) => r.bid < mains.find((x) => x.place === r.place).bid));
      stars.push(...mains.filter((r) => r.place < t.labels.length).map((r) => r.castawayId));
    }
    assert.equal(new Set(stars).size, stars.length, `${league}: four people who all ask go for different players`);
  }
  const s = game("football/nfl", FOUR);
  const t = S.AuctionLogic.table(s);
  const m = moneyOf(s);
  const sheet = T.wholeSheet(t, { ...m, prices: T.pricesOf(t, m), rows: [{ castawayId: "RB1", bid: 90, place: 0 }, { castawayId: "WR30", bid: 1, place: 1 }] });
  assert.deepEqual(sheet.filter((r) => ["RB1", "WR30"].includes(r.castawayId)).map((r) => r.bid), [90, 1]);
  assert.equal(T.costOf(sheet), 200);
  assert.equal(T.placesOf(sheet).length, 15);
  // With no numbers the money's shared evenly over the lineup.
  // Little money and ten places: players it can pay for, never a star at a sixth of his price.
  const p = T.pricesOf(t, m);
  const tight = T.wholeSheet(t, { ...m, prices: p, rows: [{ castawayId: "RB1", bid: 100, place: 0 }, { castawayId: "WR1", bid: 65, place: 1 }] });
  assert.equal(T.costOf(tight), 200);
  assert.ok(T.placesOf(tight).every((g) => g[0].bid * 2 >= p.get(g[0].castawayId)), T.placesOf(tight).map((g) => `${g[0].castawayId} ${g[0].bid}/${p.get(g[0].castawayId)}`).join(" "));
  // (Two worth the same at one place don't hand it back and forth.)
  const even = game("football/nfl", FOUR);
  for (const id of Object.keys(even.castValues)) even.castValues[id] = Math.ceil(even.castValues[id] / 3) * 3;
  const te = S.AuctionLogic.table(even);
  const pe = T.pricesOf(te, m);
  assert.ok(T.placesOf(T.wholeSheet(te, { ...m, prices: pe, rows: [{ castawayId: "RB1", bid: 100, place: 0 }, { castawayId: "WR1", bid: 75, place: 1 }] })).every((g) => g[0].bid * 2 >= pe.get(g[0].castawayId)));
  const bare = S.AuctionLogic.table(game("football/nfl", FOUR, { numbers: false }));
  assert.equal(T.costOf(T.wholeSheet(bare, { ...m, prices: null })), 200);
});

test("your team reads as the lineup: the dearest start, the flex takes the third, the rest sit, a backup under whoever he's behind", () => {
  const s = game("football/nfl", FOUR);
  const t = S.AuctionLogic.table(s);
  assert.deepEqual(t.labels, ["QB", "WR", "WR", "RB", "RB", "TE", "W/R/T", "K", "DEF"]);
  const at = Object.fromEntries(T.arranged(t, [
    { castawayId: "RB9", bid: 4, place: 0 }, { castawayId: "RB1", bid: 60, place: 1 }, { castawayId: "RB2", bid: 40, place: 1 },
    { castawayId: "RB3", bid: 30, place: 2 }, { castawayId: "RB5", bid: 9, place: 3 }, { castawayId: "QB2", bid: 3, place: 4 },
  ]).map((r) => [r.castawayId, r.place]));
  assert.deepEqual(at, { RB1: 3, RB2: 3, RB3: 4, RB5: 6, RB9: 9, QB2: 0 });
});

test("computer players bid a legal team they can pay for, and not all the same one", () => {
  for (const league of Object.keys(POOL)) {
    const s = game(league, FOUR, { bots: ["bo", "cy", "di"] });
    const sheets = Bots.auctionBids(s);
    assert.deepEqual(sheets.map((x) => x.playerId), ["bo", "cy", "di"], league);
    for (const { playerId, bids } of sheets) {
      assert.equal(S.AuctionLogic.validateBids(s, playerId, bids), null);
      assert.ok(T.costOf(bids) <= 200);
      assert.ok(whole(s, T.placesOf(bids).map((g) => g[0].castawayId)), league);
    }
    const out = S.AuctionLogic.outcome(s, Object.fromEntries(sheets.map((x) => [x.playerId, x.bids])), "seed");
    for (const p of FOUR) assert.ok(whole(s, teamOf(out, p)), `${league} ${p}`);
    assert.ok(out.won.filter((x) => !x.filled).length > 30, "most of it is won, not given");
    assert.notDeepEqual(sheets[0].bids, sheets[1].bids);
  }
});

test("a show's sheet has no places: one sent with them settles as it would without", () => {
  const s = S.migrateLeagueState({
    settings: G.settingsOf(G.fullSpec({ preset: "outlast", get: { by: "draft", each: 2, order: "auction", own: "exclusive", budget: { total: 10 } } })),
    players: ["ann", "bo"].map((id) => ({ id, name: id, color: "#000", active: true })),
    draftOrder: ["ann", "bo"], tribes: [],
    castaways: Array.from({ length: 6 }, (_, i) => ({ id: `c${i}`, name: `C${i}`, status: "active", ownerIds: [] })),
    episodes: [{ id: "ep1", number: 1, events: [] }],
  });
  S.forceStartDraft(s);
  assert.equal(S.AuctionLogic.byPosition(s), false);
  const bids = [{ castawayId: "c0", bid: 6 }, { castawayId: "c1", bid: 4 }];
  assert.deepEqual(S.AuctionLogic.outcome(s, { ann: bids.map((b) => ({ ...b, place: 0 })) }, "x"), S.AuctionLogic.outcome(s, { ann: bids }, "x"));
});

test("a tap bids at the place that's open, then the flex, then the bench; when the rest of the team is needed elsewhere, behind the dearest", () => {
  const s = game("football/nfl", FOUR);
  const t = S.AuctionLogic.table(s);
  const m = moneyOf(s);
  const prices = T.pricesOf(t, m);
  let rows = [];
  const tap = (id, under = null) => {
    const o = T.offerFor(t, rows, id, m, prices, under);
    rows = T.withBid(t, rows, id, o);
    return o;
  };
  assert.equal(tap("WR1").bid, prices.get("WR1"));
  for (const id of ["WR2", "WR3", "WR4", "WR5", "WR6", "WR7", "WR8", "WR9"]) assert.equal(tap(id).backup, false, id);
  assert.deepEqual(T.placesOf(rows).map((g) => t.labels[g[0].place] ?? "Bench"), ["WR", "WR", "W/R/T", ...Array(6).fill("Bench")]);
  // Six places left, and six positions with nobody: the tenth is a backup, whatever he's worth.
  const tenth = tap("WR10");
  assert.deepEqual([tenth.backup, tenth.over], [true, "WR1"]);
  assert.ok(T.costOf(rows) + 6 <= 200, "and it costs nothing");
  assert.equal(T.offerFor(t, rows, "WR11", m, prices).over, "WR2", "the next goes behind the next");
  assert.equal(T.offerFor(t, rows, "RB1", m, prices).backup, false, "a running back still has a place");
  // Behind the one that was asked for.
  assert.deepEqual([tap("WR12", "WR3").over, rows.find((r) => r.castawayId === "WR12").place], ["WR3", rows.find((r) => r.castawayId === "WR3").place]);
});

test("a price never goes past what can be paid, a backup stays under whoever he's behind, and takes his place when he's out", () => {
  const s = game("football/nfl", FOUR);
  const t = S.AuctionLogic.table(s);
  const m = moneyOf(s);
  let rows = T.arranged(t, [{ castawayId: "RB1", bid: 60, place: 0 }, { castawayId: "RB2", bid: 50, place: 0 }, { castawayId: "WR1", bid: 40, place: 1 }]);
  const bid = (id) => rows.find((r) => r.castawayId === id)?.bid;
  assert.equal(T.spare(rows, m), 200 - 100 - 13);
  rows = T.moved(t, rows, "RB1", 500, m);
  assert.equal(bid("RB1"), 147, "a dollar kept for each of the 13 with none");
  assert.equal(T.moved(t, rows, "WR1", 41, m), rows, "nothing left to raise with");
  rows = T.moved(t, rows, "RB2", 500, m);
  assert.equal(bid("RB2"), 146);
  rows = T.moved(t, rows, "RB1", 30, m);
  assert.deepEqual([bid("RB1"), bid("RB2")], [30, 29], "brought down with him");
  rows = T.without(t, rows, "RB1");
  assert.deepEqual(rows.map((r) => [r.castawayId, r.place]), [["WR1", 1], ["RB2", 3]]);
  assert.deepEqual([T.stepUp(13, 5), T.stepUp(15, 5), T.stepDown(13, 5), T.stepDown(15, 5), T.stepUp(13, 1)], [15, 20, 10, 10, 14]);
});
