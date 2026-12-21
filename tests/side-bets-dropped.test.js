// Side bets dropped (BACKLOG 607; the user, 2026-12-20: "yes, drop side bets in lane 5"): no game starts with them and nothing offers
// them (Start a game's base, its bets row, Make it…, the server's start through noSideBets); nothing asks you to call one (the strip's
// and Your moves' items); and a game that had them keeps every point they paid, said as history (week-view.ts sideBetHistory), the
// same lines its table counts. The routes' 410s are scripts/dev-test/check-side-bets.js's. No server, no database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the catalog */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const C = require("../src/lib/game/start-gallery/index.js");
const S = require("../src/lib/game/state-logic.js");
const { actionItems } = require("../src/lib/game/action-items.js");
const { buildDemoState } = jiti("../src/lib/game/demo-season-builder.ts");
const { sideBetHistory } = jiti("../src/lib/game/week-view.ts");
const F = require("./fixtures/game-words/small-ask.json");

const pg = C.pageFacts(F.pages.s51);
const CURSOR = 5;
const data = {
  id: "sb", showId: "survivor", showName: "Test", seasonName: "Test", episodeCount: 12,
  players: ["ann", "bo", "cy"].map((key) => ({ key, name: key, color: "#000" })),
  castaways: Array.from({ length: 18 }, (_, i) => ({ key: `k${i}`, name: `Castaway ${i}`, placement: i + 1, exitEpisode: Math.min(i + 1, 12), exitMethod: i === 17 ? "Sole Survivor" : "Voted Out" })),
};
const league = (type) => S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(data, type, CURSOR))));
const seat = (s, n) => s.players.find((p) => p.name === n).id;

test("no game starts with side bets: a Weekly Lineup's and an Outlast's base, whatever their presets carried", () => {
  for (const id of ["fantasy", "outlast"]) {
    const s = C.baseSpec(C.baseById(id), { from: pg.from, to: null }, pg);
    assert.equal(s.extras.bets, null, `${id} starts with none`);
  }
  // A typed game (or one made again) that says them, and a game in stages: the server's start nulls them all (start-spec.ts).
  const typed = C.noSideBets({ get: { by: "draft", each: 3 }, extras: { bets: { points: 2 }, waivers: null } });
  assert.deepEqual(typed.extras, { bets: null, waivers: null });
  const staged = C.noSideBets({ stages: [{ id: "a", game: { extras: { bets: { points: 1 } } } }, { id: "b", game: {} }] });
  assert.deepEqual(staged.stages.map((x) => x.game.extras.bets), [null, null]);
  assert.equal(staged.extras, undefined, "a game in stages has no extras of its own");
});

test("nothing offers them: the bets row has no Side bets, Make it… no 'With bets' for a draft, and a game that had them reads as no bet", () => {
  const lineup = C.baseSpec(C.baseById("fantasy"), { from: pg.from, to: null }, pg);
  for (const row of C.ROWS.map((r) => r.id)) assert.ok(!C.changeStates(lineup, row, pg).some((c) => c.id === "side"), `${row}: no Side bets`);
  assert.equal(C.changeById("side"), null);
  assert.ok(!C.makeItFor(lineup, pg).first.concat(C.makeItFor(lineup, pg).more).some((x) => /bets/i.test(x.name)));
  const had = { ...lineup, extras: { ...lineup.extras, bets: { points: 1 } } };
  assert.equal(C.betOn(had), false, "its kept side bets aren't a bet the bets row shows");
  assert.deepEqual(C.offBets(had).extras.bets, { points: 1 }, "and No bets never takes their points away");
});

test("nothing asks you to call one: a bet still open on the next episode is no move", () => {
  const s = league("classic-draft");
  const bet = S.addBetToUpcoming(s, "Will an idol be played?", 2, seat(s, "bo"));
  assert.ok(bet, "an old bet on the next episode, as a game may hold at the release");
  assert.ok(!actionItems(s, seat(s, "ann"), CURSOR).some((x) => x.kind === "prediction"));
});

test("what they paid stays: each episode's points, the same lines the table counts, only through your mark", () => {
  const s = league("classic-draft");
  const four = s.episodes.find((e) => e.number === 4);
  const [ann, bo, cy] = ["ann", "bo", "cy"].map((n) => seat(s, n));
  four.bets = [{ id: "b1", label: "Will anyone cry?", points: 2, predictions: [{ id: "p1", playerId: ann, guess: "Yes", correct: true }, { id: "p2", playerId: bo, guess: "No", correct: false }, { id: "p3", playerId: cy, guess: "Yes", correct: true }] }];
  // (The demo season's own bet on Episode 2 beside it.)
  const h = sideBetHistory(s, CURSOR).episodes.find((e) => e.episode === 4);
  assert.deepEqual(h.points, { [ann]: 2, [cy]: 2 });
  const without = JSON.parse(JSON.stringify(s));
  without.episodes.find((e) => e.number === 4).bets = [];
  const bonus = (x) => Object.fromEntries(S.computeScores(x).map((r) => [r.playerId, r.bonus]));
  const [w, wo] = [bonus(s), bonus(without)];
  for (const p of [ann, bo, cy]) assert.equal(w[p] - wo[p], h.points[p] ?? 0, "the history is what the totals count");
  assert.ok(!(sideBetHistory(s, 3)?.episodes ?? []).some((e) => e.episode === 4), "nothing of Episode 4 before you've seen it");
  assert.equal(sideBetHistory(league("pickem"), CURSOR), null, "a pool never had them");
});
