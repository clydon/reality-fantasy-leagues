// A lineup game's captain as a move of its own (lane 7 part 17): everyone's in and nobody counts double, so it's due ("Pick a captain"),
// never "All set"; gone once one is picked; asked again when they go home or are benched. And the next episode that counts more, in words.
// Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const { actionItems } = require("../src/lib/game/action-items.js");
const { moveCard, dockWords } = jiti("../src/new/show/moves.ts");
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

test("no captain is a move once the lineup is full, and goes when one is picked", () => {
  const s = league({ captain: { times: 2 } });
  s.episodes[0].lineups = { ann: ["c0"] };
  assert.match(due(s)[0]?.text ?? "", /^Set your episode 1 lineup/, "a place still empty is the lineup's own ask");
  s.episodes[0].lineups = { ann: ["c0", "c1"] };
  const [ask] = due(s);
  assert.equal(ask.text, "Pick a captain");
  assert.equal(ask.captain, true);
  assert.equal(S.ActiveRosterLogic.setCaptain(s, "e1", "ann", "c1"), true);
  assert.deepEqual(due(s), []);
});

test("a captain who goes home, or is benched, is asked for again; a game with none never asks", () => {
  const s = league({ captain: { times: 2 } });
  s.episodes[0].lineups = { ann: ["c0", "c1"] };
  s.episodes[0].captains = { ann: "c1" };
  assert.equal(S.ActiveRosterLogic.captainNeeded(s, "e1", "ann"), false);
  S.ActiveRosterLogic.setLineup(s, "e1", "ann", ["c0", "c2"]);
  assert.equal(S.ActiveRosterLogic.captainNeeded(s, "e1", "ann"), true);
  assert.equal(due(s)[0].text, "Pick a captain");
  const plain = league();
  plain.episodes[0].lineups = { ann: ["c0", "c1"] };
  assert.deepEqual(due(plain), []);
  assert.equal(S.ActiveRosterLogic.captainNeeded(plain, "e1", "ann"), false);
});

test("its card and the dock's line say it, never '1 open slot'", () => {
  const m = { kind: "lineup", captain: true, text: "Pick a captain", href: "/lineup", leagueId: "L", leagueName: "Tribe Lineup", episode: 6, deadline: null };
  const c = moveCard(m, "s", true);
  assert.equal(c.title, "Pick a captain");
  assert.equal(c.line, "locks at airtime · Tribe Lineup");
  assert.equal(c.tab, "lineup");
  assert.equal(dockWords([m]), "No captain");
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
