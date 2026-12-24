/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// How wide the app's page is (src/app/(new)/new.css --nd-col, src/new/ui/column.ts): all of a phone, whatever its width. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { columnOf } = require("jiti")(__filename, { interopDefault: true })("../src/new/ui/column.ts");

test("the page is as wide as the phone, and 390 px on anything from 600 up", () => {
  for (const w of [320, 360, 390, 393, 412, 430, 440, 599]) assert.equal(columnOf(w), w);
  for (const w of [600, 768, 1280, 2560]) assert.equal(columnOf(w), 390);
});

test("the stylesheet says the same", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "src", "app", "(new)", "new.css"), "utf8").replace(/\s+/g, " ");
  assert.match(css, /html:has\(\.nd\) \{ --nd-col: 100vw;/);
  assert.match(css, /@media \(min-width: 600px\) \{ html:has\(\.nd\) \{ --nd-col: 390px; \} \}/);
});
