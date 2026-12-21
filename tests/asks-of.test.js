// What a game asks you an episode (action-items.js asksOf): "each" for a lineup to set, a pick, questions, calls, a card; "finale" for
// only the finale's call; null for a game with nothing of yours to set. Best ball's lineup is its best scores, counted for you, so it
// asks nothing an episode though its roster is an active one (lane 7 part 6: the Games row offered "Set your lineup each episode", and
// Home's plate could say "All set" for it). Pure: the pieces are stood in for (state-logic.js piecesOf), as memory's jiti note does.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const { asksOf } = require("../src/lib/game/action-items.js");

function withPieces(pieces, fn) {
  const real = S.piecesOf;
  S.piecesOf = () => pieces;
  try {
    return fn();
  } finally {
    S.piecesOf = real;
  }
}

test("a lineup asks each episode; best ball asks nothing but its finale call", () => {
  assert.equal(withPieces({ hasActiveRoster: true }, () => asksOf({})), "each");
  assert.equal(withPieces({ hasActiveRoster: true, hasBestBall: true }, () => asksOf({})), null);
  assert.equal(withPieces({ hasActiveRoster: true, hasBestBall: true, supportsFinalePredictions: true }, () => asksOf({})), "finale");
  assert.equal(withPieces({ hasWeeklyPicks: true }, () => asksOf({})), "each");
});
