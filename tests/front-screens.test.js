/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// The phones on the front page have copies of the app's own screens in them (scripts/front/screens.js): what's kept of a screen is boxes, words, drawings and how they look,
// and nothing that was on it besides. Nothing of anybody's account, no way to run anything, and nobody in it but the front page's own five.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const DIR = path.join(__dirname, "..", "src", "front2", "kit", "screens");
const screens = fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => [f, JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"))]);
/** (A phone's first state is whole, or what's different from the first of the one it's `base`d on.) */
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
  test(`${f}: nothing of a page that's under what's shown`, () => {
    // (The show's own tabs are on every page of it, and on nothing that's over one: with a watch along up, there are none.)
    if (s.phones.along) assert.ok(!/>(Tonight|Episodes|Chat)<\/div>[^]*>Houseguests</.test(s.phones.along[0]) && !/results are in/.test(html));
  });
  test(`${f}: every change has somewhere to go`, () => {
    for (const l of Object.values(s.phones)) {
      if (s.states.length) assert.equal(l.length, s.states.length);
      for (const x of l.slice(Number(typeof l[0] === "string"))) for (const [at, h] of x) assert.ok(/^(\d+(\.\d+)*)?$/.test(at) && typeof h === "string");
    }
  });
}
test("the party: no player's name; and whoever's reading is You on everybody's phone", () => {
  for (const [f, s] of screens) {
    const html = htmlOf(s).join("\n");
    if (f !== "couch.json") assert.ok(!/>[^<]*\b[A-Z]\.\s?[A-Z][a-z]+/.test(html), f);
    assert.ok(!/\bAlex\b/.test(html), f);
    assert.equal(typeof s.phones[s.base][0], "string");
  }
});
test("the first shows anybody sees are the kind the app's best at", async () => {
  const { lineup, scripted } = await import("../src/front2/yours/lead.js");
  const { shows } = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "src", "front2", "shows.json"), "utf8"));
  for (const day of ["2026-12-26", "2027-02-01", "2027-06-15"]) {
    const l = lineup(shows, day);
    assert.ok(l.slice(0, 8).every((x) => !scripted(x)), `a scripted one in the first eight on ${day}`);
    assert.ok(l.some(scripted) && l.length === new Set(l).size, "and there are some later, nobody twice");
  }
});
