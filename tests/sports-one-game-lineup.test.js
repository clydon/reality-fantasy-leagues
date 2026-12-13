// BACKLOG 471 (round e3x: positions as a lineup's slots): a sport's one-game draft with a bench. Everyone drafts more than plays, the
// positions are the lineup's slots (count { start, slots }), and each seat's lineup for the game is written once its draft is done
// (ActiveRosterLogic.firstLineups: who they drafted first that fits each slot, one-position slots before a flex), so a friend who
// never sets one still plays; one set by hand is kept. On the recorded 76ers opener (tests/fixtures/espn/nba-401909093.json), as
// sports-hook.test.js reads it. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { sportOf, defaultsFor, specContextOf, storedGame } = jiti("../src/lib/sports/index.ts");
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");

const SIXERS = require("./fixtures/espn/nba-401909093.json");
const nba = sportOf("basketball/nba");
const CTX = specContextOf(nba);
const POINTS = defaultsFor("basketball").specs.season.spec.score.points;
const kept = JSON.parse(JSON.stringify(storedGame(nba, SIXERS)));
const box = nba.readBox(SIXERS);
// Eight players with a position each (guards and forwards), as the stamped roster gives them.
const people = Object.keys(kept.lines).filter((id) => box.people[id]?.name).slice(0, 8).map((id, i) => ({ name: box.people[id].name, pos: i % 2 ? "F" : "G" }));

const SPEC = {
  spec: 1, span: { from: 1, to: 1 }, pool: { of: "cast", where: null },
  get: { by: "draft", each: 3, order: "snake", own: "exclusive", needs: [{ n: 1, of: "position", value: "G" }, { n: 1, of: "position", value: "F" }] },
  count: { start: 2, slots: [{ label: "G", of: "position", values: ["G"], n: 1 }, { label: "F", of: "position", values: ["F"], n: 1 }] },
  score: { by: "stats", points: POINTS }, rank: { by: "total" }, closes: "start",
};

function league() {
  const s = S.defaultState();
  for (const p of people) S.addCastaway(s, p.name);
  s.players = ["ann", "bo"].map((id) => ({ id, name: id, color: "#000", active: true }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, SPEC, { ctx: CTX }), []);
  s.draftOrder = ["ann", "bo"];
  s.castProps = Object.fromEntries(s.castaways.map((c) => [c.id, { position: people.find((p) => p.name === c.name).pos }]));
  S.ensureEpisodeNumber(s, 1, false);
  s.episodes[0].airsAt = new Date(Date.now() + 3_600_000).toISOString();
  return s;
}
const id = (s, i) => s.castaways[i].id;

test("a one-game draft with a bench: the positions are its lineup's slots, a valid spec", () => {
  assert.deepEqual(G.specProblems(SPEC, CTX), []);
  assert.equal(G.typeOf(SPEC), "active-roster");
});

test("once the draft's done, each seat starts who they drafted first that fits each slot", () => {
  const s = league();
  S.forceStartDraft(s);
  // Snake, three rounds: ann G0, bo F1, bo G2, ann F3, ann G4, bo F5.
  for (const i of [0, 1, 2, 3, 4, 5]) S.draftToCurrentTurn(s, id(s, i));
  assert.equal(S.GhostLogic.draftDone(s), true);
  assert.equal(S.ActiveRosterLogic.firstLineups(s), true);
  const ep = s.episodes[0];
  assert.deepEqual(ep.lineups.ann, [id(s, 0), id(s, 3)], "ann's first guard and first forward; her second guard sits");
  assert.deepEqual(ep.lineups.bo, [id(s, 2), id(s, 1)], "bo's guard, then his first forward");
  assert.equal(S.ActiveRosterLogic.firstLineups(s), false, "written once");
});

test("a lineup set by hand is kept; before the draft's done, nothing", () => {
  const s = league();
  S.forceStartDraft(s);
  for (const i of [0, 1, 2]) S.draftToCurrentTurn(s, id(s, i));
  assert.equal(S.ActiveRosterLogic.firstLineups(s), false, "the draft isn't done");
  for (const i of [3, 4, 5]) S.draftToCurrentTurn(s, id(s, i));
  s.episodes[0].lineups = { ann: [id(s, 4), id(s, 3)] };
  S.ActiveRosterLogic.firstLineups(s);
  assert.deepEqual(s.episodes[0].lineups.ann, [id(s, 4), id(s, 3)]);
  assert.equal(s.episodes[0].lineups.bo.length, 2);
});

test("a game of more than one game is left alone", () => {
  const s = league();
  S.setGame(s, { ...SPEC, span: { from: 1, to: 2 } }, { ctx: CTX });
  S.ensureEpisodeNumber(s, 2, false);
  S.forceStartDraft(s);
  for (const i of [0, 1, 2, 3, 4, 5]) S.draftToCurrentTurn(s, id(s, i));
  assert.equal(S.ActiveRosterLogic.firstLineups(s), false);
});
