// Everyone's face (src/lib/faces.ts, src/lib/face): what may be saved and what's refused, how an old choice reads, what somebody who never made one is dealt, and
// that nobody's moves because of somebody else. Then the drawing: every part on every base, and nothing in it but what's on the lists.
// Run: node --test tests/faces.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const F = jiti("../src/lib/faces.ts");
const D = jiti("../src/lib/face/draw.ts");
const { colourName, PALETTE } = jiti("../src/lib/people.ts");
const { faceUri } = jiti("../src/new/ui/face-art.ts");

const shapeOf = (face) => face.replace("own:", "").split(".").slice(0, 2).join(".");
const baseOf = (face) => face.replace("own:", "").split(".")[0];

test("the parts: each once, and names that can be kept for good", () => {
  for (const xs of [D.BASES, D.TOP, D.EYES, D.MOUTH]) {
    assert.equal(new Set(xs).size, xs.length);
    for (const x of xs) assert.match(x, /^[a-z]{2,14}$/);
  }
  assert.ok(!D.BASES.includes(F.BOT_FACE), "a person can't be the robot");
});

test("a choice: a face made of the parts, none (null), or the initial somebody had", () => {
  for (const ok of [null, "initial", "own:cat.duck.shades.gum", "own:woman.long.starshades.smile", "own:older.sides.side.mustache", "own:woman.hijab.open.smile", "own:man.turban.happy.beard"]) assert.equal(F.isFaceChoice(ok), true, String(ok));
  const no = [
    undefined, "", 7, {}, [], ["own:cat.duck.shades.gum"], "animal:fox", "openPeeps:peep-7", "own:", "own:cat", "own:cat.duck.shades", "own:cat.duck.shades.gum.", "own:cat.duck.shades.gum.gum",
    "cat.duck.shades.gum", "own:CAT.duck.shades.gum", " own:cat.duck.shades.gum", "own:bot.none.open.flat", "own:robot.none.open.flat", "own:bot.viking.sharp.teeth",
    // Not on that head.
    "own:cat.long.shades.gum", "own:frog.crop.open.smile", "own:cat.sides.open.smile", "own:cat.hijab.open.smile", "own:toast.turban.open.smile",
    // Somebody trying.
    'own:cat.duck.shades.<script>alert(1)</script>', 'own:"/><image href="x" onerror="alert(1)">.duck.shades.gum', "own:__proto__.none.open.smile", "own:constructor.none.open.smile", "own:cat.constructor.open.smile",
    `own:${"a".repeat(1000)}`, `own:cat.duck.shades.gum${" ".repeat(1000)}`,
  ];
  for (const x of no) {
    assert.equal(F.isFaceChoice(x), false, String(x).slice(0, 60));
    assert.equal(F.choiceOf(x), null);
  }
});

test("a choice from before reads as none, with no migration: the face their id is dealt", () => {
  for (const old of ["animal:fox", "openPeeps:peep-7", "anything"]) assert.equal(F.faceSeed("u1", old), F.dealtFace("u1"));
  assert.equal(F.faceSeed("u1", null), F.dealtFace("u1"));
  assert.equal(F.faceSeed("u1", "initial"), null);
  assert.equal(F.faceSeed("u1", "own:tv.egg.happy.smile"), "tv.egg.happy.smile");
});

test("what's dealt: a face somebody could have made, never a person's, and the same one for good", () => {
  // Written down: if this one changes, so has the face of everybody who never made theirs.
  assert.equal(F.dealtFace("abc"), "fox.hardhat.open.blower");
  const seen = new Set();
  for (let i = 0; i < 4000; i++) {
    const code = F.dealtFace(`id-${i}`);
    assert.ok(F.isFaceChoice(F.ownFace(code)), code);
    assert.ok(!D.isHuman(baseOf(code)), "nobody's looks are guessed");
    seen.add(baseOf(code));
  }
  assert.ok(seen.size >= 14);
});

test("thirty people on one couch who never made one: all told apart by who they are and what's on top", () => {
  for (let couch = 0; couch < 200; couch++) {
    const f = F.resolveFaces(Array.from({ length: 30 }, (_, i) => ({ id: `c${couch}-${i}`, face: i % 5 ? null : "animal:fox" })));
    assert.equal(new Set([...f.values()].map(shapeOf)).size, 30);
  }
});

test("a face somebody made is theirs even when a friend's is the same; one that's dealt makes way for it", () => {
  const id = "z-dealt", theirs = F.dealtFace(id);
  const f = F.resolveFaces([{ id: "a", face: "own:frog.party.open.tongue" }, { id: "b", face: "own:frog.party.open.tongue" }, { id: "c", face: F.ownFace(theirs) }, { id, face: null }, { id: "d", face: "initial" }, { id: "e", face: "initial" }]);
  assert.equal(f.get("a"), f.get("b"));
  assert.equal(f.get("c"), F.ownFace(theirs));
  assert.equal(f.get(id), F.ownFace(F.dealtFace(id, 1)), "their next");
  assert.deepEqual([f.get("d"), f.get("e")], ["initial", "initial"]);
});

test("nobody's face moves as a list reorders", () => {
  const people = Array.from({ length: 40 }, (_, i) => ({ id: `u${i}`, face: i % 4 ? null : F.ownFace(F.dealtFace(`u${i + 1}`)) }));
  assert.deepEqual([...F.resolveFaces(people)].sort(), [...F.resolveFaces([...people].reverse())].sort());
});

test("whoever's only passing gives way: a stranger never makes somebody of yours another face", () => {
  const own = [{ id: "z-sam", face: "own:cat.none.open.smile" }, { id: "m-riley", face: null }, { id: "y-jo", face: "initial" }];
  const alone = F.resolveFaces(own);
  // One dealt the very one Riley was, whose id would go first among your own; and one who made it.
  let twin = 0;
  while (shapeOf(F.dealtFace(`a${twin}`)) !== shapeOf(alone.get("m-riley"))) twin++;
  const f = F.resolveNear(own, [{ id: `a${twin}`, face: null }, { id: "b-zed", face: alone.get("m-riley") }, { id: "z-sam", face: "own:tv.egg.happy.smile" }]);
  for (const [id, face] of alone) assert.equal(f.get(id), face, id);
  assert.notEqual(shapeOf(f.get(`a${twin}`)), shapeOf(alone.get("m-riley")));
  assert.equal(f.get("b-zed"), alone.get("m-riley"), "made is made");
  assert.deepEqual([...F.resolveNear(own, [])], [...alone]);
});

test("another base in the same clothes: a hat stays on, and every face it comes to can be kept", () => {
  assert.equal(F.onto({ base: "cat", hair: "cap", eyes: "open", mouth: "smile" }, "woman").hair, "cap");
  assert.equal(F.onto({ base: "cat", hair: "none", eyes: "open", mouth: "smile" }, "woman").hair, "long");
  assert.equal(F.onto({ base: "woman", hair: "afro", eyes: "open", mouth: "smile" }, "man").hair, "afro");
  assert.equal(F.onto({ base: "older", hair: "sides", eyes: "open", mouth: "smile" }, "toast").hair, "none");
  for (const from of D.BASES) for (const hair of D.topsOf(from)) for (const to of D.BASES) assert.ok(F.partsOf(F.codeOf(F.onto({ base: from, hair, eyes: "open", mouth: "smile" }, to))), `${from} in ${hair} to ${to}`);
  let n = 0;
  const roll = () => ((n = (n * 16807 + 11) % 2147483647) / 2147483647);
  const skin = new Set(["Coral", "Brick", "Peach", "Copper", "Rust", "Sand", "Cocoa", "Cream", "Moss", "Pebble"]);
  for (let i = 0; i < 4000; i++) {
    const x = F.anyFace(roll);
    assert.ok(F.partsOf(F.codeOf(x)), "Shuffle");
    assert.ok(!["hijab", "turban"].includes(x.hair), "what's worn for faith is only ever picked");
    assert.ok(!(D.isHuman(x.base) && skin.has(colourName(x.colour))), "a person's never shuffled into a color that could be skin");
  }
});

test("the drawing: every part on every base comes out whole, in numbers and the person's color alone", () => {
  const clean = (svg, of) => {
    assert.ok(!/NaN|undefined|null|Infinity/.test(svg), of);
    assert.ok(!/<script|<image|<foreignObject|href|\son\w+=/i.test(svg), of);
    assert.equal((svg.match(/<g[ >]/g) ?? []).length, (svg.match(/<\/g>/g) ?? []).length, of);
  };
  for (const base of [...D.BASES, D.BOT]) {
      const tops = base === D.BOT ? D.TOP : D.topsOf(base);
      for (const hair of tops) clean(D.faceSvg({ base, hair, eyes: "open", mouth: "smile", colour: "#5089c9" }), `${base} ${hair}`);
      for (const eyes of D.EYES) clean(D.faceSvg({ base, hair: "none", eyes, mouth: "smile", colour: "#5089c9" }), `${base} ${eyes}`);
      for (const mouth of D.MOUTH) clean(D.faceSvg({ base, hair: "none", eyes: "open", mouth, colour: "#5089c9" }), `${base} ${mouth}`);
    }
});

test("nothing anybody sends gets into the picture: a seed or a color that isn't one draws the plainest there is", () => {
  const bad = '"/><script>alert(1)</script>';
  for (const [seed, colour] of [[bad, "#5089c9"], [`cat.${bad}.open.smile`, "#5089c9"], [`bot.${bad}.open.smile`, "#5089c9"], ["cat.duck.shades.gum", bad], ["cat.duck.shades.gum", "red"], ["x".repeat(1000), null]]) {
    const uri = faceUri(seed, colour, 32);
    assert.match(uri, /^data:image\/svg\+xml,/);
    assert.ok(!/script|alert|red"/.test(decodeURIComponent(uri)), seed.slice(0, 40));
  }
  assert.equal(faceUri("cat.duck.shades.gum", "#5089c9", 32), faceUri("cat.duck.shades.gum", "#5089c9", 20), "drawn once for every small one");
  assert.notEqual(faceUri("cat.duck.shades.gum", "#5089c9", 32), faceUri("cat.duck.shades.gum", "#5089c9", 64), "a large one stands back");
  for (const c of PALETTE) assert.notEqual(D.groundOf(c.hex), c.hex);
});

test("the party's computers are robots, no two alike", () => {
  const { COMPUTERS } = jiti("../src/play/computers.ts");
  assert.equal(new Set(COMPUTERS.map((c) => c.face)).size, COMPUTERS.length);
  assert.equal(new Set(COMPUTERS.map((c) => c.colour)).size, COMPUTERS.length);
  for (const c of COMPUTERS) {
    const [base, hair, eyes, mouth] = c.face.split(".");
    assert.deepEqual([base, D.TOP.includes(hair), D.EYES.includes(eyes), D.MOUTH.includes(mouth)], [D.BOT, true, true, true], c.name);
    assert.equal(F.partsOf(c.face), null, "and nobody can be one");
  }
});
