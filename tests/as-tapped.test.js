// A move made with no signal, drawn as yours over what the phone last had (src/lib/as-tapped.ts): only what was tapped, and only in its own game and episode.
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { tappedOf, asTapped, doneWith } = jiti("../src/lib/as-tapped.ts");

const put = (url, body, method = "PUT") => tappedOf({ kind: "pick", url, method, body });
const pool = { leagueId: "L", pick: { epId: "e6", pick: null, picks: [], available: ["a", "b"], second: { id: null, always: true } }, lineup: null, twists: { captain: null }, sheet: null };
const team = { leagueId: "L", pick: null, lineup: { epId: "e6", slots: 2, need: 2, starters: ["a", "b"], roster: ["a", "b", "c"], set: false, carried: true, locked: false }, twists: { captain: { castawayId: "a", named: "a", among: ["a", "b"], order: ["c", "b", "a"], rests: null, times: 2 } }, sheet: null };

test("what a waiting move is", () => {
  assert.deepEqual(put("/api/leagues/L/episodes/e6/picks", { playerId: "p", castawayId: "a" }), { leagueId: "L", kind: "pick", epId: "e6", ids: ["a"], second: false });
  assert.deepEqual(put("/api/leagues/L/episodes/e6/picks", { castawayIds: ["a", "b"] }).ids, ["a", "b"]);
  assert.deepEqual(put("/api/leagues/L/episodes/e6/lineups/p", { castawayIds: ["a", "c"], captainId: null }), { leagueId: "L", kind: "lineup", epId: "e6", ids: ["a", "c"], captain: null });
  assert.deepEqual(put("/api/leagues/L/episodes/e6/lineups/p", { castawayIds: ["a", "c"] }), { leagueId: "L", kind: "lineup", epId: "e6", ids: ["a", "c"] }, "a captain left out stays");
  assert.deepEqual(put("/api/leagues/L/episodes/e6/captain/p", { captainId: "b" }), { leagueId: "L", kind: "captain", epId: "e6", captain: "b" });
  assert.deepEqual(put("/api/seasons/S/answers?league=L", { answers: { q1: "a" } }, "POST"), { leagueId: "L", kind: "answers", seasonId: "S", answers: { q1: "a" } });
  assert.deepEqual(tappedOf({ kind: "pick", url: "/api/leagues/L/episodes/e6/picks/p", method: "DELETE", body: null }), { leagueId: "L", kind: "pick", epId: "e6", ids: [], second: false }, "one taken back");
  assert.equal(put("/api/leagues/L/chat", {}), null);
  assert.equal(tappedOf({ kind: "mid", url: "/api/leagues/L/episodes/e6/picks", method: "PUT", body: {} }), null, "a call has a screen of its own");
});

test("a pick is yours, in its game and its episode alone", () => {
  const t = put("/api/leagues/L/episodes/e6/picks", { castawayId: "a" });
  assert.deepEqual([asTapped(pool, t).pick.pick, asTapped(pool, t).pick.picks], ["a", ["a"]]);
  assert.equal(pool.pick.pick, null, "what the phone keeps isn't touched");
  assert.equal(asTapped({ ...pool, leagueId: "M" }, t).pick.pick, null);
  assert.equal(asTapped({ ...pool, pick: { ...pool.pick, epId: "e7" } }, t).pick.pick, null, "the week has moved on");
  assert.equal(asTapped(pool, { ...t, second: true, ids: ["b"] }).pick.second.id, "b");
});

test("a lineup is set when it's full, and there's always a captain in it", () => {
  const full = put("/api/leagues/L/episodes/e6/lineups/p", { castawayIds: ["a", "c"] });
  assert.deepEqual([asTapped(team, full).lineup.starters, asTapped(team, full).lineup.set, asTapped(team, full).lineup.carried], [["a", "c"], true, false]);
  const without = put("/api/leagues/L/episodes/e6/lineups/p", { castawayIds: ["b", "c"] });
  assert.deepEqual([asTapped(team, without).lineup.set, asTapped(team, without).twists.captain.castawayId], [true, "c"], "its captain's on the bench now: the first pick who's in it");
  assert.equal(asTapped(team, put("/api/leagues/L/episodes/e6/lineups/p", { castawayIds: ["b", "c"], captainId: "c" })).lineup.set, true);
  assert.equal(asTapped(team, put("/api/leagues/L/episodes/e6/lineups/p", { castawayIds: ["a"] })).lineup.set, false);
});

test("what's still due", () => {
  const t = put("/api/leagues/L/episodes/e6/picks", { castawayId: "a" });
  assert.equal(doneWith({ leagueId: "L", kind: "pick" }, t, null), true);
  assert.equal(doneWith({ leagueId: "L", kind: "pickup" }, t, null), false, "somebody of theirs to replace, still");
  assert.equal(doneWith({ leagueId: "M", kind: "pick" }, t, null), false);
  assert.equal(doneWith({ leagueId: "L", kind: "pick" }, { ...t, ids: [] }, null), false, "taken back");
  const q = { leagueId: "L", kind: "answers", seasonId: "S", answers: { q1: "a" }, answered: 1 };
  const g = { leagueId: "L", sheet: { of: 2, answered: 0 } };
  assert.equal(asTapped(g, q).sheet.answered, 1);
  assert.equal(doneWith({ leagueId: "L", kind: "questions" }, q, asTapped(g, q)), false, "one of two");
  assert.equal(doneWith({ leagueId: "L", kind: "questions" }, q, asTapped(g, { ...q, answered: 2 })), true);
});
