/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// The shows on /play's door (src/lib/game/on-next.ts): competitions first, then reality, each once by its next one, and nothing else that's on.
const test = require("node:test");
const assert = require("node:assert/strict");
const { onNext, whenOn } = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src") } })("../src/lib/game/on-next.ts");
const NOW = new Date(2026, 11, 27, 11, 0).getTime();
const H = 3_600_000;
let n = 0;
const on = (name, kind, hours, more = {}) => ({ tvmazeId: more.id ?? ++n, name, network: "CBS", country: "US", type: null, art: null, weight: 50, airAt: new Date(NOW + hours * H).toISOString(), runtimeMin: 60, season: 1, numbers: [2], binge: false, competition: kind === "competition", pick: kind && { kind, rank: 5, ...(more.thin && { thin: true }) }, ...more });

test("competitions in the order they come on, then reality; no drama, award show or filler; one a show", () => {
  const list = [on("Real", "reality", 9), on("Late comp", "competition", 57), on("Comp", "competition", 33, { id: 900 }), on("Comp", "competition", 57, { id: 900 }), on("Drama", "trending", 9), on("Awards", "award", 9), on("Filler", "reality", 9, { thin: true }), on("Junk", null, 9)];
  assert.deepEqual(onNext(list, NOW).map((x) => x.name), ["Comp", "Late comp", "Real"]);
});
test("what's over isn't there, what's on is, and nothing past a week", () => {
  assert.deepEqual(onNext([on("Over", "competition", -2), on("On", "competition", -0.5), on("Far", "competition", 24 * 8), on("Dropped", "competition", -6, { binge: true, numbers: [3, 4] })], NOW).map((x) => x.name).sort(), ["Dropped", "On"]);
});
test("a full week of competitions still has two of reality in it", () => {
  const list = [...Array.from({ length: 9 }, (_, i) => on(`C${i}`, "competition", 9 + i)), ...Array.from({ length: 4 }, (_, i) => on(`R${i}`, "reality", 9 + i))];
  assert.deepEqual(onNext(list, NOW).map((x) => x.name), ["C0", "C1", "C2", "C3", "R0", "R1"]);
});
test("when it's on, by this phone's clock", () => {
  const at = (d, h) => new Date(2026, 11, 27 + d, h).getTime();
  assert.equal(whenOn(at(0, 20), false, NOW), "Tonight, 8 PM");
  assert.equal(whenOn(at(0, 14), false, NOW), "Today, 2 PM");
  assert.equal(whenOn(at(1, 21), false, NOW), "Tomorrow, 9 PM");
  assert.equal(whenOn(at(3, 20), false, NOW), "Wed, 8 PM");
  assert.equal(whenOn(at(3, 0), true, NOW), "Wed");
  assert.equal(whenOn(at(0, 3), true, NOW), "Today");
  assert.equal(whenOn(NOW - H / 2, false, NOW), "On now");
});
