// A game's table at your own moment on one of its games (src/lib/sports/moment-table.ts; lane 6 part 33, the NFL live test's bug 3):
// what this game put in each total comes back out until your clock reaches its final; before it's settled the server's table stands.
// No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { tableAtMoment } = jiti("../src/lib/sports/moment-table.ts");

const rows = [
  { playerId: "ann", name: "Ann", total: 5 },
  { playerId: "bo", name: "Bo", total: 4 },
  { playerId: "cy", name: "Cy", total: 3 },
];
const brief = (t) => t.map((r) => `${r.rank} ${r.playerId} ${r.total}`);

test("settled live, behind on your clock: the game's points come back out, places from what's left", () => {
  // Bo and Cy picked the winner (1 point each); Ann didn't. Live, Ann leads by one; at your moment, before the final, Ann by two.
  const counted = { ann: 0, bo: 1, cy: 1 };
  assert.deepEqual(brief(tableAtMoment(rows, counted, false)), ["1 ann 5", "2 bo 3", "3 cy 2"]);
  // Your clock reaches the final: the server's table, as live has it.
  assert.deepEqual(brief(tableAtMoment(rows, counted, true)), ["1 ann 5", "2 bo 4", "3 cy 3"]);
});

test("nothing counted yet (the game's question isn't settled live): the server's table is your moment's", () => {
  assert.deepEqual(brief(tableAtMoment(rows, null, false)), ["1 ann 5", "2 bo 4", "3 cy 3"]);
});

test("level people share a place; a seat the game didn't count keeps its total; tenths kept as the table's", () => {
  const t = tableAtMoment([...rows, { playerId: "di", name: "Di", total: 2.5 }], { ann: 2, bo: 1, di: 0.3 }, false);
  assert.deepEqual(brief(t), ["T1 ann 3", "T1 bo 3", "T1 cy 3", "4 di 2.2"]);
  assert.deepEqual(t.map((r) => r.place), [1, 1, 1, 4]);
  assert.equal(t[0].name, "Ann", "each row keeps its own fields");
});

test("the bell's hold (behindAt): your clock short of the final holds it; past it, live, or no clock of yours, it's told", () => {
  const { behindAt } = jiti("../src/lib/sports/moment-table.ts");
  const now = 10_000_000;
  const final = now - 30 * 60_000;
  // A quarter behind and running: your moment is 45 minutes ago, the final 30 minutes ago.
  assert.equal(behindAt({ mode: "synced", at: now - 60 * 60_000, wall: now - 15 * 60_000, running: true }, null, final, now), true);
  // Paused an hour back: still short. Running from 40 minutes back with 5 to make up: past it.
  assert.equal(behindAt({ mode: "synced", at: now - 60 * 60_000, wall: now - 15 * 60_000, running: false }, null, final, now), true);
  assert.equal(behindAt({ mode: "synced", at: now - 45 * 60_000, wall: now - 40 * 60_000, running: true }, null, final, now), false);
  // Live, or nothing kept: told.
  assert.equal(behindAt({ mode: "live" }, null, final, now), false);
  assert.equal(behindAt(null, null, final, now), false);
  // No clock kept but a place left on your own clock: its moment, running on.
  assert.equal(behindAt(null, { mode: "synced", moment: now - 50 * 60_000, wall: now - 10 * 60_000, running: true }, final, now), true);
  // A game not final yet: behind while the clock's yours.
  assert.equal(behindAt({ mode: "synced", at: now - 60_000, wall: now, running: true }, null, null, now), true);
});

test("a one-game game's share at your moment (if it ended now) goes in where it isn't counted for you yet; counted at your final", () => {
  // Nothing counted live yet; at your moment Bo's and Cy's side leads (1 point each if it ended now).
  assert.deepEqual(brief(tableAtMoment(rows, null, false, { bo: 1, cy: 1 })), ["T1 ann 5", "T1 bo 5", "3 cy 4"]);
  // Counted live (Ann's side won), behind on your clock with Bo's side ahead: live's taken out, your moment's put in.
  assert.deepEqual(brief(tableAtMoment(rows, { ann: 1 }, false, { bo: 1 })), ["1 bo 5", "2 ann 4", "3 cy 3"]);
  // At your final: what's counted stands, the share's not added again.
  assert.deepEqual(brief(tableAtMoment(rows, { ann: 1 }, true, { ann: 1 })), ["1 ann 5", "2 bo 4", "3 cy 3"]);
});

test("Squares' pay held for your own clock: kept till the next period's first play shows on your clock, new from then (lane 6 part 34)", () => {
  const { periodEndAt, shownAt } = jiti("../src/lib/sports/moment-table.ts");
  const t0 = Date.parse("2026-12-21T01:00:00Z");
  const iso = (min) => new Date(t0 + min * 60_000).toISOString();
  const plays = [
    { at: iso(0), period: 1 },
    { at: iso(40), period: 1 },
    { at: iso(44), period: 2 },
    { at: iso(95), period: 2 },
    { at: iso(120), period: 3 },
    { at: null, period: 4 },
    { at: iso(200), period: 4, final: true },
  ];
  // The 1st quarter's end shows at the 2nd's first play; the half's (period 2) at the 3rd's; one not begun yet, none.
  assert.equal(periodEndAt(plays, 1), t0 + 44 * 60_000);
  assert.equal(periodEndAt(plays, 2), t0 + 120 * 60_000);
  assert.equal(periodEndAt(plays, 4), null, "the final's correction is no period's start");
  assert.equal(periodEndAt([...plays].reverse(), 1), t0 + 44 * 60_000, "in any order");
  const until = { event: "e1", at: t0 + 44 * 60_000 };
  const kept = t0 + 50 * 60_000;
  // Your clock running 30 minutes behind: at the 1st quarter's 26th minute now, so the pay waits.
  const behind = (moment, wall, at) => ({ moment, reached: (m) => wall + (m - at) });
  assert.equal(shownAt(kept, until, behind(t0 + 26 * 60_000, kept, t0 + 20 * 60_000)), null);
  // Past it: shown from when your clock got there (a running clock: kept at wall 50 at moment 20, reached 44 at wall 74).
  assert.equal(shownAt(kept, until, behind(t0 + 50 * 60_000, kept, t0 + 20 * 60_000)), t0 + 74 * 60_000);
  // Never before it was kept; live or no place (no moment of yours), or no hold: when it was kept.
  assert.equal(shownAt(kept, until, behind(t0 + 60 * 60_000, t0, t0)), kept);
  assert.equal(shownAt(kept, until, undefined), kept);
  assert.equal(shownAt(kept, null, behind(0, 0, 0)), kept);
});
