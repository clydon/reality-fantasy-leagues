/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// The shows on /play's door (src/lib/game/on-next.ts): competitions first, then reality, each once by its next one, and nothing else that's on.
const test = require("node:test");
const assert = require("node:assert/strict");
const { comingUp, whenOn } = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src") } })("../src/lib/game/on-next.ts");
const NOW = new Date(2026, 11, 27, 11, 0).getTime();
const H = 3_600_000;
let n = 0;
const on = (name, kind, hours, more = {}) => ({ tvmazeId: more.id ?? ++n, name, network: "CBS", country: "US", type: null, art: null, weight: 50, airAt: new Date(NOW + hours * H).toISOString(), runtimeMin: 60, season: 1, numbers: [2], binge: false, competition: kind === "competition", pick: kind && { kind, rank: 5, ...(more.thin && { thin: true }) }, ...more });

const names = (o) => comingUp({ week: [], starting: [], known: new Map(), now: NOW, ...o }).map((x) => x.name);
const soon = (id, name, kind, days) => ({ tvmazeId: id, name, kind, at: NOW + days * 24 * H, any: true });

test("competitions, then reality, the best known first and not the nearest; no drama, award show or filler; one a show", () => {
  const week = [on("Real", "reality", 9), on("Nobody's", "competition", 9), on("Comp", "competition", 33, { id: 900 }), on("Comp", "competition", 57, { id: 900 }), on("Drama", "trending", 9), on("Awards", "award", 9), on("Filler", "reality", 9, { thin: true }), on("Junk", null, 9)];
  assert.deepEqual(names({ week, starting: [soon(901, "Big one", "competition", 18)], known: new Map([[901, 0], [900, 4]]) }), ["Big one", "Comp", "Nobody's", "Real"]);
});
test("what's over isn't there, what's on is; nothing past a week that isn't a start, and no start past six", () => {
  const week = [on("Over", "competition", -2), on("On", "competition", -0.5), on("Far", "competition", 24 * 8), on("Dropped", "competition", -6, { binge: true, numbers: [3, 4] })];
  assert.deepEqual(names({ week, starting: [soon(1, "Begun", "competition", -5), soon(2, "In five weeks", "competition", 35), soon(3, "In seven", "competition", 49)] }).sort(), ["Dropped", "In five weeks", "On"]);
});
test("a full week of competitions still has two of reality in it", () => {
  const week = [...Array.from({ length: 9 }, (_, i) => on(`C${i}`, "competition", 9 + i)), ...Array.from({ length: 4 }, (_, i) => on(`R${i}`, "reality", 9 + i))];
  assert.deepEqual(names({ week }), ["C0", "C1", "C2", "C3", "R0", "R1"]);
});
test("a start that's in the listings has its hour, and is once", () => {
  const [x, ...more] = comingUp({ week: [on("Show", "competition", 33, { id: 7, numbers: [1] })], starting: [{ ...soon(7, "Show", "competition", 0), at: NOW + 30 * H }], known: new Map(), now: NOW });
  assert.ok(!more.length && x.starts && !x.any);
});
test("when it's on, by this phone's clock", () => {
  const at = (d, h) => new Date(2026, 11, 27 + d, h).getTime();
  assert.equal(whenOn({ at: at(0, 20), any: false }, NOW), "Tonight, 8 PM");
  assert.equal(whenOn({ at: at(0, 14), any: false }, NOW), "Today, 2 PM");
  assert.equal(whenOn({ at: at(1, 21), any: false }, NOW), "Tomorrow, 9 PM");
  assert.equal(whenOn({ at: at(3, 20), any: false }, NOW), "Wed, 8 PM");
  assert.equal(whenOn({ at: at(3, 0), any: true }, NOW), "Wed");
  assert.equal(whenOn({ at: at(0, 3), any: true }, NOW), "Today");
  assert.equal(whenOn({ at: NOW - H / 2, any: false }, NOW), "On now");
  assert.equal(whenOn({ at: at(12, 20), any: false, starts: true }, NOW), "Starts Jan 8");
  assert.equal(whenOn({ at: at(3, 20), any: false, starts: true }, NOW), "Starts Wed, 8 PM");
  assert.equal(whenOn({ at: at(0, 20), any: false, starts: true }, NOW), "Starts tonight, 8 PM");
});
