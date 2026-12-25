// Everyone's face (BACKLOG 600, src/lib/faces.ts; release 1.3's animals): what may be saved, how an old choice reads, the default from
// an id, and one animal each on a couch (the user, 2026-12-21: "If there's only a set number of options make sure the UI doesn't repeat
// them").
// Run: node --test tests/faces.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { ANIMALS, BUNCH, BOT_FACE, bunchFace, choiceOf, defaultAnimal, distinctFaces, faceSeed, faceSrc, isFaceChoice, resolveFaces, resolveNear } = jiti("../src/lib/faces.ts");

test("the animals: forty or more, each once, each a file the app ships; the robot is never one of them", () => {
  assert.ok(ANIMALS.length >= 40);
  assert.equal(new Set(ANIMALS).size, ANIMALS.length, "no animal twice");
  assert.deepEqual([...BUNCH], [...ANIMALS], "the picker lists the animals");
  assert.ok(!ANIMALS.includes(BOT_FACE), "a person never wears the robot");
  for (const a of [...ANIMALS, BOT_FACE]) assert.ok(fs.existsSync(path.join(__dirname, "..", "public", faceSrc(a))), `${a}'s drawing`);
  assert.ok(fs.existsSync(path.join(__dirname, "..", "public", "art", "faces", "animals-v1", "LICENSE.txt")), "Microsoft's MIT licence beside them");
});

test("a choice is your default (null), your initial, or one of the animals", () => {
  assert.equal(isFaceChoice(null), true);
  assert.equal(isFaceChoice("initial"), true);
  assert.equal(isFaceChoice(bunchFace("fox")), true);
  assert.equal(isFaceChoice("animal:robot"), false, "the robot is a computer player's");
  assert.equal(isFaceChoice("animal:someone-else"), false);
  assert.equal(isFaceChoice("openPeeps:peep-7"), false, "Open Peeps went in 1.3");
  assert.equal(isFaceChoice(""), false);
  assert.equal(isFaceChoice(7), false);
  assert.equal(isFaceChoice(undefined), false);
});

test("an Open Peeps face kept from before 1.3 reads as your default animal, with no migration", () => {
  assert.equal(choiceOf("openPeeps:peep-7"), null);
  assert.equal(choiceOf("animal:owl"), "animal:owl");
  assert.equal(choiceOf("initial"), "initial");
  assert.equal(faceSeed("u1", "openPeeps:peep-7"), defaultAnimal("u1"));
});

test("the seed: your id's animal by default, the one you picked, none for your initial", () => {
  assert.equal(faceSeed("u1", null), defaultAnimal("u1"));
  assert.equal(faceSeed("u1", undefined), defaultAnimal("u1"));
  assert.equal(faceSeed("u1", "initial"), null);
  assert.equal(faceSeed("u1", "animal:penguin"), "penguin");
  assert.ok(ANIMALS.includes(defaultAnimal("anyone")));
  assert.equal(defaultAnimal("same-id"), defaultAnimal("same-id"), "the same id, the same animal");
});

test("one animal each: a picked one is its picker's, defaults take their id's or the next free one, initials may repeat", () => {
  // Two ids whose default is the same animal.
  const ids = Array.from({ length: 400 }, (_, i) => `id-${i}`);
  const first = ids.find((x) => defaultAnimal(x) === defaultAnimal(ids[0]) && x !== ids[0]);
  const f = resolveFaces([
    { id: ids[0], face: null },
    { id: first, face: null },
    { id: "p", face: "animal:owl" },
    { id: "q", face: "animal:owl" },
    { id: "r", face: "initial" },
    { id: "s", face: "initial" },
    { id: "t", face: "openPeeps:peep-3" },
  ]);
  const animals = [...f.values()].filter((x) => x !== "initial");
  assert.equal(new Set(animals).size, animals.length, "no animal twice");
  assert.equal(f.get("p"), "animal:owl", "p picked it first (sorted ids)");
  assert.notEqual(f.get("q"), "animal:owl", "q's goes back to a default");
  assert.equal(f.get("r"), "initial");
  assert.equal(f.get("s"), "initial", "initials are letters on colours: two may have them");
  const [a, b] = [ids[0], first].sort();
  assert.equal(f.get(a), bunchFace(defaultAnimal(a)), "the first (by id) keeps their id's animal");
  assert.notEqual(f.get(b), bunchFace(defaultAnimal(b)), "the second takes the next free one");
  assert.ok(f.get("t").startsWith("animal:"), "an old Open Peeps pick is a default animal");
});

test("the same people resolve the same way whatever order they come in", () => {
  const people = Array.from({ length: 12 }, (_, i) => ({ id: `u${i}`, face: i % 4 === 0 ? "animal:fox" : null }));
  const one = resolveFaces(people);
  const two = resolveFaces([...people].reverse());
  assert.deepEqual([...one].sort(), [...two].sort());
});

test("a couch with more people than animals: once the animals run out, the initial", () => {
  const people = Array.from({ length: ANIMALS.length + 3 }, (_, i) => ({ id: `x${String(i).padStart(3, "0")}`, face: null }));
  const f = resolveFaces(people);
  const animals = [...f.values()].filter((x) => x !== "initial");
  assert.equal(animals.length, ANIMALS.length, "every animal worn once");
  assert.equal(new Set(animals).size, ANIMALS.length);
  assert.equal([...f.values()].filter((x) => x === "initial").length, 3);
});

test("a page's faces: everyone already drawn keeps theirs, a stranger takes a free one", () => {
  const f = distinctFaces([
    { id: "a", face: "animal:fox" },
    { id: "b", face: "animal:owl" },
    { id: "z", face: undefined },
  ]);
  assert.equal(f.get("a"), "animal:fox");
  assert.equal(f.get("b"), "animal:owl");
  assert.ok(!["animal:fox", "animal:owl"].includes(f.get("z")));
});

test("whoever's only passing gives way: a stranger who picked the dog too makes nobody of yours another animal", () => {
  const own = [{ id: "z-sam", face: "animal:dog" }, { id: "m-riley", face: null }, { id: "y-jo", face: "initial" }];
  const alone = resolveFaces(own);
  // (Their ids sort first, which among your own would give them the dog.)
  const f = resolveNear(own, [{ id: "a-dev", face: "animal:dog" }, { id: "b-zed", face: alone.get("m-riley") }, { id: "c-ann", face: "initial" }, { id: "d-lou", face: null }, { id: "z-sam", face: "animal:owl" }]);
  for (const [id, face] of alone) assert.equal(f.get(id), face, id);
  assert.equal(f.get("c-ann"), "initial", "a letter's anybody's");
  const animals = [...f.values()].filter((x) => x !== "initial");
  assert.equal(new Set(animals).size, animals.length, "one each");
  // One nobody has is theirs, as they picked it.
  const free = ANIMALS.map(bunchFace).find((a) => ![...alone.values()].includes(a));
  assert.equal(resolveNear(own, [{ id: "a-dev", face: free }]).get("a-dev"), free);
  assert.deepEqual([...resolveNear(own, [])], [...alone]);
});
