// A sports lineup's reminder (lane 6 part 56; the main session, 2026-12-21): only when the lineup needs you (src/lib/sports/lineup-due.js),
// once a problem, in the hour or so before its lock (src/lib/server/sports/lineup-pushes.ts), in game-push.ts lineupPush's words. Pure:
// no database. Run: node --test tests/sports-lineup-remind.test.js
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const { defaultsFor, specContextOf, sportOf } = jiti("../src/lib/sports/index.ts");
const { lineupNeeds, dueNeeds, needKey, toldIn } = require("../src/lib/sports/lineup-due.js");
const { needName, lineupDueTitle, lineupDueLine } = jiti("../src/lib/sports/lineup-words.ts");
const { actionItems } = require("../src/lib/game/action-items.js");
const { lineupPush } = jiti("../src/lib/sports/game-push.ts");

const H = 3_600_000;
const THU = Date.parse("2026-12-11T01:15:00Z"); // Thu Dec 10, 8:15 PM EST
const SUN1 = Date.parse("2026-12-13T18:00:00Z"); // Sun 1:00 PM EST
const SUN4 = Date.parse("2026-12-13T21:25:00Z"); // Sun 4:25 PM EST
const LEAD = 90 * 60_000;
const nfl = sportOf("football/nfl");

/** Ann holds three (Travis Kelce of the Chiefs, Jalen Hurts of the Eagles, Josh Allen of the Bills), starts two; bo's a computer player.
 *  Week 1's games: Thursday's (Chiefs), Sunday 1 PM's (Eagles), Sunday 4:25's (Bills), each holding locked from its start. */
function league() {
  const s = S.defaultState();
  for (const name of ["Travis Kelce", "Jalen Hurts", "Josh Allen", "Bo Nix"]) S.addCastaway(s, name);
  s.players = [{ id: "ann", name: "Ann", color: "#000" }, { id: "bo", name: "Bo", color: "#111", automated: true }];
  S.updateSettings(s, "setupComplete", true);
  const spec = {
    spec: 1, span: { from: 1, to: null }, pool: { of: "cast", where: null }, get: { by: "draft", each: 3, order: "snake", own: "exclusive" },
    count: { start: 2 }, score: { by: "stats", points: defaultsFor("football").specs.season.spec.score.points }, rank: { by: "total" }, closes: "game",
  };
  assert.deepEqual(S.setGame(s, spec, { ctx: specContextOf(nfl) }), []);
  s.tribes = [{ id: "kc", name: "Kansas City Chiefs" }, { id: "phi", name: "Philadelphia Eagles" }, { id: "buf", name: "Buffalo Bills" }, { id: "den", name: "Denver Broncos" }];
  const [kelce, hurts, allen, nix] = s.castaways.map((c) => c.id);
  s.castaways.forEach((c, i) => { c.tribeId = ["kc", "phi", "buf", "den"][i]; c.ownerIds = [i < 3 ? "ann" : "bo"]; });
  S.ensureEpisodeNumber(s, 1, false);
  S.ensureEpisodeNumber(s, 2, false);
  const e = s.episodes.find((x) => x.number === 1);
  e.airsAt = new Date(THU).toISOString();
  const g = (at) => ({ at: new Date(at).toISOString(), until: new Date(at + 5 * H).toISOString() });
  e.gameStarts = { thu: g(THU), sun1: g(SUN1), sun4: g(SUN4) };
  e.holdingGames = { [kelce]: ["thu"], [hurts]: ["sun1"], [allen]: ["sun4"], [nix]: ["sun1"] };
  s.castLast = { [kelce]: "Kelce" };
  return { s, e, kelce, hurts, allen };
}
const set = (s, e, ids, t = THU - 48 * H) => assert.ok(S.ActiveRosterLogic.setLineup(s, e.id, "ann", ids, t));
const kinds = (r) => r.needs.map((n) => n.kind);

test("fine: a full lineup, everyone with a game and healthy, needs nothing (no weekly buzz)", () => {
  const { s, e, hurts, allen } = league();
  set(s, e, [hurts, allen]);
  assert.deepEqual(lineupNeeds(s, "ann", SUN1 - H).needs, []);
});

test("a full lineup carried in from last week is set: nothing", () => {
  const { s, hurts, allen } = league();
  // Set for Week 1, read for Week 2 (its games stamped), not set for it.
  const e1 = s.episodes.find((x) => x.number === 1);
  set(s, e1, [hurts, allen]);
  e1.lineupsLocked = true;
  const e2 = s.episodes.find((x) => x.number === 2);
  const at = SUN1 + 7 * 24 * H;
  e2.gameStarts = { a: { at: new Date(at).toISOString(), until: new Date(at + 5 * H).toISOString() } };
  e2.holdingGames = { [hurts]: ["a"], [allen]: ["a"] };
  assert.equal(S.ActiveRosterLogic.lineupIsCarried(s, e2.id, "ann"), true);
  const r = lineupNeeds(s, "ann", at - H);
  assert.equal(r.episode, 2);
  assert.deepEqual(r.needs, []);
});

test("never set: no lineup at all is one need, at the lineup's first lock", () => {
  const { s } = league();
  const r = lineupNeeds(s, "ann", THU - H);
  assert.deepEqual(kinds(r), ["unset"]);
  assert.equal(r.needs[0].lock, THU, "Kelce's Thursday game: the first of hers to start");
});

test("an empty slot: a starter short, told at the lineup's next lock", () => {
  const { s, e, hurts } = league();
  set(s, e, [hurts]);
  const r = lineupNeeds(s, "ann", THU - H);
  assert.deepEqual(kinds(r), ["empty"]);
  assert.equal(r.needs[0].lock, THU);
  // After Thursday's game, her next lock is Sunday's 1 PM.
  assert.equal(lineupNeeds(s, "ann", THU + 6 * H).needs[0].lock, SUN1);
});

test("a bye: a starter whose team has no game this week", () => {
  const { s, e, kelce, hurts } = league();
  e.byeTeams = ["Kansas City Chiefs"];
  e.holdingGames[kelce] = [];
  delete e.gameStarts.thu;
  set(s, e, [kelce, hurts]);
  const r = lineupNeeds(s, "ann", SUN1 - H);
  assert.deepEqual(kinds(r), ["bye"]);
  assert.equal(r.needs[0].castawayId, kelce);
  assert.equal(r.needs[0].lock, SUN1);
  assert.equal(needName(r.needs[0]), "Kelce");
});

test("ruled out: a starter the roster lists out (or on IR, suspended), told by his own game's start; questionable still plays", () => {
  const { s, e, hurts, allen } = league();
  set(s, e, [hurts, allen]);
  s.castInjuries = { [allen]: { code: "O", status: "Out", date: null } };
  const r = lineupNeeds(s, "ann", SUN1 - H);
  assert.deepEqual(kinds(r), ["out"]);
  assert.equal(r.needs[0].lock, SUN4, "Allen's own game");
  s.castInjuries = { [allen]: { code: "Q", status: "Questionable", date: null } };
  assert.deepEqual(lineupNeeds(s, "ann", SUN1 - H).needs, []);
  s.castInjuries = { [allen]: { code: "SUSP", status: "Suspension", date: null } };
  assert.equal(lineupNeeds(s, "ann", SUN1 - H).needs[0].code, "SUSP");
});

test("after the lock: a starter whose game has begun isn't told; a week past its last game has nothing open", () => {
  const { s, e, hurts, allen } = league();
  set(s, e, [hurts, allen]);
  s.castInjuries = { [hurts]: { code: "O", status: "Out", date: null } };
  assert.equal(lineupNeeds(s, "ann", SUN1 - H).needs[0].lock, SUN1);
  assert.deepEqual(lineupNeeds(s, "ann", SUN1 + H).needs, [], "Hurts's game is on: he can't move");
  const next = lineupNeeds(s, "ann", SUN4 + H);
  assert.equal(next.episode, 2, "the week locked at its last game: Week 2, its games not listed yet");
  s.castInjuries = { [allen]: { code: "O", status: "Out", date: null } };
  // Due only within the lead, and never once its lock has passed.
  const needs = lineupNeeds(s, "ann", SUN1 - H).needs;
  assert.deepEqual(dueNeeds(needs, SUN1 - H, LEAD), [], "Allen locks at 4:25: not yet");
  assert.equal(dueNeeds(needs, SUN4 - H, LEAD).length, 1);
  assert.deepEqual(dueNeeds(needs, SUN4 + 1, LEAD), []);
});

test("told once: a problem in a key already kept isn't told again; a new one is", () => {
  const { s, e, hurts, allen } = league();
  set(s, e, [hurts, allen]);
  s.castInjuries = { [allen]: { code: "O", status: "Out", date: null } };
  const needs = lineupNeeds(s, "ann", SUN4 - H).needs;
  const key = needKey("L1", 1, needs);
  assert.equal(key, `slineup:L1:w1-out-${allen}:${SUN4}`);
  assert.deepEqual(toldIn(key, 1), [`out-${allen}`]);
  assert.deepEqual(toldIn(key, 2), [], "another week's key tells nothing of this one");
  assert.deepEqual(dueNeeds(needs, SUN4 - H, LEAD, new Set(toldIn(key, 1))), []);
});

test("a computer player, or a game without a lineup, gets nothing", () => {
  const { s } = league();
  assert.equal(lineupNeeds(s, "bo", THU - H), null);
  const t = S.defaultState();
  t.players = [{ id: "ann", name: "Ann", color: "#000" }];
  assert.equal(lineupNeeds(t, "ann", THU - H), null);
});

test("the words: the fact and its lock, then where; several counted, never a score", () => {
  const now = new Date(SUN1 - H);
  const at = { game: "Couch Cup", week: "Week 14", lock: new Date(SUN1), now };
  assert.deepEqual(lineupPush({ ...at, problems: [{ kind: "bye", name: "Kelce" }] }), { title: "Kelce is on a bye · locks 1:00 PM", body: "Couch Cup lineup · Week 14" });
  assert.equal(lineupPush({ ...at, problems: [{ kind: "idle", name: "Kelce" }] }).title, "Kelce has no game · locks 1:00 PM");
  assert.equal(lineupPush({ ...at, problems: [{ kind: "out", name: "Allen", code: "IR" }] }).title, "Allen is out · locks 1:00 PM");
  assert.equal(lineupPush({ ...at, problems: [{ kind: "out", name: "Allen", code: "SUSP" }] }).title, "Allen is suspended · locks 1:00 PM");
  assert.equal(lineupPush({ ...at, problems: [{ kind: "empty", slot: "RB" }] }).title, "Your RB slot is empty · locks 1:00 PM");
  assert.equal(lineupPush({ ...at, problems: [{ kind: "empty", slot: null }] }).title, "A starting slot is empty · locks 1:00 PM");
  assert.equal(lineupPush({ ...at, problems: [{ kind: "unset" }] }).title, "Your lineup is empty · locks 1:00 PM");
  assert.deepEqual(lineupPush({ ...at, lastLock: new Date(SUN4), problems: [{ kind: "bye", name: "Kelce" }, { kind: "out", name: "Hill", code: "O" }, { kind: "empty", slot: "RB" }] }), {
    title: "3 lineup slots need you · first locks 1:00 PM",
    body: "Couch Cup lineup · Week 14: Kelce on a bye, Hill out, 1 empty RB slot",
  });
  // Empties of one label counted together; one lock for all says "locks".
  assert.deepEqual(lineupPush({ ...at, lastLock: new Date(SUN1), problems: [{ kind: "empty", slot: null }, { kind: "empty", slot: null }] }), { title: "2 lineup slots need you · locks 1:00 PM", body: "Couch Cup lineup · Week 14: 2 empty slots" });
  assert.equal(lineupPush({ ...at, problems: [{ kind: "empty", slot: "RB" }, { kind: "empty", slot: "RB" }, { kind: "bye", name: "Kelce" }] }).body, "Couch Cup lineup · Week 14: Kelce on a bye, 2 empty RB slots");
  assert.equal(lineupPush({ ...at, now: new Date(THU - H), problems: [{ kind: "bye", name: "Kelce" }] }).title, "Kelce is on a bye · locks Sun 1:00 PM");
});
