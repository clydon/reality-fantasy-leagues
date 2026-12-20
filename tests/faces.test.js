// Everyone's face (BACKLOG 600, src/lib/faces.ts): what may be saved, the seed a face is drawn from, and one face each on a couch.
// Run: node --test tests/faces.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { BUNCH, BUNCH_PAGE, bunchFace, distinctFaces, faceSeed, isFaceChoice } = jiti("../src/lib/faces.ts");

test("a choice is the face your id makes, your initial, or one of the bunch", () => {
  assert.equal(isFaceChoice(null), true);
  assert.equal(isFaceChoice("initial"), true);
  assert.equal(isFaceChoice(bunchFace(BUNCH[0])), true);
  assert.equal(isFaceChoice("openPeeps:someone-else"), false, "a seed outside the bunch (another person's id) can't be worn");
  assert.equal(isFaceChoice("personas:peep-1"), false);
  assert.equal(isFaceChoice(""), false);
  assert.equal(isFaceChoice(7), false);
  assert.equal(isFaceChoice(undefined), false);
});

test("the seed: your id by default, the bunch's when picked, none for your initial", () => {
  assert.equal(faceSeed("u1", null), "u1");
  assert.equal(faceSeed("u1", undefined), "u1");
  assert.equal(faceSeed("u1", "initial"), null);
  assert.equal(faceSeed("u1", "openPeeps:peep-7"), "peep-7");
});

test("the bunch pages: every face on one page, the picker's 23 at a time", () => {
  assert.equal(new Set(BUNCH).size, BUNCH.length);
  assert.ok(BUNCH.length > BUNCH_PAGE * 3);
});

test("one face each on a couch: the second to wear a face goes back to their own", () => {
  const f = distinctFaces([
    { id: "a", face: "openPeeps:peep-3" },
    { id: "b", face: "openPeeps:peep-3" },
    { id: "c", face: "initial" },
    { id: "d", face: "initial" },
    { id: "e", face: null },
  ]);
  assert.equal(f.get("a"), "openPeeps:peep-3");
  assert.equal(f.get("b"), null, "b's face is the one b's id makes");
  assert.equal(f.get("c"), "initial");
  assert.equal(f.get("d"), "initial", "initials are letters on colours: two may have them");
  assert.equal(f.get("e"), null);
});
