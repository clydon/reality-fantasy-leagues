// A draft that opens by its set time tells its people, once (lane 7 part 19): when it's due (state-logic.js DraftLogic.openDue), what each
// hears (src/lib/server/draft-pushes.js), and the hourly job that opens one nobody has looked at (db/reminders.js openDrafts).
// Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const { openedMessages } = require("../src/lib/server/draft-pushes.js");
const { openDrafts } = require("../db/reminders.js");

const HOUR = 3600 * 1000;
const D = S.DraftLogic;
function league({ shared = false, at = -5 * 60 * 1000 } = {}) {
  return S.migrateLeagueState({
    settings: { leagueTypeId: "classic-draft", showFormat: "survivor", ownershipMode: shared ? "shared" : "exclusive", teamSize: 2, startEpisode: 1, ...(at === null ? {} : { draftScheduledAt: new Date(Date.now() + at).toISOString() }) },
    players: ["Ann", "Bo", "Cy"].map((name) => ({ id: name.toLowerCase(), name: `${name} Lee`, color: "#000", active: true })),
    draftOrder: ["bo", "cy", "ann"],
    tribes: [],
    castaways: Array.from({ length: 6 }, (_, i) => ({ id: `c${i}`, name: `C${i}`, status: "active", tribeId: null, ownerIds: [], placementOrder: null, exitMethod: null, exitEpisodeId: null })),
    episodes: [{ id: "ep1", number: 1, events: [], scoringEvents: [], bets: [], picks: [], lineups: {} }],
  });
}

test("due once its time has come, until it's opened; never one started by hand, picked in, to come or long past", () => {
  const s = league();
  assert.equal(D.openDue(s), true);
  assert.equal(D.openByTime(s), true);
  assert.equal(s.draftStartedAt, new Date(s.settings.draftScheduledAt).toISOString(), "its first turn counts from its set time");
  assert.equal(D.openDue(s), false);
  assert.equal(D.openByTime(s), false, "once");
  assert.equal(D.openDue(league({ at: HOUR })), false, "to come");
  assert.equal(D.openDue(league({ at: null })), false, "no time set");
  assert.equal(D.openDue(league({ at: -30 * HOUR })), false, "a day gone is no news");
  const byHand = league();
  S.forceStartDraft(byHand);
  assert.equal(D.openDue(byHand), false);
  const picked = league();
  S.draftToCurrentTurn(picked, "c0");
  assert.equal(D.openDue(picked), false);
});

const L = { id: "L1", name: "Couch Cup", seasonId: "s1" };
const said = (s) => openedMessages(s, L).map((m) => [m.playerId, m.message.title, m.message.body, m.message.key]);

test("a turn-based draft: whoever's up has their turn, the rest hear who and when they come", () => {
  assert.deepEqual(said(league()), [
    ["bo", "Your turn in the draft", "Couch Cup · pick 1 of 2", "dturn:L1:1"],
    ["cy", "Couch Cup: the draft has started", "Bo picks first · you're 2nd", "dopen:L1"],
    ["ann", "Couch Cup: the draft has started", "Bo picks first · you're 3rd", "dopen:L1"],
  ]);
  assert.deepEqual(said(league({ at: HOUR })), [], "not before its time");
});

test("a draft made in secret: everyone with picks to make", () => {
  assert.deepEqual(said(league({ shared: true }))[0], ["ann", "Couch Cup: the draft is open", "Pick your 2 in secret", "dopen:L1"]);
  assert.equal(said(league({ shared: true })).length, 3);
});

test("a sport's draft for one game says what it is and its matchup, never its whole name", () => {
  const one = { ...L, name: "A draft · Pacers at Lakers, Mon, Dec 21", sport: true };
  const told = (s, l) => openedMessages(s, l).map((m) => [m.message.title, m.message.body]);
  assert.deepEqual(told(league({ shared: true }), one)[0], ["The draft is open", "Pacers at Lakers · pick your 2 in secret"]);
  assert.deepEqual(told(league(), one)[1], ["The draft has started", "Pacers at Lakers · Bo picks first · you're 2nd"]);
  assert.deepEqual(told(league(), { ...L, name: "Season league", sport: true })[1], ["Season league: the draft has started", "Bo picks first · you're 2nd"]);
});

test("the hourly job opens it under the game's lock and tells its people, once", async () => {
  const stored = { state: league() };
  const told = [];
  const query = async (sql, params) => {
    if (sql.includes("FOR UPDATE")) return { rows: [{ state: JSON.parse(JSON.stringify(stored.state)) }] };
    if (sql.startsWith("UPDATE leagues")) stored.state = JSON.parse(params[0]);
    else if (sql.includes("FROM leagues")) return { rows: stored.state.draftStartedAt ? [] : [{ id: "L1", name: "Couch Cup", state: stored.state }] };
    else if (sql.includes("FROM league_memberships")) return { rows: params[1].map((p) => ({ user_id: `u-${p}`, player_id: p })) };
    else if (sql.includes("INSERT INTO notifications")) told.push([params[0], params[4]]);
    else if (sql.includes('FROM "user"')) return { rows: params[0].map((id) => ({ user_id: id })) };
    return { rows: [] };
  };
  const pool = { query, connect: async () => ({ query, release() {} }) };
  assert.equal(await openDrafts(pool, new Date(), {}), 3);
  assert.deepEqual(told.map((t) => t[0]).sort(), ["u-ann", "u-bo", "u-cy"]);
  assert.ok(stored.state.draftStartedAt);
  assert.equal(await openDrafts(pool, new Date(), {}), 0);
});
