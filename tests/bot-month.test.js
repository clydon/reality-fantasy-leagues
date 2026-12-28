// The last of the bot's allowance (src/lib/server/bot-month.ts): what its /health says is used, and from when what's left is for people who are waiting. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { allowanceOf } = jiti("../src/lib/server/ask-bot.ts");
const { isSaving, SAVE_FROM } = jiti("../src/lib/server/bot-month.ts");

const NOW = Date.parse("2026-12-28T00:00:00Z");
const [LATER, GONE] = ["2027-01-01T01:02:00Z", "2026-12-27T20:00:00Z"];
const w = (used_percent, resets_at = LATER) => ({ used_percent, resets_at });

test("what's used is the fullest window that hasn't started again since; none said, none known", () => {
  const of = (codex) => allowanceOf({ codex }, NOW);
  assert.deepEqual(of({ five_hour: w(90) }), { used: 90, resetsAt: LATER });
  assert.deepEqual(of({ five_hour: w(12), week: w(61) }), { used: 61, resetsAt: LATER });
  assert.deepEqual(of({ five_hour: w(99, GONE), week: w(8) }), { used: 8, resetsAt: LATER });
  assert.equal(of({ five_hour: w(99, GONE) }), null);
  assert.equal(of({ five_hour: { used_percent: null } }), null);
  assert.equal(allowanceOf(undefined, NOW), null);
});

test("what's left is kept from 88 in a hundred till it starts again, and never on no word of it", () => {
  const is = (used, resetsAt = LATER) => isSaving({ used, resetsAt }, NOW);
  assert.deepEqual([is(SAVE_FROM - 1), is(SAVE_FROM), is(100), is(100, GONE), is(95, null), isSaving(null, NOW)], [false, true, true, false, true, false]);
});

test("the clock asks nothing that can wait while it's kept: each of its turns is held, or told since when", () => {
  const route = fs.readFileSync(path.join(__dirname, "..", "src", "app", "api", "cron", "bot-research", "route.ts"), "utf8");
  const post = route.slice(route.indexOf("export const POST"));
  for (const what of ["catchup", "names", "hour", "fun"]) assert.match(post, new RegExp(`const ${what} = !all \\|\\|`), what);
  for (const [run, by] of [["runNext", "held: may.held"], ["runDueFill", "added: may.since"], ["runDueRecaps", "since: may.since"], ["runDueLookUp", "since: may.since"]]) assert.ok(post.slice(post.indexOf(`${run}(`)).split("\n")[0].includes(by), run);
});
