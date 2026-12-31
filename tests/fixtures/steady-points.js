/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the tests that use it */
// What the engine's own checks count with: worths of their own, so a check of a race, a cut or a captain says the same whatever Survivor's default
// numbers are that month (its own are held in tests/prices.test.js). In points, by whether people can share somebody.
const S = require("../../src/lib/game/state-logic.js");
const G = require("../../src/lib/game/game-spec/index.js");

const WORTH = {
  individualImmunity: { exclusive: 6, shared: 8 }, challengeRunnerUp: { exclusive: 3, shared: 4 }, challengeThird: 2, rewardWin: { exclusive: 2, shared: 3 },
  idolPlayed: 2, idolFound: 4, wentOnJourney: 2, satOut: -1, votedWithMajority: { exclusive: 1, shared: 2 }, zeroVotesSafe: { exclusive: 1, shared: 2 },
  survivedVotes: 3, advantageTargeted: -1, votedAgainstMajority: 0, votedOut: -6, quit: -10, wonFireMaking: 4, lostFireMaking: -2,
};

/** The game, playing by them: every worth its own spec doesn't give. Again after a setGame, which puts the show's back. */
function steady(s) {
  const { get } = G.fullSpec(G.specOf(s.settings));
  const how = get.by === "draft" && get.own === "shared" ? "shared" : "exclusive";
  const [now, shows] = [s.settings.eventPoints ?? {}, S.defaultEventPoints(s)];
  s.settings.eventPoints = { ...now, ...Object.fromEntries(Object.entries(WORTH).filter(([id]) => now[id] === undefined || now[id] === shows[id]).map(([id, v]) => [id, typeof v === "object" ? v[how] : v])) };
  return s;
}

module.exports = { WORTH, steady };
