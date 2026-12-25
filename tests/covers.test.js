// Who's drawn on a kind's cover (src/new/covers/cast.ts), and that every kind has one: what a picture says of somebody is so, or it's nobody. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { castFor, faceAt, hexOf, inTurn, mixed, seatAt, sized, startAt } = jiti("../src/new/covers/cast.ts");
const { BASES } = require("../src/lib/game/start-gallery/index.js");
const { SPORT_BASES } = require("../src/lib/game/start-gallery/sports.js");
const { KIND_ORDER } = require("../src/lib/game/start-gallery/wall.js");

const one = (name, more = {}) => ({ name, first: name.split(" ")[0], photo: `${name}.jpg`, out: null, points: 3, ...more });
const CAST = [one("Ann A"), one("Ben B", { photo: null }), one("Cal C", { out: 2 }), one("Dee D", { out: 6, finish: "won" }), one("Eli E")];

test("still in as far as you've seen, whoever has a picture first; who you've seen go is the only one ever struck out", () => {
  const { people, gone } = castFor(CAST, { seen: 5 });
  assert.deepEqual(people.map((p) => p.name), ["Ann", "Dee", "Eli", "Ben"]);
  assert.deepEqual(gone.map((p) => p.name), ["Cal"]);
  assert.equal(gone[0].points, null);
});
test("before anybody's seen anything nobody's gone and nobody has a number; watched again from the start, everybody's in it", () => {
  assert.ok(castFor(CAST.filter((c) => c.out == null), { seen: 0 }).people.every((p) => p.points === null));
  const again = castFor(CAST, { seen: 9, again: true });
  assert.equal(again.people.length, 5);
  assert.equal(again.gone.length, 0);
  assert.ok(again.people.every((p) => p.points === null));
});
test("a cover never has the same person twice: past a small cast there's nobody", () => {
  const { people } = castFor(CAST.slice(0, 2), { seen: 3 });
  assert.deepEqual([0, 1, 2].map((i) => faceAt(people, 1, i)?.name ?? null), ["Ben", "Ann", null]);
  assert.equal(faceAt([], 0, 0), null);
});
test("covers side by side take different people", () => {
  const n = 14;
  for (let i = 1; i < 12; i++) assert.notEqual(startAt(KIND_ORDER[i], KIND_ORDER, n), startAt(KIND_ORDER[i - 1], KIND_ORDER, n));
  assert.ok(startAt("nobody-made-this", KIND_ORDER, n) < n);
  assert.equal(startAt("pool", KIND_ORDER, 0), 0);
});
test("a couch of one has the bots that make up its count beside it, then an empty seat", () => {
  const me = [{ id: "a", name: "A" }];
  assert.equal(seatAt(me, 1, 0).id, "a");
  assert.ok(seatAt(me, 1, 1).bot);
  assert.equal(seatAt(me, 1, 2), null);
  assert.equal(seatAt(me, 0, 1), null);
});
test("both teams are on every cover, and a league's best aren't all one position", () => {
  assert.deepEqual(inTurn([1, 2, 3], ["a"]), [1, "a", 2, 3]);
  assert.deepEqual(mixed(["q1", "q2", "q3", "r1", "w1", "r2"], (x) => x[0]), ["q1", "r1", "w1", "q2", "r2", "q3"]);
});
test("a team's colour is taken with its # or without", () => {
  assert.deepEqual(["#008e97", "008e97", null, undefined, ""].map(hexOf), ["008e97", "008e97", null, null, null]);
});
test("a player's picture is one size whatever he's drawn on, and nobody else's is touched", () => {
  assert.equal(sized("https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/1.png&w=160&h=160&scale=crop"), "https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/1.png&w=256&h=256&scale=crop");
  assert.equal(sized("/art/x.jpg?w=100"), "/art/x.jpg?w=100");
  assert.equal(sized(null), null);
});

test("every kind there is has a drawing of its own, on a show and on every sport: none falls back", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "src", "new", "covers", "draw.tsx"), "utf8");
  const drawn = new Set(src.slice(src.indexOf("export const DRAW"), src.indexOf("};", src.indexOf("export const DRAW"))).match(/\b[a-z0-9]+\b/g));
  const same = Object.fromEntries([...src.slice(src.indexOf("export const SAME")).matchAll(/"?([\w-]+)"?: "(\w+)"/g)].map((m) => [m[1], m[2]]));
  for (const id of [...BASES.map((b) => b.id), ...SPORT_BASES.map((b) => b.id), ...KIND_ORDER]) assert.ok(drawn.has(same[id] ?? id), `${id} has no cover`);
  for (const [id, to] of Object.entries(same)) assert.ok(drawn.has(to), `${id} is drawn as ${to}, which isn't`);
});
test("nothing on a cover is dashed, or names a show", () => {
  for (const f of ["draw.tsx", "cover.tsx", "parts.tsx"]) {
    const src = fs.readFileSync(path.join(__dirname, "..", "src", "new", "covers", f), "utf8");
    assert.ok(!/dashed|dotted|strokeDasharray/.test(src), f);
    assert.ok(!/(?<!sp-)survivor|below deck|castaway|tribal/i.test(src), f);
  }
});
