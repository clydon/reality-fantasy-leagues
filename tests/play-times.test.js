// A game's own time by its sport, on gameyourshow.com/play (src/play/times.ts), and its list of what's on with several sports in it (src/play/board.ts). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { clockAt, endedBy, extraTime, goneBy, partShort, partWords, secsOf } = jiti("../src/play/times.ts");
const { bySport, gameOf, nextOn, onNow, saidOf, together, tonightOf } = jiti("../src/play/board.ts");

const [NFL, NBA, NHL] = ["football/nfl", "basketball/nba", "hockey/nhl"];
const play = (kind, period, clock) => ({ id: "1", kind, period, clock, score: {}, deltas: {}, text: "" });

test("a part of a game is its sport's own, and so is what comes after the last of them", () => {
  assert.deepEqual([partShort(NFL, 3), partShort(NBA, 4), partShort(NHL, 3), partShort(NHL, 4), partShort(NBA, 6)], ["Q3", "Q4", "P3", "OT", "OT 2"]);
  assert.deepEqual([partWords(NFL, 3), partWords(NHL, 2), partWords(NHL, 4)], ["3rd quarter", "2nd period", "overtime"]);
  assert.deepEqual([extraTime(NHL, 4), extraTime(NBA, 4), extraTime(NBA, 5)], [true, false, true]);
});

test("the clock's what television has: hockey's plays have time gone, and it's said as time left", () => {
  assert.equal(clockAt(NHL, play("shot-on-goal", 1, "5:57")), "14:03");
  assert.equal(clockAt(NHL, play("goal", 4, "1:30")), "3:30", "a season's overtime is five minutes");
  assert.equal(clockAt(NHL, play("goal", 4, "12:00")), "8:00", "and a playoff's a whole period");
  assert.equal(clockAt(NBA, play("three", 2, "45.3")), "45.3");
  assert.equal(secsOf("45.3"), 45);
  assert.equal(secsOf("12:00"), 720);
  assert.equal(secsOf(null), null);
});

test("a day's scores and a game's plays are held against each other on one clock, whichever way each of them runs", () => {
  // Six minutes into the 2nd period, as each has it.
  assert.equal(goneBy(NHL, 2, "6:00", { ended: false, left: false }), goneBy(NHL, 2, "14:00", { ended: false, left: true }));
  assert.equal(goneBy(NBA, 3, "0:00", { ended: false, left: true }), goneBy(NBA, 3, null, { ended: true, left: true }), "its end, by its clock or by its name");
  assert.ok(goneBy(NBA, 4, "45.3", { ended: false, left: true }) > goneBy(NBA, 4, "1:02", { ended: false, left: true }));
});

test("half-time is football's and basketball's, and a hockey game's second break is a period's end like its first", () => {
  assert.equal(endedBy(NFL, play("end-of-half", 2, "0:00")), "half");
  assert.equal(endedBy(NBA, play("period-end", 2, "0.0")), "half");
  assert.equal(endedBy(NHL, play("period-end", 2, "20:00")), "end");
  assert.equal(endedBy(NBA, play("period-end", 1, "0.0")), "end");
  assert.equal(endedBy(NBA, play("three", 2, "1:00")), null);
});

// ---- the door's list ----

const now = Date.parse("2026-12-26T01:00:00Z");
const game = (id, names, { state = "in", period = 2, clock = 400, name = "STATUS_IN_PROGRESS", on = [], at = "2026-12-26T00:00Z" } = {}) => ({
  id, date: at,
  competitions: [{
    status: { period, clock, type: { name, state, completed: state === "post" } },
    competitors: names.map((n, i) => ({ homeAway: i ? "home" : "away", score: "3", team: { id: `${id}${i}`, name: n, abbreviation: n.slice(0, 3).toUpperCase(), color: "112233" } })),
    broadcasts: on,
  }],
});

test("another sport's game says whose it is, its own part of the night, and a channel only where it's on for everybody", () => {
  const [a, b] = onNow({ events: [game("1", ["Kings", "Suns"], { period: 3, on: [{ market: "national", names: ["ESPN"] }] }), game("2", ["Nets", "Heat"], { on: [{ market: "home", names: ["Sun"] }] })] }, NBA);
  assert.deepEqual([a.when, b.when], ["3rd quarter on ESPN", "2nd quarter"]);
  assert.equal(a.league, NBA);
  assert.equal(saidOf(a, a.when), "NBA, 3rd quarter on ESPN");
  assert.equal(saidOf({ ...a, league: undefined }, a.when), a.when, "football's are as they always were");
  assert.equal(gameOf(a).league, NBA);
  assert.equal(onNow({ events: [game("3", ["Oilers", "Kings"], { period: 2 })] }, NHL)[0].when, "2nd period");
  assert.equal(onNow({ events: [game("3", ["Oilers", "Kings"], { name: "STATUS_HALFTIME" })] }, NBA)[0].when, "Halftime");
});

test("nothing that hints at a score: overtime has no name on it, and with nothing left to ask it goes last", () => {
  const late = onNow({ events: [game("1", ["Oilers", "Kings"], { period: 4 }), game("2", ["Bruins", "Habs"], { period: 3, clock: 90 }), game("3", ["Wild", "Jets"], { period: 1 })] }, NHL);
  assert.deepEqual(late.map((c) => [c.event, !!c.late]), [["3", false], ["1", true], ["2", true]]);
  assert.doesNotMatch(late.map((c) => c.when).join(), /over|OT|final/i);
});

test("football leads; with none on, the others take turns; and what's next is by when", () => {
  const nba = { live: onNow({ events: ["11", "12", "13"].map((id) => game(id, ["A" + id, "B" + id])) }, NBA), next: nextOn({ events: [game("19", ["C", "D"], { state: "pre", at: "2026-12-26T03:00Z" })] }, now, NBA) };
  const nhl = { live: onNow({ events: ["21", "22"].map((id) => game(id, ["A" + id, "B" + id])) }, NHL), next: nextOn({ events: [game("29", ["C", "D"], { state: "pre", at: "2026-12-26T02:00Z" })] }, now, NHL) };
  const nfl = { live: onNow({ events: [game("1", ["Rams", "Bears"])] }), next: [] };
  const order = (l) => l.map((c) => c.event);
  assert.equal(together([nfl, nba, nhl]).live[0].event, "1");
  const others = order(together([{ live: [], next: [] }, nba, nhl]).live);
  assert.deepEqual(others.map((e) => e[0]), ["1", "2", "1", "2", "1"], "one of each at a time");
  assert.deepEqual(order(together([nfl, nba, nhl]).next), ["29", "19"]);
  const late = { ...nfl, live: nfl.live.map((c) => ({ ...c, late: true })) };
  assert.equal(together([late, nba, nhl]).live.at(-1).event, "1", "one in overtime is after everything there's still something to play in");
  assert.deepEqual(bySport(tonightOf(together([nfl, nba, nhl]), null, now)).map(([l, xs]) => [l, xs.length]), [[NFL, 1], [NBA, 4], [NHL, 3]]);
});
