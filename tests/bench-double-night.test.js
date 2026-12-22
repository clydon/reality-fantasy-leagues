// The bench on a night that counts more is at what it would have paid (lane 7 part 17: team-episode-breakdown.ts), so it reads beside doubled
// starters and the pass it cost is worked out in the same points. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const { teamEpisodeBreakdown } = jiti("../src/lib/game/team-episode-breakdown.ts");

function league(times) {
  const s = { settings: { leagueTypeId: "active-roster" }, tribes: [], players: [{ id: "ann", name: "Ann", active: true }, { id: "bo", name: "Bo", active: true }], draftOrder: ["ann", "bo"] };
  s.castaways = ["Cy", "Di", "Ed"].map((name, i) => ({ id: `c${i}`, name, status: "active", ownerIds: ["ann"] }));
  s.episodes = [{ id: "e1", number: 1, picks: [], lineups: { ann: ["c0"] }, scoringEvents: ["c0", "c1"].map((id, i) => ({ id: `x${i}`, type: "idolFound", castawayId: id })) }];
  assert.deepEqual(S.setGame(s, { preset: "weekly-lineup", get: { by: "draft", each: 3, order: "snake", own: "exclusive" }, count: { start: 1 }, score: { by: "moments", points: null, ...(times ? { times } : {}) } }, {}), []);
  return S.migrateLeagueState(s);
}

test("the bench is doubled with the starters, and as it was on any other night", () => {
  const plain = teamEpisodeBreakdown(league(null), "e1", "ann");
  const one = plain.started[0].points;
  assert.ok(one > 0);
  assert.equal(plain.benched[0].points, one);
  const night = teamEpisodeBreakdown(league([{ episode: 1, times: 2 }]), "e1", "ann");
  assert.equal(night.started[0].points, one * 2);
  assert.equal(night.benched[0].points, one * 2);
  assert.equal(night.total, one * 2, "what the bench would have paid is never in the total");
});
