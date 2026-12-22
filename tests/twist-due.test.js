// The top scorer's twist as a due move (lane 7 part 19): whose it is, until when, and never told to someone who hasn't watched the episode
// that made it theirs (action-items.js twistItems); its reminder, a day and two hours before it closes (db/reminders.js remindTwist).
// Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const { actionItems } = require("../src/lib/game/action-items.js");
const { twistWhy } = require("../src/lib/game/move-words.js");
const { remindTwist } = require("../db/reminders.js");

const HOUR = 3600 * 1000;
const AIRS2 = Date.parse("2026-10-01T00:00:00Z"); // Ep 2, Wed Sep 30, 8 PM in New York
const TWISTS = [{ id: "double", name: "Double points", times: 2 }, { id: "half", name: "Half points", times: 0.5 }];
const spec = (more = {}) => ({ preset: "weekly-lineup", get: { by: "draft", each: 3, order: "snake", own: "exclusive" }, count: { best: 3 }, score: { by: "moments", points: null, twist: { of: TWISTS, ...more } } });

/** ann, bo and cy with three castaways each; Ep 1 in (ann's castaway won immunity), Ep 2 to come. */
function league(more) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "wikiSeason", 49);
  for (let i = 0; i < 9; i++) S.addCastaway(s, `C${i}`);
  s.players = ["ann", "bo", "cy"].map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec(more)), []);
  s.castaways.forEach((c, i) => { c.ownerIds = [["ann", "bo", "cy"][Math.floor(i / 3)]]; });
  for (let n = 1; n <= 3; n++) S.ensureEpisodeNumber(s, n, false);
  const ep = (n) => s.episodes.find((e) => e.number === n);
  ep(1).airsAt = new Date(AIRS2 - 7 * 24 * HOUR).toISOString();
  ep(2).airsAt = new Date(AIRS2).toISOString();
  ep(3).airsAt = new Date(AIRS2 + 7 * 24 * HOUR).toISOString();
  S.addScoringEvent(s, ep(1).id, "individualImmunity", s.castaways[0].id);
  S.addElimination(s, ep(1).id, s.castaways[8].id, "Voted Out");
  return s;
}
const NOW = AIRS2 - 30 * HOUR;
const twist = (s, who, seen, twists, now = NOW) => actionItems(s, who, seen, { twists, now }).find((x) => x.kind === "twist") ?? null;

test("due for its chooser alone, by when it closes, until it's chosen", () => {
  const s = league();
  assert.deepEqual(twist(s, "ann", null, []), { kind: "twist", text: "Choose episode 2's twist", href: "", episode: 2, detail: "You scored most in Ep 1", who: "you", deadline: new Date(AIRS2 - 12 * HOUR).toISOString() });
  assert.equal(twist(s, "bo", null, []), null);
  assert.equal(twist(s, "ann", null, [{ episode: 2, playerId: "ann", twist: "double", filed: false }]), null, "chosen");
  assert.ok(twist(s, "ann", null, [{ episode: 2, playerId: "bo", twist: "double", filed: false }]), "someone else's choice, from before the results were corrected, isn't hers");
  assert.equal(twist(s, "ann", null, [], AIRS2 - 11 * HOUR), null, "closed twelve hours before it airs");
  assert.equal(twist(s, "ann", null, undefined), null, "nobody read the choices: not said");
});

test("nobody who hasn't watched the episode hears that they scored most in it", () => {
  const s = league();
  assert.equal(twist(s, "ann", 0, []), null);
  assert.ok(twist(s, "ann", 1, []));
});

test("why it's theirs, by the game's own rule", () => {
  assert.equal(twist(league({ who: "bottom" }), "cy", null, []).detail, "You scored least in Ep 1");
  assert.equal(twist(league({ by: "total" }), "ann", null, []).detail, "You lead after Ep 1");
  assert.equal(twistWhy({ who: "bottom", by: "total" }, 3, "Riley"), "Riley is last after Ep 3");
  assert.equal(twistWhy({ who: "top", by: "episode" }, 5, null, true), "You tied for most in Ep 5, ahead overall");
});

test("its reminder: a day and two hours before it closes, once each, and only once they've seen the episode", async () => {
  const s = league();
  for (const e of s.episodes) delete e.airsAt;
  const season = { id: "s49", show_id: "sh", season_number: 49, slug: "survivor", schedule: { premiereDate: "2026-09-23", airTime: "20:00", airTz: "America/New_York" }, wikiAirDates: {} };
  const logged = new Set();
  let seen = 1;
  const pool = {
    async query(sql, params) {
      if (sql.includes("FROM twist_choices")) return { rows: [] };
      if (sql.includes("FROM league_memberships")) return { rows: ["ann", "bo", "cy"].map((p) => ({ user_id: `u-${p}`, player_id: p, seen_through: seen, immediate: false })) };
      if (sql.includes("FROM shows")) return { rows: [{ name: "Survivor", episode_term: null }] };
      if (sql.includes("INSERT INTO reminder_log")) {
        const key = params.join("|");
        if (logged.has(key)) return { rowCount: 0 };
        logged.add(key);
        return { rowCount: 1 };
      }
      return { rows: [] };
    },
  };
  const seasons = new Map([["survivor|49", season]]);
  const L = { id: "L1", name: "Secret Roles", state: s };
  const at = (h) => new Date(AIRS2 - h * HOUR);
  assert.equal(await remindTwist(pool, L, seasons, at(40), {}), 0, "more than a day before it closes");
  seen = 0;
  assert.equal(await remindTwist(pool, L, seasons, at(30), {}), 0, "behind: she'd learn she scored most");
  seen = 1;
  assert.equal(await remindTwist(pool, L, seasons, at(30), {}), 1);
  assert.equal(await remindTwist(pool, L, seasons, at(29), {}), 0);
  assert.equal(await remindTwist(pool, L, seasons, at(13), {}), 1);
  assert.deepEqual([...logged], ["u-ann|L1|2|24h", "u-ann|L1|2|2h"]);
  assert.equal(await remindTwist(pool, L, seasons, at(11), {}), 0, "closed");
});
