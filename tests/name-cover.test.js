// Covering names and Reddit's spoiler tags in the watch along's Reddit comments (src/new/ui/name-cover.ts; the user, 2026-12-20: "if
// reddit spoiler tags are used we can blur it … a setting to blur player names and tap to reveal"): which words name a cast member
// (full name, first, surname, a nickname, a possessive, one letter off; an everyday word only with a capital) and a comment in pieces.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { nameCover, nameWords, pieces } = jiti("../src/new/ui/name-cover.ts");

const show = (text, cover) => pieces(text, cover).map((p) => (p.kind === "plain" ? p.text : `[${p.kind}:${p.text}]`)).join("");

test("a name's words: whole, parts, a nickname in quotes or brackets", () => {
  assert.deepEqual(nameWords(["Kirby Smith", 'Jonathan "JP" Hilsabeck', "Robert (Boston Rob) Mariano", "Al Li"]).sort(), [
    "boston", "hilsabeck", "jonathan", "kirby", "mariano", "rob", "robert", "smith",
  ]);
});

test("names covered: first, surname, both as one, possessive, a near miss; nothing else", () => {
  const c = nameCover(["Kirby Smith", "Niyyah Hayes", "Will Jones"]);
  assert.equal(show("Kirby Smith is playing so well", c), "[name:Kirby Smith] is playing so well");
  assert.equal(show("kirby's game is great", c), "[name:kirby's] game is great");
  assert.equal(show("Niyah again!", c), "[name:Niyah] again!");
  assert.equal(show("Hayse said it", c), "[name:Hayse] said it");
  assert.equal(show("I will say Will is next", c), "I will say [name:Will] is next");
  assert.equal(show("nobody here", c), "nobody here");
});

test("spoiler tags covered, one line or several; names inside a spoiler aren't split out", () => {
  assert.equal(show("wow >!Kirby goes home!< tonight", null), "wow [spoiler:Kirby goes home] tonight");
  assert.equal(show(">!a\nb!< and >!c!<", null), "[spoiler:a\nb] and [spoiler:c]");
  const c = nameCover(["Kirby Smith"]);
  assert.equal(show(">!Kirby wins!< Smith", c), "[spoiler:Kirby wins] [name:Smith]");
  assert.equal(show("no tags > ! here", c), "no tags > ! here");
});

test("no names, no cover", () => {
  assert.equal(nameCover([]), null);
  assert.equal(nameCover(["Al"]), null);
});
