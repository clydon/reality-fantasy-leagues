// A question that's up when the page is opened again (src/new/sports/midgame/still-up.ts), why one was called off in each sport's words (fact.ts), and a player's number out of a box score, which is
// what he's known by where there's no picture of him (parts.tsx Shot). The screen's own part is walked: scripts/dev-test/check-midgame.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { keepUp, stillUp } = jiti("../src/new/sports/midgame/still-up.ts");
const { whyWords } = jiti("../src/new/sports/midgame/fact.ts");
const { paceWords } = jiti("../src/lib/sports/ask-pace.ts");
const { numberIn } = jiti("../src/lib/sports/sport.ts");

const NOW = 1_800_000_000_000;
const storage = (kept = {}) => ({ kept, getItem: (k) => kept[k] ?? null, setItem: (k, v) => void (kept[k] = String(v)), removeItem: (k) => void delete kept[k] });
const withStorage = (s, run) => {
  const was = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { value: s, configurable: true });
  try {
    run();
  } finally {
    if (was) Object.defineProperty(globalThis, "localStorage", was);
    else delete globalThis.localStorage;
  }
};

test("one that's up is still up for what's left of its time, and no longer", () =>
  withStorage(storage(), () => {
    keepUp("a", { play: "q1", until: NOW + 40_000 });
    assert.deepEqual(stillUp("a", NOW + 10_000), { play: "q1", until: NOW + 40_000 });
    assert.equal(stillUp("a", NOW + 38_500), null, "no time to read it");
    assert.equal(stillUp("a", NOW + 90_000), null, "its time's gone");
    assert.equal(stillUp("b", NOW), null, "another game's");
  }));

test("one that was put away isn't brought back", () =>
  withStorage(storage(), () => {
    keepUp("c", { play: "q1", until: NOW + 40_000 });
    keepUp("c", null);
    assert.equal(stillUp("c", NOW), null);
    keepUp("c", { play: "q2", until: NOW + 60_000 });
    assert.equal(stillUp("c", NOW).play, "q2");
  }));

test("with storage shut it's kept for the visit; and what somebody else wrote there is nothing", () => {
  const shut = () => {
    throw new Error("shut");
  };
  withStorage({ getItem: shut, setItem: shut, removeItem: shut }, () => {
    keepUp("d", { play: "q1", until: NOW + 40_000 });
    assert.equal(stillUp("d", NOW).play, "q1");
  });
  for (const bad of ["null", "7", "{}", '{"play":1,"until":2}', "not json"]) withStorage(storage({ e: bad }), () => assert.equal(stillUp("e", NOW), null, bad));
});

test("a snap is football's alone", () => {
  const late = (league) => whyWords("late", { snap: !paceWords(league).began });
  assert.equal(late("football/nfl"), "The ball was snapped before anybody could answer");
  for (const league of ["basketball/nba", "hockey/nhl"]) assert.equal(late(league), "Play started again before anybody could answer");
  assert.equal(whyWords("hurt", { who: "Ovechkin", snap: false }), "Ovechkin’s hurt");
  assert.equal(whyWords(undefined, { snap: true }), null);
});

test("a number's his own, and none is none", () => {
  assert.deepEqual(numberIn({ athlete: { id: "1", jersey: "00" } }), { number: "00" });
  assert.deepEqual(numberIn({ athlete: { id: "1" } }), {});
  assert.deepEqual(numberIn({}), {});
});
