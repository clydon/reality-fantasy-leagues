/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
"use strict";
// Your games on the Games page, in the order they want you (src/lib/game/your-row.ts): what needs you, what's on, then by when each next does; one card a matchup.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createJiti } = require("jiti");
const { yourGames } = createJiti(__filename)("../src/lib/game/your-row.ts");

const now = new Date(2026, 11, 24, 18, 0).getTime();
const HOUR = 3_600_000;
const at = (h) => new Date(now + h * HOUR).toISOString();
const show = (id, o = {}) => ({ leagueId: id, seasonId: "s51", what: "Survivor 51", next: null, ...o });
const game = (id, what = "Texans at Eagles") => ({ leagueId: id, seasonId: "nfl", what });
const on = (id, event, h, o = {}) => ({ leagueId: id, league: "football/nfl", live: [], next: h > 0 ? at(h) : null, ended: h <= 0, event, at: at(h), ...o });
const row = (o) => yourGames({ shows: [], sports: [], times: [], due: [], now, ...o });
const keys = (r) => r.map((x) => x.key);

test("one matchup is one card, however many games are on it", () => {
  for (const n of [1, 3, 12]) {
    const ids = Array.from({ length: n }, (_, i) => `g${i}`);
    const r = row({ sports: ids.map((x) => game(x)), times: ids.map((x) => on(x, "tex-phi", 2.25)) });
    assert.equal(r.length, 1);
    assert.deepEqual([r[0].kind, r[0].what, r[0].games.length, r[0].at], ["matchup", "Texans at Eagles", n, at(2.25)]);
  }
});

test("what needs you by when it closes, then what's on, then by when each next wants you, a show's and a sport's alike", () => {
  const sports = [game("a"), game("b", "Bills at Jets"), game("c", "Rams at Bears")];
  const times = [on("a", "e1", 2.25), on("b", "e2", -1, { live: ["e2"], ended: false }), on("c", "e3", 26)];
  const due = [{ leagueId: "s1", text: "Set your lineup", deadline: at(20) }, { leagueId: "c", text: "Pick", deadline: at(2) }];
  const shows = [show("s1", { next: at(20) }), show("s2", { next: at(60) }), show("s3", { next: at(5) }), show("s4", { next: at(1), behind: true })];
  assert.deepEqual(keys(row({ shows, sports, times, due })), ["e3", "s1", "e2", "e1", "s3", "s2", "s4"]);
  // Two on at once: the later start leads.
  assert.deepEqual(keys(row({ sports: [sports[1], sports[0]], times: [times[1], on("a", "e1", -0.2)] })), ["e1", "e2"]);
  // A show that's on is on, as a sport is.
  assert.deepEqual(keys(row({ shows: [show("s2", { next: at(3) }), show("s1", { next: at(-0.5), on: true })] })), ["s1", "s2"]);
  // A move with no time on it is waiting now.
  assert.deepEqual(keys(row({ shows: [show("s1"), show("s2")], due: [{ leagueId: "s1", text: "x", deadline: at(1) }, { leagueId: "s2", text: "y", deadline: null }] })), ["s2", "s1"]);
});

test("a finished one isn't here, unless it still needs you", () => {
  assert.deepEqual(row({ sports: [game("a")], times: [on("a", "e1", -5)] }), []);
  assert.deepEqual(keys(row({ sports: [game("a")], times: [on("a", "e1", -20)], due: [{ leagueId: "a", text: "Pick", deadline: null }] })), ["e1"]);
  const week = { leagueId: "w", league: "football/nfl", live: [], next: null, ended: true, event: null };
  assert.deepEqual(row({ sports: [game("w", "Week 16")], times: [week] }), []);
  assert.deepEqual(keys(row({ sports: [game("w", "Week 16")], times: [{ ...week, ended: false, next: at(80) }] })), ["w"]);
});

test("never told by its card going that a game's over: as it's played and once it's final it's the same, and it goes by the clock", () => {
  const one = (h, o) => keys(row({ shows: [show("s1")], sports: [game("a")], times: [on("a", "e1", h, o)] }));
  const week = (h, o) => keys(row({ shows: [show("s1")], sports: [game("w", "Week 16")], times: [{ leagueId: "w", league: "football/nfl", live: [], next: null, ended: true, event: null, last: at(h), ...o }] }));
  for (const h of [-0.5, -3, -4]) {
    assert.deepEqual([one(h), one(h, { live: ["e1"], ended: false })], [["e1", "s1"], ["e1", "s1"]], `begun ${-h} hours ago`);
    assert.deepEqual([week(h), week(h, { live: ["e9"], ended: false })], [["w", "s1"], ["w", "s1"]], `begun ${-h} hours ago`);
  }
  assert.deepEqual([one(-5), one(-5, { live: ["e1"], ended: false }), week(-5)], [["s1"], ["s1"], ["s1"]]);
});
