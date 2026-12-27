// The lobby's trivia as each phone has it (src/play/room/trivia.ts): how the two compare once it's answered, and what a public lobby's computers say.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { botsSay, comparedOf, inBy, poolOf, written } = jiti("../src/play/room/trivia.ts");

const man = (id, displayName, stats, games) => ({ athlete: { id, displayName }, statistics: [{ name: "all", stats: Object.entries(stats).map(([name, value]) => ({ name, value })) }, { name: "general", stats: [{ name: "gamesPlayed", value: games }] }] });
const page = (table, ...leaders) => ({ results: [{ name: table, leaders }] });

test("what was asked comes first, then what goes with it: as ESPN has it, and nothing it hasn't", () => {
  const pool = poolOf([page("receiving", man("1", "Al Stone", { receptions: 43, receivingYards: 1310, receivingTouchdowns: 0, receivingYardsAfterCatch: 300 }, 13)), page("receiving", man("2", "Ty Quill", { receptions: 66, receivingYards: 889, receivingTouchdowns: 0 }, 14))]);
  const rows = comparedOf("receptions:1:2", pool);
  assert.deepEqual(rows.map((r) => [r.name, ...r.n, r.better]), [["catches", "43", "66", 1], ["receiving yards", "1,310", "889", 0], ["yards a game", "100.8", "63.5", 0]]);
  assert.equal(comparedOf("receivingYards:1:2", pool)[0].name, "receiving yards");
  assert.deepEqual(comparedOf("receptions:1:9", pool), []);
});

test("half a sack's half a sack, in the answer and beside it", () => {
  const pool = poolOf([page("defensive", man("1", "Al Stone", { sacks: 7.5, totalTackles: 40 }, 13)), page("defensive", man("2", "Ty Quill", { sacks: 10, totalTackles: 40 }, 14))]);
  assert.deepEqual(written("sacks:1:2", pool).answers.map((a) => a.n), ["7.5", "10"]);
  assert.deepEqual(comparedOf("sacks:1:2", pool).map((r) => [...r.n, r.better]), [["7.5", "10", 1], ["40", "40", null]]);
});

test("a lobby's computers: the same on every phone, spread over the question, and all in as it shuts", () => {
  const seats = ["seat:0", "seat:1", "seat:2", "seat:3"];
  const said = botsSay("receptions:1:2", seats, 1);
  assert.deepEqual(said, botsSay("receptions:1:2", seats, 1));
  const at = said.map((x) => x[2]).sort((a, b) => a - b);
  assert.ok(at[0] >= 2_600 && at[3] <= 18_600 && at[3] - at[0] > 6_000, at.join());
  assert.ok(inBy(said, 4_000).every((x) => x[2] >= 0 && x[2] <= 4_000));
  assert.deepEqual(inBy(said, 24_000), said);
});
