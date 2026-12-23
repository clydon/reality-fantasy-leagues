"use strict";
// Games' row of your games (src/lib/game/your-row.ts): a sport's games on one matchup are one card, and tonight's come first.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createJiti } = require("jiti");
const { yourRow } = createJiti(__filename)("../src/lib/game/your-row.ts");

const now = new Date(2026, 11, 24, 18, 0).getTime();
const HOUR = 3_600_000;
const at = (h) => new Date(now + h * HOUR).toISOString();
const show = (id) => ({ leagueId: id, seasonId: "s51", what: "Survivor 51" });
const game = (id, what = "Texans at Eagles") => ({ leagueId: id, seasonId: "nfl", what });
const on = (id, event, h, o = {}) => ({ leagueId: id, league: "football/nfl", live: [], next: h > 0 ? at(h) : null, ended: h <= 0, event, at: at(h), ...o });
const row = (o) => yourRow({ shows: [], sports: [], times: [], due: [], now, ...o });
const keys = (r) => r.map((x) => x.key);

test("one matchup is one card, however many games are on it", () => {
  for (const n of [1, 3, 12]) {
    const ids = Array.from({ length: n }, (_, i) => `g${i}`);
    const r = row({ sports: ids.map((x) => game(x)), times: ids.map((x) => on(x, "tex-phi", 2.25)) });
    assert.equal(r.length, 1);
    assert.deepEqual([r[0].kind, r[0].what, r[0].games.length, r[0].at], ["matchup", "Texans at Eagles", n, at(2.25)]);
  }
});

test("tonight first: what's on, then what closes or starts soonest, a show's and a sport's alike, then what's just over", () => {
  const sports = [game("a"), game("b", "Bills at Jets"), game("c", "Rams at Bears"), game("d", "Lions at Colts")];
  const times = [on("a", "e1", 2.25), on("b", "e2", -1, { live: ["e2"], ended: false }), on("c", "e3", 26), on("d", "e4", -5)];
  const due = [{ leagueId: "s1", text: "Set your lineup", deadline: at(2) }];
  assert.deepEqual(keys(row({ shows: [show("s1"), show("s2")], sports, times, due })), ["e2", "s1", "e1", "e4", "e3", "s2"]);
  // Two on at once: the later start leads.
  assert.deepEqual(keys(row({ sports: [sports[1], sports[0]], times: [times[1], on("a", "e1", -0.2)] })), ["e1", "e2"]);
  // A move with no time on it is waiting now.
  assert.deepEqual(keys(row({ shows: [show("s1")], sports: [sports[0]], times: [times[0]], due: [{ ...due[0], deadline: null }] })), ["s1", "e1"]);
});

test("a matchup over since yesterday leaves the row, unless it still needs you; ones further off are the next three", () => {
  assert.deepEqual(row({ sports: [game("a")], times: [on("a", "e1", -20)] }), []);
  assert.deepEqual(keys(row({ sports: [game("a")], times: [on("a", "e1", -20)], due: [{ leagueId: "a", text: "Pick", deadline: null }] })), ["e1"]);
  const far = [4, 2, 6, 3, 5].map((d) => ({ g: game(`g${d}`, `Week ${d}`), t: on(`g${d}`, `e${d}`, d * 24) }));
  assert.deepEqual(keys(row({ shows: [show("s1")], sports: far.map((x) => x.g), times: far.map((x) => x.t) })), ["s1", "e2", "e3", "e4"]);
});

test("a longer game is its own card: by tonight's while its week is on, with your shows otherwise, gone once it's over", () => {
  const t = { leagueId: "w", league: "football/nfl", live: [], next: at(2.25), ended: false, event: null };
  assert.deepEqual(keys(row({ shows: [show("s1")], sports: [game("w", "Week 16")], times: [t] })), ["w", "s1"]);
  assert.deepEqual(keys(row({ shows: [show("s1")], sports: [game("w", "Week 16")], times: [{ ...t, next: at(80) }] })), ["w", "s1"]);
  assert.deepEqual(row({ sports: [game("w", "Week 16")], times: [{ ...t, next: null, ended: true }] }), []);
});

test("a week's picks card says nothing of its last game's end: the same place as it's played and once it's final, gone by the next day", () => {
  const t = (h, o) => ({ leagueId: "w", league: "football/nfl", live: [], next: null, ended: true, event: null, last: at(h), ...o });
  const over = (h) => keys(row({ shows: [show("s1")], sports: [game("w", "Week 16")], times: [t(h)] }));
  const playing = (h) => keys(row({ shows: [show("s1")], sports: [game("w", "Week 16")], times: [t(h, { live: ["e9"], ended: false })] }));
  for (const h of [-0.5, -3, -4]) assert.deepEqual([over(h), playing(h)], [["w", "s1"], ["w", "s1"]], `begun ${-h} hours ago`);
  // The morning after a late one, with your other games; then it's on the whole list.
  assert.deepEqual(over(-12), ["w", "s1"]);
  assert.deepEqual(over(-20), ["s1"]);
});
