// A season call's count is a secret until that call has locked (src/lib/game/season-picks.ts; found by the Games build, 2026-12-22): "Sharonda
// and Mike picked to win · 2 each" came with the game's first result, but "Seal your winner" can change its pick until the finale. Both kinds,
// for a watcher and a player, before and after. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const { seasonPicks, locksAt } = jiti("../src/lib/game/season-picks.ts");
const { gameView } = jiti("../src/lib/game/game-view.ts");
const { glanceOf } = jiti("../src/lib/game/glance.ts");

const CTX = { moments: [], results: true, winner: true, roles: [], grouped: false, jury: true, phases: [] };
const PEOPLE = ["ann", "bo", "cy"];
/** A game asked "Who wins?" once, closing at the start or at the finale (Start a game's "Seal your winner"). */
function league(more) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (const n of ["Sharonda Cox", "Mike Pinsky", "Eric Macksoud"]) S.addCastaway(s, n);
  s.players = PEOPLE.map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { spec: 1, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "win", ask: "Who wins?", asked: "once", answer: "person", points: 10, settle: { by: "results", take: "winner" }, ...more }] }, { ctx: CTX }), []);
  for (let n = 1; n <= 13; n++) S.ensureEpisodeNumber(s, n, false);
  return s;
}
const picks = (s) => ["Sharonda Cox", "Sharonda Cox", "Mike Pinsky"].map((name, i) => ({ playerId: PEOPLE[i], question: "win", episode: 0, answer: s.castaways.find((c) => c.name === name).id }));
const count = (s, through, finale = 13) => seasonPicks({ state: s, question: "win", through, finale, rows: picks(s), nameOf: (id) => s.castaways.find((c) => c.id === id).name })?.map((x) => `${x.name} ${x.n}`) ?? null;

test("a call that locks at the start is counted once the first episode has been seen", () => {
  const s = league({});
  assert.equal(locksAt(s, "win", 13), 1);
  assert.equal(count(s, 0), null);
  assert.deepEqual(count(s, 1), ["Sharonda Cox 2", "Mike Pinsky 1"]);
  assert.deepEqual(count(s, 5), ["Sharonda Cox 2", "Mike Pinsky 1"]);
});

test("one that can change until the finale isn't, till the finale has been seen; nor while nobody knows when that is", () => {
  const s = league({ closes: "finale" });
  assert.equal(locksAt(s, "win", 13), 13);
  for (const seen of [0, 1, 5, 12]) assert.equal(count(s, seen), null, `seen through ${seen}`);
  assert.deepEqual(count(s, 13), ["Sharonda Cox 2", "Mike Pinsky 1"]);
  assert.equal(count(s, 5, null), null);
  // "Call the finale early": the lock is N episodes before it, and so is the count.
  const early = league({ closes: "finale", early: 3 });
  assert.equal(count(early, 9), null);
  assert.deepEqual(count(early, 10), ["Sharonda Cox 2", "Mike Pinsky 1"]);
});

test("the plate says nobody's pick before then, to a watcher or a player; and the answers read keeps it closed by the same lock", () => {
  const at = (s, through, me) => {
    const g = gameView({ leagueId: "l", name: "Seal", gameType: "questions", gameName: "Prediction Sheet" }, s, me, through, (p) => p);
    const w = seasonPicks({ state: s, question: "win", through, finale: 13, rows: picks(s), nameOf: (id) => s.castaways.find((c) => c.id === id).name });
    if (w) g.winners = w;
    const gl = glanceOf(g, { watcher: !me, next: through + 1, asks: [] });
    return `${gl.standing} ${gl.goal}`;
  };
  const sealed = league({ closes: "finale" });
  const start = league({});
  for (const me of ["", "ann"]) assert.doesNotMatch(at(sealed, 5, me), /Sharonda|Mike|picked/, me || "a watcher");
  assert.match(at(start, 5, ""), /Sharonda/);
  const q = (s) => S.AnswerLogic.questions(s)[0];
  const closed = (s) => S.AnswerLogic.closed(s, q(s), 0, { finale: 13, mark: 5, player: "ann", airAt: new Date(Date.now() + 9e8).toISOString() });
  assert.equal(closed(sealed), false, "Calls' everyone's and the reveal read people only once this says closed");
});
