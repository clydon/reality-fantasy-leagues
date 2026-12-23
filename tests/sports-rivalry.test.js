// A rivalry's game (src/lib/sports/rivalry.ts; docs/PLAN-sports-couch.md C1): its spec passes our check (the winner shown as it's
// picked, only a side may be) and is told from a call. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { RIVALRY_SPEC } = jiti("../src/lib/sports/rivalry.ts");
const { pickedKindOf } = jiti("../src/lib/sports/fan-call.ts");
const Spec = require("../src/lib/game/game-spec/index.js");

test("the rivalry's spec is a valid game of questions with public sides", () => {
  const spec = { ...structuredClone(RIVALRY_SPEC), span: { from: 1, to: 1 } };
  const problems = Spec.specProblems(spec, { sport: { league: "football/nfl" } }).filter((p) => /shown/.test(p.path ?? "") || /shown/i.test(p.problem));
  assert.deepEqual(problems, []);
  assert.equal(pickedKindOf(spec), "rivalry");
  assert.equal(pickedKindOf({ ask: [{ id: "winner", answer: "side" }] }), null);
});

test("a margin (a closest number) is never shown as it's picked", () => {
  const bad = structuredClone(RIVALRY_SPEC);
  bad.ask[1].shown = "picked";
  bad.span = { from: 1, to: 1 };
  assert.ok(Spec.specProblems(bad, { sport: { league: "football/nfl" } }).some((p) => /Only an answer from a short list/.test(p.problem)));
  const odd = structuredClone(RIVALRY_SPEC);
  odd.ask[0].shown = "always";
  odd.span = { from: 1, to: 1 };
  assert.ok(Spec.specProblems(odd, { sport: { league: "football/nfl" } }).some((p) => /shown: 'picked'/.test(p.problem)));
});
