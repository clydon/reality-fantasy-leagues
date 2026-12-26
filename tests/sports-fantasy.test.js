// What a sport's game counts, in words (src/lib/sports/fantasy.ts; the user, 2026-12-25: fantasy scoring said so it's plain): "Fantasy
// points" and its kind from the game's own points, or the one thing it counts. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { countsOf, countsSaid } = jiti("../src/lib/sports/fantasy.ts");
const { defaultsFor } = jiti("../src/lib/sports/index.ts");
const { chipWord } = jiti("../src/lib/game/chip-word.ts");
const { doesLine } = jiti("../src/lib/game/does-line.ts");
const { kindOf } = jiti("../src/lib/game/spans.ts");

const usual = (sport, league) => defaultsFor(sport, league).scoring.points;
const said = (league, points) => ((c) => c && countsSaid(c))(countsOf(league, points));

test("football's three kinds by what a catch is worth, and Your own once any other number's changed", () => {
  const p = usual("football", "nfl");
  assert.equal(said("football/nfl", p), "Fantasy points, Half PPR");
  assert.equal(said("football/nfl", { ...p, REC: 1 }), "Fantasy points, PPR");
  assert.equal(said("football/nfl", { ...p, REC: 0 }), "Fantasy points, Standard");
  const { REC: _none, ...bare } = p;
  assert.equal(said("football/nfl", bare), "Fantasy points, Standard", "a catch left out is worth nothing");
  assert.equal(said("football/nfl", { ...p, REC: 0.75 }), "Fantasy points, Your own");
  assert.equal(said("football/nfl", { ...p, PTD: 6 }), "Fantasy points, Your own");
  assert.equal(said("football/college-football", p), "Fantasy points, Half PPR");
});

test("a sport with no catches has no kind until it's changed", () => {
  for (const [sport, league] of [["basketball", "nba"], ["baseball", "mlb"], ["hockey", "nhl"], ["soccer", "eng.1"]]) {
    const p = usual(sport, league);
    assert.equal(said(`${sport}/${league}`, p), "Fantasy points", league);
    const k = Object.keys(p)[0];
    assert.equal(said(`${sport}/${league}`, { ...p, [k]: p[k] + 1 }), "Fantasy points, Your own", league);
  }
});

test("a game that counts something else says that, and nothing that isn't a team sport's says fantasy", () => {
  assert.equal(said("football/nfl", { RTD: 1, RECTD: 1, RETTD: 1, FRTD: 1 }), "Only touchdowns");
  assert.equal(said("football/nfl", { RTD: 1, RECTD: 1 }), "Only touchdowns", "the Touchdown pool");
  assert.equal(said("football/nfl", { RYDS: 1, RECYDS: 1 }), "Just yards");
  assert.equal(said("football/nfl", { RECYDS: 1 }), "Only receiving yards");
  assert.equal(said("baseball/mlb", { HR: 1 }), "Only home runs");
  assert.equal(countsOf("golf/pga", usual("golf", "pga")), null);
  assert.equal(countsOf("football/nfl", {}), null);
  assert.equal(countsOf(null, usual("football", "nfl")), null, "a show's game");
});

test("the names: a chip says which kind of fantasy, an invite says fantasy points", () => {
  assert.equal(chipWord("Fantasy draft · Eagles at Jets, Week 12"), "Fantasy draft");
  assert.equal(chipWord("Fantasy football"), "Fantasy football");
  assert.equal(chipWord("Fantasy draft 2 · Eagles at Jets, Week 12"), "Fantasy draft 2");
  assert.equal(chipWord("Jordan's Fantasy draft · Eagles at Jets, Week 12"), "Jordan's draft");
  assert.equal(kindOf("Fantasy draft · Eagles at Jets, Week 12"), "Fantasy draft");
  const { spec } = defaultsFor("football", "nfl").specs.short;
  assert.match(doesLine(spec, null), /Most fantasy points wins$/);
  assert.doesNotMatch(doesLine({ ...spec, score: { by: "stats", points: { RTD: 1, RECTD: 1 } } }, null), /fantasy/);
});
