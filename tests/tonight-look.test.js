// What Tonight A 2.0 plays when it opens (src/new/show/tonight/look.ts decideLook): news since your last look on this device and nothing
// else; reduced motion a fade; a kept look that can't be read counts as none. Made-up values, no browser. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { decideLook } = jiti("../src/new/show/tonight/look.ts");

const now = { mark: 8, stage: "after", people: { a: 8, b: 6 } };
const on = { reduced: false };

test("a first look plays, with no number to roll from; the same look again is settled", () => {
  assert.deepEqual(decideLook(now, null, on), { look: "news", ride: false, priorMark: null, priorPeople: {} });
  assert.deepEqual(decideLook(now, now, on), { look: "settled", ride: false, priorMark: 8, priorPeople: { a: 8, b: 6 } });
});

test("your mark or the stage moving is news, from where you were", () => {
  const d = decideLook(now, { mark: 7, stage: "after", people: { a: 7, b: 6 } }, on);
  assert.equal(d.look, "news");
  assert.equal(d.priorMark, 7);
  assert.equal(d.priorPeople.a, 7);
  assert.equal(decideLook({ ...now, stage: "pre" }, now, on).look, "news");
});

test("only the couch moved: their faces ride, the page is settled; reduced motion, nothing rides", () => {
  const was = { ...now, people: { a: 8, b: 5 } };
  assert.deepEqual([decideLook(now, was, on).look, decideLook(now, was, on).ride], ["settled", true]);
  assert.deepEqual([decideLook(now, was, { reduced: true }).look, decideLook(now, was, { reduced: true }).ride], ["settled", false]);
});

test("reduced motion: news is a fade", () => {
  assert.equal(decideLook(now, null, { reduced: true }).look, "reduced");
});

test("a kept look that can't be read is none; one without its people still reads", () => {
  for (const bad of ["x", 4, {}, { mark: "8" }, []]) assert.equal(decideLook(now, bad, on).priorMark, null);
  assert.deepEqual(decideLook(now, { mark: 8, stage: "after" }, on).look, "settled");
});

test("the recordings' replay plays from one episode ago; settled wins over everything", () => {
  const d = decideLook(now, now, { reduced: false, replay: true });
  assert.deepEqual([d.look, d.priorMark, d.priorPeople.b], ["news", 7, 5]);
  assert.equal(decideLook({ ...now, stage: "pre" }, now, { reduced: false, replay: true }).priorMark, 8);
  assert.equal(decideLook(now, null, { reduced: false, settled: true }).look, "settled");
});
