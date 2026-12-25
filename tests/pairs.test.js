// Two who play as one for a while, as one tile (src/lib/game/pairs.ts): by the show's rules where they say pairs, else by nobody being in a group of more
// than two. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { arePairs, asNamed, pairedWith, pairName } = jiti("../src/lib/game/pairs.ts");
const of = (...sizes) => sizes.map((n) => ({ people: Array(n).fill("x") }));

test("pairs are pairs: three or more groups of two, and one alone whose other half has left", () => {
  assert.equal(arePairs(of(2, 2, 2)), true);
  assert.equal(arePairs(of(2, 2, 2, 1)), true);
  assert.equal(arePairs(of(2, 2, 1, 1)), false, "two of them alone and it isn't plain");
  assert.equal(arePairs(of(...Array(11).fill(2), 1, 1)), true, "a night that sent two of them home, one from each of two pairs");
  assert.equal(arePairs(of(2, 2)), false, "two tribes down to two each are tribes");
  assert.equal(arePairs(of(3, 2, 2)), false);
  assert.equal(arePairs(of()), false);
});

test("the show's rules settle it where they say", () => {
  assert.equal(arePairs(of(2, 2), "couples"), true, "a final two pairs are pairs still");
  assert.equal(arePairs(of(1, 1), "couples"), true);
  assert.equal(arePairs(of(2, 2, 2), "sides"), false, "teams of two left by going home are teams");
  assert.equal(arePairs(of(8, 8), "couples"), false, "and nobody on a team of eight is in a pair");
});

test("a pair's tile says the pair's name, somebody alone theirs", () => {
  assert.equal(pairName("Ann & Bo", ["Ann", "Bo"]), "Ann & Bo");
  assert.equal(pairName("The Twins", ["Ann", "Bo"]), "The Twins");
  assert.equal(pairName("Ann & Bo", ["Bo"]), "Bo");
});

test("a pair's faces stand as its name has them, and somebody's other half is who they're with", () => {
  const two = [{ first: "Adrienne" }, { first: "Brad" }];
  assert.deepEqual(asNamed("Brad & Adrienne", two).map((p) => p.first), ["Brad", "Adrienne"]);
  assert.deepEqual(asNamed("The Twins", two).map((p) => p.first), ["Adrienne", "Brad"], "a name of its own leaves them as they came");
  const cast = [["Ann", "1"], ["Bo", "1"], ["Cy", "2"], ["Di", "2"], ["Ed", "3"], ["Flo", null], ["Gus", "3"]].map(([name, group]) => ({ name, group }));
  assert.deepEqual([pairedWith(cast, "Ann")?.name, pairedWith(cast, "Flo"), pairedWith(cast.filter((c) => c.name !== "Bo"), "Ann")], ["Bo", null, null]);
  assert.equal(pairedWith(cast.map((c, i) => ({ ...c, group: i < 4 ? "Red" : "Blue" })), "Ann"), null, "nobody's half of a team");
});
