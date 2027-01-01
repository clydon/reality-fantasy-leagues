// A lineup game's captain is never a move of its own: there's always one (BACKLOG 1186; tests/captain.test.js), so a full lineup is set. And the next episode that counts more, in words.
// Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const { actionItems } = require("../src/lib/game/action-items.js");
const M = jiti("../src/lib/game/modules.ts");

function league(score = {}) {
  const s = S.createLeagueState ? S.createLeagueState() : { settings: {}, players: [], castaways: [], episodes: [], tribes: [] };
  s.players = ["ann", "bo"].map((id) => ({ id, name: id, active: true }));
  s.castaways = ["Cy", "Di", "Ed", "Fi"].map((name, i) => ({ id: `c${i}`, name, status: "active", ownerIds: [i < 3 ? "ann" : "bo"] }));
  s.episodes = [{ id: "e1", number: 1 }, { id: "e2", number: 2 }].map((e) => ({ ...e, scoringEvents: [], picks: [] }));
  s.draftOrder = ["ann", "bo"];
  s.settings = { ...(s.settings ?? {}), leagueTypeId: "active-roster" };
  const problems = S.setGame(s, { preset: "weekly-lineup", get: { by: "draft", each: 3, order: "snake", own: "exclusive" }, count: { start: 2 }, score: { by: "moments", points: null, ...score } }, {});
  assert.deepEqual(problems, []);
  return S.migrateLeagueState(s);
}
const due = (s, who = "ann") => actionItems(s, who, 0).filter((x) => x.kind === "lineup");

test("a full lineup is set, whoever its captain is; only a place still empty is due", () => {
  const s = league({ captain: { times: 2 } });
  s.episodes[0].lineups = { ann: ["c0"] };
  assert.match(due(s)[0]?.text ?? "", /^Set your episode 1 lineup/, "a place still empty is the lineup's own ask");
  s.episodes[0].lineups = { ann: ["c0", "c1"] };
  assert.deepEqual(due(s), [], "nobody chose one: it's their first pick");
  s.episodes[0].captains = { ann: "c1" };
  S.ActiveRosterLogic.setLineup(s, "e1", "ann", ["c0", "c2"]);
  assert.deepEqual(due(s), [], "the one they chose sits: it's their next pick");
});

test("the next episode that counts more is said before the gap, in the finale's form", () => {
  const lead = { chip: "2nd", fact: "4 points behind Jordan" };
  const say = (life, next, finale = null) => M.cardWords(lead, { life, line: "" }, { place: 2 }, finale, next).fact;
  assert.equal(say("mid", { episode: 6, times: 2 }), "Ep 6 counts double · 4 behind Jordan");
  assert.equal(say("mid", { episode: 6, times: 0.5 }), "Ep 6 counts half · 4 behind Jordan");
  assert.equal(say("mid", null), "4 points behind Jordan");
  assert.equal(say("final", { episode: 13, times: 3 }, 3), "Finale counts triple · 4 behind Jordan");
  // Couch teams: whom the gap is to, never only who you're with.
  assert.equal(M.cardWords({ chip: "2nd", fact: "You and Sam · 4.5 points behind", gap: "4.5 points behind Jordan and Riley" }, { life: "mid", line: "" }, { place: 2 }, null, { episode: 6, times: 2 }).fact, "Ep 6 counts double · 4.5 behind Jordan and Riley");
  // Someone who can't score any more is told nothing of it.
  assert.equal(M.cardWords({ chip: "Out", fact: "2 still in", gone: "Cut · 2 still in" }, { life: "mid", line: "" }, { place: 4 }, null, { episode: 6, times: 2 }).fact, "Cut · 2 still in");
});

test("the finale's eve in the bell: points that count more are said on every row, in place of 'Finale next'", () => {
  const { eveWords } = jiti("../src/lib/game/bell-night.ts");
  const w = eveWords("Pick Two", { head: "+6.5 points" }, "1st · 14 points ahead of Sam", "Finale counts double");
  assert.deepEqual(w, { title: "Pick Two: +6.5 points", body: "1st · 14 ahead of Sam · finale counts double", rest: "1st · 14 ahead of Sam · finale counts double" });
  assert.equal(eveWords("Pick Two", null, "1st · 14 points ahead of Sam", "Finale counts double").body, "1st · 14 ahead of Sam · finale counts double");
  assert.equal(M.cardWords({ chip: "2nd", fact: "4 points behind Jordan" }, { life: "final", line: "" }, { place: 2 }, null, { episode: 13, times: 2 }).fact, "Finale counts double · 4 behind Jordan");
});
