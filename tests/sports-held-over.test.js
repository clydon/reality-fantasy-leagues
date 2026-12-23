// A game held from you is on, and over, by the clock alone (src/lib/sports/hide.ts isOn, isOver): nothing listed, counted or offered by them can
// change as it ends. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { isOn, isOver, gameScoreFor } = jiti("../src/lib/sports/hide.ts");

const H = 3_600_000;
const at = "2026-12-23T20:15:00Z";
const start = Date.parse(at);
const states = { on: { at, state: "in", final: false }, over: { at, state: "post", final: true } };

test("held, a game on and the same game over are told alike at every hour", () => {
  for (let h = -2; h < 48; h += 0.25) {
    const now = start + h * H;
    if (h < 0) continue;
    assert.equal(isOn(states.on, true, now), isOn(states.over, true, now), `${h} h after it started`);
    assert.equal(isOver(states.on, true, now), isOver(states.over, true, now), `${h} h after it started`);
    const say = (g) => gameScoreFor({ id: "1", ...g }, { hidden: true, shown: false, recording: false, place: null, windowFrom: null }, now).when;
    assert.equal(say(states.on), say(states.over));
    assert.match(say(states.over), /^Started/);
  }
  assert.equal(isOn(states.over, true, start + 2 * H), true);
  assert.equal(isOver(states.on, true, start + 5 * H), true);
});

test("yours to see, it goes by its own state", () => {
  assert.equal(isOn(states.on, false, start + 9 * H), true);
  assert.equal(isOver(states.over, false, start + H), true);
  assert.equal(isOn({ at, state: "pre", final: false }, false, start - H), false);
});
