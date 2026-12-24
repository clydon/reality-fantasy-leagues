// One name and one time for a due move, everywhere it's said (src/lib/game/due-words.js). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { dueTitle, dueNote, sayTime } = require("../src/lib/game/due-words.js");
const { lockTime } = jiti("../src/new/clock.ts");
const { moveWords } = jiti("../src/lib/sports/game-glance.ts");

test("the move is an action; what's missing goes on the quiet line", () => {
  assert.deepEqual([dueTitle("Set your episode 6 lineup (1 empty slot)"), dueNote("Set your episode 6 lineup (1 empty slot)")], ["Set your lineup", "1 place empty"]);
  assert.deepEqual([dueTitle("Set your episode 12 lineup (2 empty slots)"), dueNote("Set your episode 12 lineup (2 empty slots)")], ["Set your lineup", "2 places empty"]);
  assert.deepEqual([dueTitle("Pick who stays"), dueNote("Pick who stays")], ["Pick who stays", null]);
  assert.deepEqual([dueTitle("Answer 1 more (3 of 4 answered)"), dueNote("Answer 1 more (3 of 4 answered)")], ["Answer 1 more", "3 of 4 answered"]);
  assert.equal(dueNote("Place your bets (100 bonus bets)"), "100 bonus bets");
  assert.deepEqual([dueTitle("Who wins? · +1"), dueTitle("Who goes home? · +3")], ["Pick who wins", "Who goes home?"], "what it's worth is the game's to say");
});

test("one question is what you do about it, and a turn in a draft is the pick: the same on a sport's row and its strip as in a push", () => {
  for (const t of ["Who wins?", "Who wins? · +3", "Who wins? (+1)"]) assert.deepEqual([dueTitle(t), moveWords(t)], ["Pick who wins", "Pick who wins"], t);
  assert.deepEqual([dueTitle("It's your turn to draft"), moveWords("It's your turn to draft")], ["Make your draft pick", "Make your draft pick"]);
  // Only the bare question: one that names what's won says more than the verb would.
  assert.equal(dueTitle("Who wins the main event? · +5"), "Who wins the main event? · +5");
});

test("the push's time and the screen's are the same words, hour by hour across the clocks going back", () => {
  const from = Date.parse("2026-10-30T12:00:00Z");
  for (let h = 0; h < 24 * 12; h += 5)
    for (const mins of [0, 30]) {
      const t = from + h * 3600_000 + mins * 60_000;
      assert.equal(sayTime(t, from), lockTime(t, from));
    }
});

test("in the reader's own zone", () => {
  const eight = Date.parse("2026-12-23T20:00:00-05:00"), now = Date.parse("2026-12-23T19:10:00-05:00");
  assert.equal(sayTime(eight, now, "America/New_York"), "8 PM tonight");
  assert.equal(sayTime(eight, now, "America/Los_Angeles"), "5 PM tonight");
  assert.equal(sayTime(eight, now, "Europe/London"), "1 AM today");
  assert.equal(sayTime(eight, now - 864e5, "America/New_York"), "Wed 8 PM");
});
