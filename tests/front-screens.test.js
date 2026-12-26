/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// The phones on the front page have copies of the app's own screens in them (scripts/front/screens.js): what's kept of a screen is boxes, words, drawings and how they look,
// and nothing that was on it besides. Nothing of anybody's account, no way to run anything, and nobody in it but the front page's own five.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const DIR = path.join(__dirname, "..", "src", "front2", "kit", "screens");
const screens = fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => [f, JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"))]);
const htmlOf = (s) => [...s.drawings, ...Object.values(s.phones).flatMap((l) => l.flatMap((x) => (typeof x === "string" ? [x] : x.map(([, h]) => h))))];

for (const [f, s] of screens) {
  const html = htmlOf(s).join("\n");
  const all = `${html}\n${s.css}`;
  test(`${f}: only boxes, pictures and drawings`, () => {
    const tags = new Set([...html.matchAll(/<([a-zA-Z]+)/g)].map((m) => m[1]));
    for (const t of ["a", "script", "style", "iframe", "input", "button", "form", "link", "meta", "video", "object", "foreignObject", "use"]) assert.ok(!tags.has(t), `a <${t}>`);
    const names = new Set([...html.matchAll(/ ([a-zA-Z:-]+)="/g)].map((m) => m[1]));
    for (const n of names) assert.ok(!/^(on|data-|aria-)|^(href|xlink:href|name|title|role|tabindex|srcset)$/.test(n), `an attribute called ${n}`);
    for (const m of html.matchAll(/ id="([^"]*)"/g)) assert.match(m[1], /^[a-z]_g\d+$/, "a drawing's own name, made here");
  });
  test(`${f}: no address, key or account`, () => {
    assert.ok(!/https?:|localhost|127\.0\.0|javascript:|data:/i.test(all), "an address");
    assert.ok(!/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i.test(all), "an id");
    assert.ok(!/zt[_-]|@[\w.]+\.\w/i.test(all), "a name from the fixture, or an email");
    for (const m of html.matchAll(/(?:src="|url\()([^")]+)/g)) assert.match(m[1], /^(a\/[\w./-]+\.(svg|webp)|#[a-z]_g\d+)$/, "a picture that isn't the front page's");
  });
  test(`${f}: every change has somewhere to go`, () => {
    for (const l of Object.values(s.phones)) {
      if (s.states.length) assert.equal(l.length, s.states.length);
      assert.equal(typeof l[0], "string");
      for (const x of l.slice(1)) for (const [at, h] of x) assert.ok(/^(\d+(\.\d+)*)?$/.test(at) && typeof h === "string");
    }
  });
}
test("the party: no player's name", () => {
  const s = screens.find(([f]) => f === "party.json");
  if (s) assert.ok(!/>[^<]*\b[A-Z]\.\s?[A-Z][a-z]+/.test(htmlOf(s[1]).join("\n")));
});
