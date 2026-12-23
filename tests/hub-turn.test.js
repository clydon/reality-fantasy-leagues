/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// From one channel to the next on the new Home (src/new/hub/channels/turn.ts): where each part stands on the way, and what letting go means.
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { createJiti } = require("jiti");
const jiti = createJiti(__filename, { alias: { "@": path.join(__dirname, "..", "src") }, jsx: true });
const { poseAt, letGo, eased } = jiti("../src/new/hub/channels/turn.ts");

const W = 390;
const px = (p) => Number(/translate3d\((-?[\d.]+)px/.exec(p.transform)[1]);

test("at rest the one on screen is whole and in its place, and the one beside it out of sight", () => {
  for (const part of ["far", "near", "name", "words"]) {
    const at = poseAt(part, 0, W, false, false);
    assert.equal(px(at), 0, part);
    assert.equal(at.opacity, 1, part);
    for (const u of [1, -1]) assert.equal(poseAt(part, u, W, true, false).opacity, 0, part);
  }
  assert.equal(poseAt("edge", 0, W, false, false).opacity, 1);
  assert.equal(poseAt("dim", 0, W, false, false).opacity, 0);
});

test("the nearer a part is, the further it goes for the same thumb", () => {
  const at = (part) => -px(poseAt(part, -0.4, W, false, false));
  assert.ok(at("near") > at("name") && at("name") > at("far") && at("far") > 0);
  assert.equal(at("name"), 0.4 * W);
});

test("half way there's something to read: the words of both, side by side, neither gone", () => {
  for (let u = 0.05; u < 1; u += 0.05) {
    const [leaving, coming] = [poseAt("words", -u, W, false, false), poseAt("words", 1 - u, W, true, false)];
    assert.ok(Math.abs(px(coming) - px(leaving) - W) < 0.1);
    assert.ok(leaving.opacity > 0.3 && coming.opacity > 0.3);
  }
});

test("one picture comes in over the other, which stays whole under it: the dark behind never shows", () => {
  for (const u of [0.2, 0.5, 0.8]) {
    assert.equal(poseAt("far", -u, W, false, false).opacity, 1);
    assert.ok(Math.abs(poseAt("far", 1 - u, W, true, false).opacity - u) < 1e-9);
  }
});

test("a poster somebody's in never goes dim", () => assert.equal(poseAt("dim", 1, W, false, true).opacity, 0));

test("letting go: by how far, by how fast, never more than one", () => {
  assert.equal(letGo(-100, 0, -100, W, 0), 0);
  assert.equal(letGo(-200, 0, -200, W, 0), 1);
  assert.equal(letGo(200, 0, 200, W, 0), -1);
  assert.equal(letGo(-40, -0.6, -40, W, 0), 1);
  assert.equal(letGo(-300, -9, -300, W, 0), 1);
  // Pulled back at the last moment, and a slip of the thumb.
  assert.equal(letGo(-200, 0.8, -200, W, 0), 0);
  assert.equal(letGo(-8, -2, -8, W, 0), 0);
});

test("caught on its way: a second flick the same way goes past the one it was coming to; one the other way takes it back", () => {
  // Coming to rest from the right (60 px short of it), flicked on again.
  assert.equal(letGo(30, -1, -30, W, -1), 1);
  assert.equal(letGo(30, -1, -30, W, 0), 0);
});

test("where a slide is, for a finger that catches it: from nothing to all of it, never back", () => {
  let was = 0;
  for (let p = 0; p <= 1.0001; p += 0.05) {
    const at = eased(p);
    assert.ok(at >= was - 1e-6 && at <= 1);
    was = at;
  }
  assert.equal(eased(0), 0);
  assert.equal(eased(1), 1);
  assert.ok(eased(0.3) > 0.7);
});
