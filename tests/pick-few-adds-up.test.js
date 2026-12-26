// "Pick a few" adds up (the user, 2026-12-25: "dump best since you're right it'll end in ties all the time"): anybody picks anybody, and what
// their three do at the question's table is added up, nobody right or wrong (game-spec answers.js worthIn). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../src/lib/game/game-spec/index.js");

const q = (settle, extra = {}) => ({ id: "few", ask: "Pick any three", answer: "person", shown: "picked", pick: 3, from: "cast", points: 1, asked: "each", closes: "start", settle: { by: "stat", take: "sum", ...settle }, ...extra });
const spec = (...a) => ({ spec: 1, span: { from: 1, to: 1 }, get: { by: "none" }, count: null, score: { by: "answers" }, rank: { by: "total" }, closes: "start", ask: [q(...a)] });
const HALF = { RECYDS: 0.1, REC: 0.5, RECTD: 6, FUML: -2 };
const game = (status, extra = {}) => ({ games: new Map([[1, { status, sides: [{ id: "a", score: 7 }, { id: "b", score: 3 }], teams: {}, lines: { wr1: { RECYDS: 87, REC: 6, RECTD: 1 }, wr2: { RECYDS: 43, REC: 4 }, rb1: { RECYDS: 12, REC: 2, FUML: 1 }, k1: {} }, ...extra }]]), names: new Map(), episodes: new Map(), from: 1, to: 1 });
const answers = [
  { playerId: "ann", answer: ["wr1", "wr2", "rb1"] },
  { playerId: "bo", answer: ["wr1", "k1", "nobody"] },
  { playerId: "cy", answer: ["rb1"] },
];
const earned = (question, facts) => Object.fromEntries(G.windowPoints(question, G.verdictOf(question, 1, facts), answers, facts));

test("three people's fantasy points added up by hand: 17.7 + 6.3 + 0.2; the same player on two teams counts for both", () => {
  // wr1: 8.7 + 3 + 6 = 17.7; wr2: 4.3 + 2 = 6.3; rb1: 1.2 + 1 - 2 = 0.2.
  assert.deepEqual(earned(q({ points: HALF }), game("final")), { ann: 24.2, bo: 17.7, cy: 0.2 });
});

test("one stat alone: their yards added up", () => {
  assert.deepEqual(earned(q({ points: { RECYDS: 1 } }), game("final")), { ann: 142, bo: 87, cy: 12 });
});

test("nothing earned till the final; what everybody has so far is there live; called off counts for nobody", () => {
  const one = q({ points: HALF });
  assert.deepEqual(earned(one, game("in")), {});
  const live = G.verdictOf(one, 1, game("in"));
  assert.deepEqual([live.state, live.live.worth], ["waiting", { wr1: 17.7, wr2: 6.3, rb1: 0.2 }]);
  assert.equal(G.verdictOf(one, 1, game("off", { called: "postponed" })).state, "off");
  assert.equal(G.verdictOf(one, 1, game("final", { lines: {} })).state, "off", "a final with nobody's numbers counts for nobody");
});

test("a total under nothing takes it off; a goal is worth more by position", () => {
  assert.deepEqual(earned(q({ points: { FUML: -2 } }), game("final")), { ann: -2, cy: -2 });
  const facts = game("final", { lines: { d: { G: 1 }, f: { G: 1 } }, positions: { d: "DEF", f: "FWD" } });
  const v = G.verdictOf(q({ points: { G: 5 }, byPosition: { G: { DEF: 6, FWD: 4 } } }), 1, facts);
  assert.deepEqual(v.worth, { d: 6, f: 4 });
});

test("the spec: its table and nothing riding on it; the old rule (3 points for whoever has the most) still plays", () => {
  const ats = (s, ctx = null) => G.specProblems(s, ctx).map((p) => p.at);
  assert.deepEqual(ats(spec({ points: HALF })), []);
  assert.deepEqual(ats(spec({})), ["ask[0].settle.points"]);
  assert.ok(ats(spec({ points: HALF, stat: "RECYDS" })).includes("ask[0].settle.stat"));
  assert.ok(ats(spec({ points: HALF }, { share: "split" })).includes("ask[0].share"));
  const old = { ...spec({ points: HALF }), ask: [{ ...q({}), points: 3, settle: { by: "stat", stat: "RECYDS", take: "most" } }] };
  assert.deepEqual(ats(old), []);
  assert.deepEqual(Object.fromEntries(G.windowPoints(old.ask[0], G.verdictOf(old.ask[0], 1, game("final")), answers, game("final"))), { ann: 3, bo: 3 });
  assert.ok(ats({ ...old, ask: [{ ...old.ask[0], settle: { ...old.ask[0].settle, points: { RECYDS: 1 } } }] }).includes("ask[0].settle.points"));
});

test("said plainly: what they do adds up, and picks can be shared", () => {
  const d = G.describeSpec(spec({ points: HALF }), { part: { singular: "game", plural: "games" }, castaway: "player" });
  assert.match(d.sentence, /What they do adds up\./);
  const said = G.describeSpec(spec({ points: HALF }, { ask: "Pick any three: their fantasy points add up" }), { part: { singular: "game", plural: "games" }, castaway: "player" });
  assert.match(said.rules.join(" | "), /pick any three: their fantasy points add up\. You can pick the same ones as anybody else\./);
  assert.doesNotMatch(`${said.sentence} ${said.rules.join(" ")}`, /\(pick 3\)|What (they|your three) do adds up/, "said once");
  assert.ok(d.rules.some((r) => /What your three do adds up\. You can pick the same ones as anybody else\./.test(r)), d.rules.join(" | "));
  assert.doesNotMatch(d.rules.join(" "), /for each one right/);
});
