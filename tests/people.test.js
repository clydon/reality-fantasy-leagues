// A person's face, the pure half (docs/PLAN-new-design.md step 15 part 1; src/lib/people.ts): the palette a face can be,
// the colour someone chose winning over the one their id picks, and the id's colour staying what every face had before
// step 15 except where that was teal or gold, which left the palette on 2026-11-15 (gold means due, teal a win). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const P = jiti("../src/lib/people.ts");

const TEAL = "#35b5a5", GOLD = "#e0b23a";

// The colour every face had before step 15 (ui/bars.tsx avatarColour, by its id).
function before(id) {
  const old = [TEAL, "#a76bb0", "#f2804b", "#5089c9", GOLD, "#e86f9a"];
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return old[h % old.length];
}

/** How far apart two colours look: Oklab, a hundred from black to white. Under about five, two thin lines side by side read as one. */
function apart(a, b) {
  const lab = (h) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const [l, m, s] = [Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl), Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl), Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl)];
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  const [x, y] = [lab(a), lab(b)];
  return 100 * Math.hypot(...x.map((v, i) => v - y[i]));
}
const light = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
const against = (a, b) => ((x, y) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05))(light(a), light(b));

test("no two so close that their lines read as one; each seen on the app's ground, as a line, a word and under a letter", () => {
  for (const [i, a] of P.PALETTE.entries()) {
    for (const b of P.PALETTE.slice(i + 1)) assert.ok(apart(a.hex, b.hex) > 6, `${a.name} and ${b.name}: ${apart(a.hex, b.hex).toFixed(1)}`);
    assert.ok(against(a.hex, "#141822") >= 3, `${a.name} as a line`);
    assert.ok(against(P.colourAsText(a.hex), "#141822") >= 4.5, `${a.name} as a name in the talk: ${against(P.colourAsText(a.hex), "#141822").toFixed(2)}`);
    assert.ok(against(P.inkOn(a.hex), a.hex) >= 4.3, `a letter on ${a.name}: ${against(P.inkOn(a.hex), a.hex).toFixed(2)}`);
    assert.match(a.name, /^[A-Z][a-z]{1,9}$/, "a word that can follow Quick, or go in a username");
    assert.equal(P.colourName(a.hex), a.name);
  }
  // (Every one of them's in the order they're given out.)
  assert.deepEqual([...P.SPREAD].sort(), P.PALETTE.map((c) => c.hex).sort());
  assert.deepEqual(P.SPREAD.slice(0, 6), ["#a76bb0", "#f2804b", "#5089c9", "#e86f9a", "#8db85e", "#cfc8bb"], "given out first as they always were");
});

test("the palette: no gold or teal, each a lower-case hex the database's check takes", () => {
  assert.ok(P.PALETTE.length >= 21);
  for (const c of P.PALETTE) assert.match(c.hex, /^#[0-9a-f]{6}$/);
  assert.equal(new Set(P.PALETTE.map((c) => c.hex)).size, P.PALETTE.length);
  assert.ok(!P.isPaletteColour(TEAL) && !P.isPaletteColour(GOLD), "gold and teal can't be chosen any more");
  assert.ok(P.isPaletteColour("#8db85e"));
  assert.ok(!P.isPaletteColour("#123456"));
  assert.ok(!P.isPaletteColour("#8DB85E"), "upper case isn't one (the server stores them as the palette has them)");
  assert.ok(!P.isPaletteColour(null));
});

test("someone's colour: their choice, else the one their id picks; nobody's face is gold or teal", () => {
  const ids = ["2xq1fivk18uryht8zuzsd8xa", "abc", "zzzzzz", "user-1", ""];
  for (let i = 0; i < 400; i++) ids.push(`id-${i}-${(i * 7919).toString(36)}`);
  const slots = new Set();
  for (const id of ids) {
    const was = before(id);
    const now = P.colourOf(id);
    slots.add(was);
    if (was === TEAL) assert.equal(now, "#8db85e", `id ${id}: teal's slot is Sage`);
    else if (was === GOLD) assert.equal(now, "#f2804b", `id ${id}: gold's slot is Ember`);
    else assert.equal(now, was, `id ${id}: everyone else keeps their face`);
    assert.equal(P.colourOf(id, null), now);
    assert.equal(P.colourOf(id, "#cfc8bb"), "#cfc8bb");
    assert.equal(P.colourOf(id, "#000000"), now, "a colour off the palette is ignored");
    assert.equal(P.colourOf(id, TEAL), "#5089c9", "chose teal: the nearest hue left, Lake");
    assert.equal(P.colourOf(id, GOLD), "#f2804b", "chose gold: the nearest hue left, Ember");
  }
  assert.ok(slots.has(TEAL) && slots.has(GOLD), "the ids reach both retired slots");
});

test("everybody's color, the same one on every page: a chosen one is theirs, the rest are told apart, a stranger gives way", () => {
  const ids = Array.from({ length: 12 }, (_, i) => `id-${i}`);
  const people = ids.map((id, i) => ({ id, colour: i < 2 ? "#e86f9a" : null }));
  const c = P.resolveColours(people);
  assert.deepEqual([c.get("id-0"), c.get("id-1")], ["#e86f9a", "#e86f9a"], "both chose it");
  assert.equal(new Set([...c.values()]).size, 11, "and nobody else is like anybody");
  assert.deepEqual([...P.resolveColours([...people].reverse())].sort(), [...c].sort(), "whatever order they come in");
  // Alone in it, it's the one their id has always had.
  for (const id of ids) assert.equal(P.resolveColours([{ id, colour: null }]).get(id), P.colourOf(id));
  const near = P.resolveColours(people, [{ id: "a-stranger", colour: null }, { id: "id-3", colour: "#8590a6" }]);
  for (const [id, x] of c) assert.equal(near.get(id), x);
  // More of them than there are colors: everybody keeps their own.
  const crowd = Array.from({ length: P.PALETTE.length + 5 }, (_, i) => ({ id: `u${i}`, colour: null }));
  for (const [id, x] of P.resolveColours(crowd)) assert.equal(x, P.colourOf(id));
});

test("a stored choice as the palette has it today", () => {
  assert.equal(P.paletteColour("#a76bb0"), "#a76bb0");
  assert.equal(P.paletteColour(TEAL), "#5089c9");
  assert.equal(P.paletteColour(GOLD), "#f2804b");
  assert.equal(P.paletteColour("#123456"), null);
  assert.equal(P.paletteColour(null), null);
});

test("a picture's link carries its version", () => {
  assert.equal(P.pictureUrl("ab c", 1730000000000), "/api/people/ab%20c/picture?v=1730000000000");
});
