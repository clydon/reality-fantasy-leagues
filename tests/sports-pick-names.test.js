// An athlete in any list you pick from (the draft room's, a pick's, Pick a few's: src/new/stats/sport-pick.tsx rowsOf) is named as the
// Players tab names them: a surname, the roster's own where it has one, an initial first only where two in this list share it, a team
// defense by its nickname (lane 6 part 61: the draft said "Jaxson Dart"). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
globalThis.React = require("react"); // the screens' modules make elements as they load
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") }, jsx: true });
const { rowsOf } = jiti("../src/new/stats/sport-pick.tsx");

const line = (id, name, short, team) => ({ id, name, short, photo: null, tag: { name: team }, sub: "WR", team, games: 3, stats: {} });
const who = (id, name, team = null, position = "WR") => ({ id, name, team, position, photo: null });
const names = (lines, cast) => rowsOf(lines, cast).map((r) => r.short);

test("surnames, read or not; two of one surname get their initials", () => {
  const lines = [line("1", "Jaxson Dart", "Dart", "Giants"), line("2", "Amon-Ra St. Brown", "St. Brown", "Lions")];
  assert.deepEqual(names(lines, [who("a", "Jaxson Dart"), who("b", "Amon-Ra St. Brown"), who("c", "Javonte Williams", null, "RB")]), ["Dart", "St. Brown", "Williams"]);
  assert.deepEqual(names([], [who("a", "Javonte Williams"), who("b", "Kyren Williams"), who("c", "Dak Prescott")]), ["J. Williams", "K. Williams", "Prescott"]);
});

test("a defense keeps its nickname, and the whole name stays to search and to read out", () => {
  const [d, p] = rowsOf([], [who("d", "New York Giants D/ST", null, "DEF"), who("p", "Dak Prescott")]);
  assert.equal(d.short, "Giants D/ST");
  assert.equal(p.name, "Dak Prescott");
});
