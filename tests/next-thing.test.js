// The one next thing on a hub that's still filling up (src/lib/hub/next-thing.ts): what, in what order, and when nothing's said.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { nextThing } = jiti("../src/lib/hub/next-thing.ts");

const show = (o = {}) => ({ seasonId: "s", label: "Survivor 51", following: true, kind: "competition", status: "airing", ready: true, binge: false, playable: true, airs: 10, played: false, ...o });
const ask = (o = {}) => nextThing({ shows: [show()], couch: null, due: false, away: new Set(), ...o });

test("nothing followed: what they watch, whatever else is so", () => {
  assert.deepEqual(ask({ shows: [] }), { kind: "show" });
  assert.deepEqual(ask({ shows: [show({ following: false })], couch: { others: ["Riley"], gamesOn: [] } }), { kind: "show" });
});

test("shows and nobody: who with, on the one that's on soonest; a couch of one is nobody", () => {
  const shows = [show({ seasonId: "a", label: "The Traitors 5", airs: 20 }), show({ seasonId: "b", airs: 10 })];
  assert.deepEqual(ask({ shows }), { kind: "people", label: "Survivor 51" });
  assert.deepEqual(ask({ couch: { others: [], gamesOn: [] } }), { kind: "people", label: "Survivor 51" });
});

test("somebody who watches alone says so, and is asked for a game instead; no to that, and nothing more", () => {
  assert.deepEqual(ask({ away: new Set(["people"]) }), { kind: "game", seasonId: "s", label: "Survivor 51", with: [] });
  assert.equal(ask({ away: new Set(["people", "game"]) }), null);
});

test("people here and no game: one, with them, on the soonest show that can have one", () => {
  const couch = { others: ["Riley", "Sam"], gamesOn: [] };
  const shows = [show({ seasonId: "talk", kind: "talk", airs: 1 }), show({ seasonId: "new", ready: false, airs: 2 }), show({ seasonId: "t", label: "The Traitors 5", airs: 3 })];
  assert.deepEqual(ask({ couch, shows }), { kind: "game", seasonId: "t", label: "The Traitors 5", with: ["Riley", "Sam"] });
  assert.equal(ask({ couch, shows: shows.slice(0, 2) }), null);
});

test("a game going on a show of theirs: nothing's asked, joined or not", () => {
  assert.equal(ask({ couch: { others: ["Riley"], gamesOn: ["s"] } }), null);
  assert.equal(ask({ couch: { others: ["Riley"], gamesOn: [] }, shows: [show({ played: true })] }), null);
});

test("never beside something that's due", () => {
  assert.equal(ask({ due: true }), null);
});

test("one that's over, and still theirs to watch, isn't over: a game can start where they are", () => {
  const left = [show({ status: "completed", airs: null, left: true })];
  assert.deepEqual(ask({ shows: left, away: new Set(["people"]) }), { kind: "game", seasonId: "s", label: "Survivor 51", with: [] });
  assert.equal(ask({ shows: [{ ...left[0], played: true }], away: new Set(["people"]) }), null);
});

test("everything of theirs is over: what's next, till it's put away", () => {
  const shows = [show({ status: "completed" })];
  assert.deepEqual(ask({ shows }), { kind: "over", label: "Survivor 51" });
  assert.equal(ask({ shows, away: new Set(["over"]) }), null);
});
