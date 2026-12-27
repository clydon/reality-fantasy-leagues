/* eslint-disable @typescript-eslint/no-require-imports */
// What Play live says, on Games and on gameyourshow.com/play (src/lib/sports/play-live.ts, src/play/live-said.ts).
const { test } = require("node:test");
const assert = require("node:assert");
const jiti = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src") } });
const { soonLine, replaysLine } = jiti("../src/lib/sports/play-live.ts");
const { liveSaid } = jiti("../src/play/live-said.ts");

const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const NOW = at(27, 8);
test("the next game, by when it is", () => {
  assert.strictEqual(soonLine(at(27, 13), NOW), "Today, 1 PM");
  assert.strictEqual(soonLine(at(27, 20, 15), NOW), "Tonight, 8:15 PM");
  assert.strictEqual(soonLine(at(28, 20, 15), NOW), "Tomorrow, 8:15 PM");
  assert.strictEqual(soonLine(at(28, 13), NOW, true), "Tomorrow", "an hour that isn't set isn't said");
  assert.strictEqual(soonLine(at(31, 13), NOW), "Thursday");
  assert.strictEqual(soonLine(at(27, 0, 30) + 7 * 86_400_000, NOW), null, "the same day next week is not this one");
});
test("the party's page says the same, from its own list, and nothing of a score", () => {
  const card = (starts, mode) => ({ event: "1", mode, starts, when: "4th quarter on CBS", teams: [{ name: "A", color: "111111" }, { name: "B", color: null }] });
  assert.deepStrictEqual(liveSaid(null, NOW), { teams: null, line: null, live: false });
  assert.strictEqual(liveSaid({ live: [card(NOW, "live")], next: [] }, NOW).line, "On now");
  assert.strictEqual(liveSaid({ live: [], next: [card(at(27, 13), "next")] }, NOW).line, "Today, 1 PM");
  assert.strictEqual(liveSaid({ live: [], next: [], yet: true }, NOW).line, "Football");
  assert.strictEqual(liveSaid({ live: [], next: [] }, NOW).line, "Replays this week");
  const far = liveSaid({ live: [], next: [card(new Date(2027, 8, 9, 20).getTime(), "next")] }, NOW);
  assert.deepStrictEqual(far, { teams: null, line: "Replays till Sep 9", live: false });
  assert.strictEqual(replaysLine(null), "Replays this week");
});
