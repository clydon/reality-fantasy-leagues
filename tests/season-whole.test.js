// A season's file held against itself (scripts/season-whole.js, `library.js check`), on a season that never happened.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { heldAgainstItself } = require("../scripts/season-whole.js");

const CAST = [{ name: "Ann Moat" }, { name: "Ben Tower", goesBy: "Q" }, { name: "Cal Keep" }];
const ep = (n, went, recap, more = {}) => ({ n, recap: { headline: recap, summary: "" }, readers: [{ by: "a", answer: { castaways: CAST.map((c) => ({ name: c.name, leftTheGame: c.name in went ? "yes" : "no", exitMethod: went[c.name] ?? null, ...(more[c.name] ?? {}) })) } }] });
const file = (episodes, over = {}) => ({ made: "2001-03-01", season: { episodes: [1, 2, 3].map((number) => ({ number, airdate: `2001-01-0${number}`, type: "regular" })), rules: { blocks: { waysOut: [{ name: "Voted out", means: "out" }, { name: "Champion", means: "winner" }] } } }, cast: { from: "chat", answer: { castaways: CAST } }, episodes, ...over });
const GOOD = [ep(1, { "Cal Keep": "Voted out" }, "Cal went"), ep(2, { "Ben Tower": "Voted out" }, "Q was voted out"), ep(3, { "Ann Moat": "Champion" }, "It ended")];
// (Gone people aren't in the episodes after theirs.)
const without = (e, ...names) => ({ ...e, readers: [{ by: "a", answer: { castaways: e.readers[0].answer.castaways.filter((c) => !names.includes(c.name)) } }] });
const season = [GOOD[0], without(GOOD[1], "Cal Keep"), without(GOOD[2], "Cal Keep", "Ben Tower")];

test("a season that holds together has nothing said of it, by whatever name somebody's called", () => {
  assert.deepEqual(heldAgainstItself(file(season)), { wrong: [], odd: [] });
});

test("somebody who never leaves, and a season nobody wins", () => {
  const { wrong } = heldAgainstItself(file([season[0], ep(2, {}, "Nobody went"), ep(3, {}, "It ended")]));
  assert.deepEqual(wrong, ["2 of its 3 people never leave and aren't there at the end", "Nobody wins it"]);
  // Not over yet: nobody has to have won.
  assert.deepEqual(heldAgainstItself(file(season.slice(0, 2))).wrong, []);
});

test("somebody who'd gone, there again: wrong, but for a show with a way back", () => {
  const again = [season[0], ep(2, { "Ben Tower": "Voted out" }, "Q went", { "Cal Keep": { votedFor: "yes" } }), season[2]];
  assert.deepEqual(heldAgainstItself(file(again)).wrong, ["Episode 2: 1 who had left already do something"]);
  const back = file(again);
  back.season.rules.blocks.twists = [{ type: "comeback", who: "peopleWhoLeft" }];
  assert.deepEqual(heldAgainstItself(back).wrong, []);
});

test("a write-up that names somebody else is said, by count and never by name", () => {
  const { odd } = heldAgainstItself(file([ep(1, { "Cal Keep": "Voted out" }, "Ann went"), season[1], season[2]]));
  assert.deepEqual(odd, ["Episode 1: its write-up doesn't name 1 of the 1 its results say went"]);
});

test("a daily nobody is said to have won all season is a no nobody said", () => {
  const blocks = { waysOut: [{ name: "Voted out", means: "out" }], segments: [{ id: "daily", name: "The daily", often: "everyEpisode", decidedBy: "result" }] };
  const at = (n, won) => ep(n, {}, "Nobody went", Object.fromEntries(CAST.map((c) => [c.name, { dailyWon: "no", dailyGroupWon: won === undefined ? "unknown" : c.name === won ? "yes" : "no" }])));
  const held = (...won) => heldAgainstItself({ ...file(won.map((w, i) => at(i + 1, w))), made: "2000-01-01", season: { episodes: [{ number: 9, airdate: "2001-01-09" }], rules: { blocks } } });
  assert.deepEqual(held(null, null, null, null), { wrong: ["The daily: nobody won it in 4 of 4 episodes"], odd: [] });
  // One night in three, as Big Brother has it: worth a look and no more. Not known is no answer at all.
  assert.deepEqual(held("Ann Moat", null, null, null), { wrong: [], odd: ["The daily: nobody won it in 3 of 4 episodes"] });
  assert.deepEqual(held(undefined, undefined, undefined, undefined), { wrong: [], odd: [] });
});
