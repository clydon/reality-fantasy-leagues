const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { pickRecords } = jiti("../src/lib/sports/pick-record.ts");

const row = (userId, event, winner, answer) => ({ userId, name: userId, event, winner, answer });

test("a game counts once however many of their games asked it, a week's sheet read by its game", () => {
  assert.deepEqual(
    pickRecords([
      row("sam", "1", "A", "A"),
      row("sam", "1", "A", { 1: "A", 2: "C" }),
      row("sam", "2", "D", { 1: "A", 2: "C" }),
      row("riley", "1", "A", { 1: { answer: "A", confidence: 4 } }),
    ]),
    [
      { userId: "riley", name: "riley", right: 1, of: 1 },
      { userId: "sam", name: "sam", right: 1, of: 2 },
    ]
  );
});

test("a tie, a game with no winner said and both sides picked count for nobody", () => {
  assert.deepEqual(pickRecords([row("sam", "1", null, "A"), row("sam", "2", "C", "C"), row("sam", "2", "C", "D"), row("sam", "3", "E", { 4: "E" })]), []);
});

test("level on the share right, whoever has called more comes first", () => {
  assert.deepEqual(pickRecords([row("a", "1", "A", "A"), row("b", "1", "A", "A"), row("b", "2", "C", "C")]).map((x) => x.userId), ["b", "a"]);
});
