// Rule 2 for a draft (the main session, 2026-12-20, lane 6 part 22): a one-game draft (a sport's game whose every move closes at its
// start: the Game-night draft, every pick counts) takes no pick once its game has kicked off, for everyone: a pick made after then
// knows the action. Shut, the draft is over: nobody's on the clock, a slot it didn't fill stays empty, the page says how many of
// yours it made, and a draft never started never starts. A season's draft (lineups after it) isn't shut by a kickoff. Run with
// `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { sportOf, defaultsFor, specContextOf } = jiti("../src/lib/sports/index.ts");
const S = require("../src/lib/game/state-logic.js");
const { draftView } = jiti("../src/lib/game/draft-view.ts");
const { draftSoonOf } = jiti("../src/lib/game/draft-soon.ts");

const nfl = sportOf("football/nfl");
const CTX = specContextOf(nfl);
const FB = defaultsFor("football").specs;
const HR = 3_600_000;

/** Three seats on a one-game draft of three each (football's 'short' on one game), Episode 1 kicking off `kick` ms from now. */
function league(kick, spec = { ...FB.short.spec, span: { from: 1, to: 1 } }) {
  const s = S.defaultState();
  for (let i = 0; i < 12; i++) S.addCastaway(s, `P${i}`);
  s.players = ["ann", "bo", "cy"].map((id) => ({ id, name: id, color: "#000", disabled: false, active: true }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  S.ensureEpisodeNumber(s, 1, false);
  s.episodes[0].airsAt = new Date(Date.now() + kick).toISOString();
  return s;
}
const pickNext = (s, i) => S.draftToCurrentTurn(s, s.castaways[i].id);

test("before kickoff a one-game draft takes picks as ever", () => {
  const s = league(HR);
  S.forceStartDraft(s);
  assert.equal(S.DraftLogic.shut(s), false);
  assert.equal(S.DraftLogic.shutsAt(s), s.episodes[0].airsAt);
  pickNext(s, 0);
  assert.equal(s.draftPicksMade, 1);
  assert.equal(S.currentDraftTurn(s).isComplete, false);
});

test("at kickoff it shuts: nobody's on the clock, no pick takes, a slot unfilled stays empty", () => {
  const s = league(HR);
  S.forceStartDraft(s);
  for (let i = 0; i < 4; i++) pickNext(s, i);
  // The game kicks off with ann's 2nd pick made and cy's 2nd still to come (snake: ann bo cy cy bo ann ...).
  s.episodes[0].airsAt = new Date(Date.now() - 60_000).toISOString();
  assert.equal(S.DraftLogic.shut(s), true);
  assert.deepEqual(S.currentDraftTurn(s), { isComplete: true, shut: true });
  pickNext(s, 5);
  assert.equal(s.draftPicksMade, 4, "a pick after kickoff doesn't take");
  // The draft room says it's over and when, with no clock.
  const v = draftView({ leagueId: "L", name: "A draft", yourRole: "member", runnerIds: [] }, s, "ann", null, () => null, { queue: [], mine: null }, () => null);
  assert.equal(v.phase, "done");
  assert.equal(v.shut, s.episodes[0].airsAt);
  assert.equal(v.clock, null);
  // Someone joining now takes no turn in it.
  const late = S.addPlayer(s, "dee");
  assert.equal(s.draftOrder.includes(late.id), false);
});

test("a draft never started by kickoff never starts", () => {
  const s = league(-60_000);
  assert.equal(S.DraftLogic.shut(s), true);
  assert.equal(draftSoonOf(s, ["ann"]), null, "no 'Waiting for Ann to start the draft'");
  const v = draftView({ leagueId: "L", name: "A draft", yourRole: "commissioner", runnerIds: ["ann"] }, s, "ann", null, () => null, { queue: [], mine: null }, () => null);
  assert.equal(v.phase, "done");
  assert.equal(v.startDue, false);
});

test("a seat behind on its own pace is shut at the same kickoff (only results wait for a pace)", () => {
  const s = league(HR);
  S.updateSettings(s, "ownPace", true);
  S.forceStartDraft(s);
  pickNext(s, 0);
  s.episodes[0].airsAt = new Date(Date.now() - 60_000).toISOString();
  assert.equal(S.DraftLogic.shut(s), true);
  const copy = S.GhostLogic.viewFor(s, "bo", 0);
  assert.equal(S.DraftLogic.shut(copy), true);
});

test("a season's draft (lineups after it) isn't shut by a kickoff", () => {
  const s = league(-60_000, FB.season.spec);
  assert.equal(S.DraftLogic.shutsAt(s), null);
  assert.equal(S.DraftLogic.shut(s), false);
});
