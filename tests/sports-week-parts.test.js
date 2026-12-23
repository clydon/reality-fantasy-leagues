// A week of games in two parts (src/lib/sports/week-parts.ts; BACKLOG 475): the schedule carries nothing a result could be read
// from, the results are only the asked games', and laying results over a schedule gives the week as it was. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { scheduleOnly, resultsOf, withResults } = jiti("../src/lib/sports/week-parts.ts");

const side = (id, o = {}) => ({ id, name: `Team ${id}`, short: id, abbreviation: id, color: "123456", home: id === "b", score: null, winner: null, record: "6-2", ...o });
const game = (id, o = {}) => ({ id, league: "football/nfl", leagueName: "NFL", at: "2026-11-22T18:00:00Z", state: "pre", final: false, called: null, note: null, sides: [side("a"), side("b")], network: "FOX", line: "B by 3", clock: null, tbd: false, ...o });
const week = () => ({
  down: [],
  days: [
    { day: "2026-11-22", games: [
      game("live", { state: "in", line: null, clock: { period: 2, display: "4:10", detail: null, half: false }, sides: [side("a", { score: "7", by: [0, 7] }), side("b", { score: "24", by: [21, 3] })] }),
      game("final", { state: "post", final: true, line: null, note: "Series tied 1-1", sides: [side("c", { score: "31", winner: false, record: "5-4" }), side("d", { score: "35", winner: true, record: "7-2" })] }),
      game("soon"),
      game("off", { state: "post", called: "postponed" }),
      game("stopped", { state: "in", called: "suspended" }),
    ] },
  ],
});

test("the schedule says who plays and when, and nothing a result could be read from", () => {
  const s = scheduleOnly(week());
  const text = JSON.stringify(s);
  for (const g of s.days[0].games) {
    assert.equal(g.state, "pre");
    assert.equal(g.final, false);
    assert.equal(g.clock, null);
    assert.equal(g.note, null);
    for (const x of g.sides) assert.deepEqual([x.score, x.winner, x.record], [null, null, null]);
    // Who a side is and nothing more, whatever a week's read comes to carry (its points by period: lane 6 part 60).
    for (const x of g.sides) assert.deepEqual(Object.keys(x).filter((k) => x[k] !== null).sort(), ["abbreviation", "color", "home", "id", "name", "short"]);
  }
  // No score, record or series note anywhere in what's sent.
  for (const told of ['"24"', '"35"', '"31"', "6-2", "7-2", "5-4", "Series tied", "4:10"]) assert.equal(text.includes(told), false, told);
  // Who plays, when, where to watch, and a game called off (never one suspended: that's a game's state) stay.
  const [live, , soon, off, stopped] = s.days[0].games;
  assert.deepEqual([live.id, live.at, live.network, live.sides.map((x) => x.short)], ["live", "2026-11-22T18:00:00Z", "FOX", ["a", "b"]]);
  assert.equal(soon.line, "B by 3");
  assert.equal(off.called, "postponed");
  assert.equal(stopped.called, null);
  // The week read isn't changed by it.
  assert.equal(week().days[0].games[0].sides[1].score, "24");
});

test("the results are the asked games' alone", () => {
  const r = resultsOf(week(), new Set(["final", "nope"]));
  assert.deepEqual(r.map((x) => x.id), ["final"]);
  assert.deepEqual(r[0].sides, [{ id: "c", score: "31", winner: false, record: "5-4" }, { id: "d", score: "35", winner: true, record: "7-2" }]);
  assert.equal(JSON.stringify(r).includes('"24"'), false, "a game not asked for says nothing");
  assert.deepEqual(resultsOf(week(), new Set(["live"]))[0].sides[1].by, [21, 3], "its points by period come with its score");
  assert.deepEqual(resultsOf(week(), new Set()), []);
});

test("results laid over a schedule give those games as the week had them; the rest stay as before they start", () => {
  const w = week();
  const sched = scheduleOnly(w).days[0].games;
  const merged = withResults(sched, new Map(resultsOf(w, new Set(["live", "final"])).map((r) => [r.id, r])));
  const strip = (g) => ({ ...g, note: null, line: null });
  assert.deepEqual(strip(merged[0]), strip(w.days[0].games[0]));
  assert.deepEqual(strip(merged[1]), strip(w.days[0].games[1]));
  assert.equal(merged[2].state, "pre");
  assert.equal(merged[2].sides[0].record, null);
  assert.equal(merged[2], sched[2], "a game with no result is the schedule's own");
});
