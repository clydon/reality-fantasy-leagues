// What the watch along offers somebody who isn't at a game's end, and says of where it is live (note 1208; src/lib/sports/offered.ts): the same whatever was played, so
// nothing tells a game that went to overtime, or to the eleventh, or one the home team won without batting in the ninth.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const L = jiti("../src/lib/sports/index.ts");
const O = jiti("../src/lib/sports/offered.ts");
const { extras } = require("../scripts/dev-test/longer-game");

const file = (f) => require(`./fixtures/espn/${f}.json`);
const game = (Sport, league, summary) => {
  const sport = new Sport(league);
  return { plays: sport.timeline(summary), reg: sport.periods.regulation };
};
const t = (p) => Date.parse(p.at);
const real = (g) => g.plays.filter((p) => !p.final && p.at);
const first = (g, period, half) => t(real(g).find((p) => p.period === period && (!half || p.half === half)));
const last = (g, period, half) => t(real(g).filter((p) => p.period === period && (!half || p.half === half)).at(-1));
const say = (hs) => hs.map((h) => `${h.half[0]}${h.inning}`).join(" ");

const NFL = game(L.Football, "nfl", file("nfl-401872958"));
const OT = game(L.Football, "nfl", file("nfl-401873031"));
const NHL_SO = game(L.Hockey, "nhl", file("nhl-401892547"));
const NBA = game(L.Basketball, "nba", file("nba-401909093"));
const MLB = game(L.Baseball, "mlb", file("mlb-401907924"));
const ELEVEN = game(L.Baseball, "mlb", extras(file("mlb-401907924"), 11));

test("the recordings are what these are about", () => {
  assert.equal(Math.max(...NFL.plays.map((p) => p.period)), 4);
  assert.equal(Math.max(...OT.plays.map((p) => p.period)), 5);
  assert.ok(Math.max(...NHL_SO.plays.map((p) => p.period)) > 3);
  assert.ok(!MLB.plays.some((p) => p.period === 9 && p.half === "bottom"), "won without a bottom of the ninth");
  assert.equal(Math.max(...ELEVEN.plays.map((p) => p.period)), 11);
});

test("before the start, the regular periods, whatever was played", () => {
  for (const [g, n] of [[NFL, 4], [OT, 4], [NHL_SO, 3], [NBA, 4], [MLB, 9], [ELEVEN, 9]]) assert.equal(O.periodsOffered(g.plays, g.reg, null), n);
});

test("on the way through one that went to overtime, the same as one that didn't, until the fourth is over where they are", () => {
  for (const g of [NFL, OT]) for (const q of [1, 2, 3, 4]) assert.equal(O.periodsOffered(g.plays, g.reg, first(g, q) + 60_000), 4);
  assert.equal(O.periodsOffered(NFL.plays, NFL.reg, last(NFL, 4) + 60_000), 4);
  assert.equal(O.periodsOffered(OT.plays, OT.reg, last(OT, 4)), 5, "the fourth over, and level: they know");
  assert.equal(O.periodsOffered(OT.plays, OT.reg, first(OT, 5) + 60_000), 5);
  assert.equal(O.periodsOffered(NHL_SO.plays, NHL_SO.reg, first(NHL_SO, 3)), 3);
});

test("a period that never was isn't told apart once the game's over, and one still to come is", () => {
  const short = MLB.plays.filter((p) => p.period < 7);
  assert.equal(O.canPick(short, 8, true), true);
  assert.equal(O.canPick(short, 8, false), false);
  assert.equal(O.canPick(short, 3, false), true);
});

test("the half-innings are the same for one that's over in nine, without a bottom of the ninth, or in eleven", () => {
  const all = Array.from({ length: 9 }, (_, i) => `t${i + 1} b${i + 1}`).join(" ");
  for (const g of [MLB, ELEVEN]) {
    assert.equal(say(O.halvesOffered(g.plays, g.reg, null, true)), all);
    assert.equal(say(O.halvesOffered(g.plays, g.reg, first(g, 2, "top"), true)), all);
    assert.equal(say(O.halvesOffered(g.plays, g.reg, first(g, 9, "top"), true)), all);
  }
  // Theirs is over, and there's another: then they know.
  assert.equal(say(O.halvesOffered(ELEVEN.plays, ELEVEN.reg, first(ELEVEN, 9, "bottom"), true)), all);
  assert.equal(say(O.halvesOffered(ELEVEN.plays, ELEVEN.reg, last(ELEVEN, 9, "bottom"), true)), `${all} t10`);
  assert.equal(say(O.halvesOffered(ELEVEN.plays, ELEVEN.reg, first(ELEVEN, 10, "bottom"), true)), `${all} t10 b10`);
  assert.equal(say(O.halvesOffered(ELEVEN.plays, ELEVEN.reg, Infinity, false)), `${all} t10 b10 t11 b11`, "live, all there's been");
});

test("one that's on has the ones begun, and no more than nine innings of them", () => {
  const upTo = (g, at) => g.plays.filter((p) => !p.final && t(p) <= at);
  assert.equal(say(O.halvesOffered(upTo(MLB, first(MLB, 3, "bottom")), 9, first(MLB, 1, "top"), false)), "t1 b1 t2 b2 t3 b3");
  assert.ok(!/10/.test(say(O.halvesOffered(upTo(ELEVEN, first(ELEVEN, 10, "bottom")), 9, first(ELEVEN, 2, "top"), false))));
});

test("the next half-inning's first pitch is offered as they watch, and from the top of the ninth only once theirs is over", () => {
  const next = (g, at) => say([O.halfAfter(g.plays, g.reg, at)].filter(Boolean));
  for (const g of [MLB, ELEVEN]) {
    assert.equal(next(g, first(g, 4, "top") + 1000), "b4");
    assert.equal(next(g, first(g, 8, "bottom") + 1000), "t9");
    assert.equal(next(g, first(g, 9, "top") + 1000), "", "the bottom of it or not, nothing's said");
  }
  assert.equal(next(MLB, last(MLB, 9, "top")), "");
  assert.equal(next(ELEVEN, last(ELEVEN, 9, "top")), "b9");
  assert.equal(next(ELEVEN, first(ELEVEN, 9, "bottom") + 1000), "");
  assert.equal(next(ELEVEN, last(ELEVEN, 9, "bottom")), "t10");
  assert.equal(next(ELEVEN, last(ELEVEN, 11, "bottom")), "");
});

test("where it is live isn't said once being there is how it's gone", () => {
  const live = (g, at) => O.newestSaid(g.plays.filter((p) => !p.final && t(p) <= at), g.reg);
  assert.equal(live(OT, last(OT, 3)).period, 3);
  assert.equal(live(OT, last(OT, 4)), null, "from the last one on, or saying nothing would be the news");
  assert.equal(live(OT, first(OT, 5)), null);
  assert.equal(live(ELEVEN, first(ELEVEN, 8, "bottom")).period, 8);
  assert.equal(live(ELEVEN, first(ELEVEN, 9, "top")), null);
  assert.equal(live(ELEVEN, first(ELEVEN, 10, "top")), null);
});
