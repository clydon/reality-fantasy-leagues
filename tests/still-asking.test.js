// Which games the home asks for their questions (src/lib/server/still-asking.ts): every one that could still have one open to you, and
// none that's over for you. The rule must say what the engine's does (AnswerLogic.closed), so each case is checked against it. The
// lookup of a sport's finals is proven on real rows by scripts/dev-test/cpu-cost.js (two builds' answers compared). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const S = require("../src/lib/game/state-logic.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db"), "next/server": path.join(__dirname, "..", "db", "after-now.js") } });
const { nothingLeft } = jiti("../src/lib/server/still-asking.ts");

const DAY = 86_400_000;
const CTX = { moments: [{ id: "idolPlayed", label: "Played an idol", defaultPoints: 1, answeredBy: "research" }], results: true, winner: true, calls: "results" };
const IDOL = { id: "idol", ask: "An idol played?", answer: "yesNo", points: 1, asked: "each", settle: { by: "moment", moment: "idolPlayed", take: "happened" } };

/** A game of one question on episode 4 alone, which aired 12 days ago, played by ann and bo. `own`: at their own pace, ann catching up.
 *  `results`: a show's, in the state (nobody went home). `final`: a sport's, its last game over, as a full read stamps it (StatsLogic.stamp). */
function game({ own = false, results = false, final = false } = {}) {
  const s = S.defaultState();
  S.ensureNextEpisode(s);
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "leagueTypeId", "pickem");
  S.updateSettings(s, "wikiSeason", 51);
  for (let i = 0; i < 6; i++) S.addCastaway(s, `Castaway ${i}`);
  s.players = ["ann", "bo"].map((id) => ({ id, name: id, color: "#000", active: true, disabled: false }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { spec: 1, get: { by: "none" }, score: { by: "answers" }, ask: [IDOL], span: { from: 4, to: 4 } }, { ctx: CTX }), []);
  for (let n = 1; n <= 4; n++) S.ensureEpisodeNumber(s, n, false);
  for (const e of s.episodes) e.airsAt = new Date(Date.now() - (20 - e.number * 2) * DAY).toISOString();
  const last = s.episodes.find((e) => e.number === 4);
  if (results) S.EpisodeLogic.setNoExit(s, last.id, true);
  // Catching up is a seat's own flag, kept in the state by the write that found the results in (settlePace), stamped finals or not.
  last.gameFinal = true;
  if (own) S.GhostLogic.paceAll(s, 4);
  if (!final) delete last.gameFinal;
  return s;
}
/** Whether the engine has ann's answer to episode 4's question closed, at `mark`. */
const closed = (s, mark) => S.AnswerLogic.closed(s, S.AnswerLogic.questions(s)[0], 4, { now: Date.now(), finale: null, mark, player: "ann" });

test("a game still to finish is asked, whoever you are in it", () => {
  for (const own of [false, true]) {
    const s = game({ own });
    assert.equal(S.gameOver(s), false);
    for (const mark of [null, 0, 3, 4]) assert.equal(nothingLeft(s, { mark, to: 4, resultsIn: false }), false);
  }
});

test("a live game with its results in has nothing left for anyone, a show's or a sport's", () => {
  for (const mark of [null, 0, 3, 4]) {
    assert.equal(nothingLeft(game({ results: true }), { mark, to: 4, resultsIn: false }), true);
    assert.equal(nothingLeft(game(), { mark, to: 4, resultsIn: true }), true);
  }
});

test("at your own pace it's asked until you've watched its end; with no mark, or no end, it's read in full as before", () => {
  const s = game({ own: true });
  assert.equal(nothingLeft(s, { mark: 3, to: 4, resultsIn: true }), false);
  assert.equal(nothingLeft(s, { mark: 4, to: 4, resultsIn: true }), true);
  assert.equal(nothingLeft(s, { mark: null, to: 4, resultsIn: true }), false);
  assert.equal(nothingLeft(s, { mark: 9, to: null, resultsIn: true }), false);
});

test("the engine keeps a finished game's question open to someone catching up: the case that must never be dropped", () => {
  const s = game({ own: true, final: true });
  assert.equal(S.GhostLogic.isCatchingUp(s, "ann"), true);
  assert.equal(closed(s, 3), false);
  assert.equal(closed(s, 4), true);
});

test("nothing it drops is a question the engine still has open", () => {
  let dropped = 0;
  let kept = 0;
  for (const sport of [false, true])
    for (const own of [false, true])
      for (const mark of [null, 0, 2, 3, 4, 5]) {
        // What the home has (a sport's finals aren't in it), and what a read of the game in full works with.
        const stored = game({ own, results: !sport });
        const inFull = game({ own, results: !sport, final: sport });
        assert.equal(S.gameOver(inFull), true);
        if (!nothingLeft(stored, { mark, to: 4, resultsIn: sport })) {
          kept++;
          continue;
        }
        dropped++;
        assert.equal(closed(inFull, mark), true, JSON.stringify({ sport, own, mark }));
      }
  assert.deepEqual({ dropped, kept }, { dropped: 16, kept: 8 });
});
