// Who has whom in a league (src/lib/sports/roster-book.ts), for the league's Players tab: by the athlete, whatever game or season he's drafted in, each
// person once, you first; a computer player's team is nobody's. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { rosterBook } = jiti("../src/lib/sports/roster-book.ts");

test("an athlete's holders across the couch's games, by the provider's id", () => {
  const season = { name: "Season league", seats: [{ playerId: "p1", id: "ann", name: "Ann" }, { playerId: "p2", id: "bo", name: "Bo" }], people: [{ castId: "c1", owners: ["p1"] }, { castId: "c2", owners: ["p2", "bot"] }] };
  // The same athletes in another season's list, one of them on both people's teams there.
  const night = { name: "A draft", seats: [{ playerId: "q1", id: "ann", name: "Ann" }, { playerId: "q2", id: "bo", name: "Bo" }], people: [{ castId: "d1", owners: ["q2", "q1"] }, { castId: "gone", owners: ["q1"] }] };
  const ids = new Map([["c1", "100"], ["c2", "200"], ["d1", "100"]]);
  const b = rosterBook([season, night], ids, [{ athlete: "200", code: "Q", status: "Questionable" }, { athlete: "300", code: null, status: null }], "bo");
  assert.deepEqual(b.have["100"].map((h) => [h.name, h.you]), [["Bo", true], ["Ann", false]]);
  assert.deepEqual(b.have["200"].map((h) => h.name), ["Bo"]);
  // Which of their games he's theirs in, each person once.
  assert.deepEqual(b.have["100"].map((h) => h.games), [["A draft"], ["Season league", "A draft"]]);
  assert.deepEqual(Object.keys(b.have).sort(), ["100", "200"]);
  assert.deepEqual(b.hurt, { 200: { code: "Q", status: "Questionable" } });
});
