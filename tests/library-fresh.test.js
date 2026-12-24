// When new shows are wanted in the library (src/lib/server/library/fresh.ts libraryDue): six months on, or sooner when little is on or about to be.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db"), "next/server": path.join(__dirname, "..", "scripts", "dev-test", "next-after-stub.js") } });
const { libraryDue, HALF_YEAR } = jiti("../src/lib/server/library/fresh.ts");

const NOW = Date.parse("2027-01-10T12:00:00Z");
const ago = (days) => NOW - days * 86_400_000;
const at = (o) => ({ onNow: 5, soon: 4, coming: 9, last: ago(10), ...o });

test("nothing's said before anything has been imported", () => {
  assert.equal(libraryDue(at({ last: null, onNow: 0, soon: 0 }), NOW), null);
});
test("plenty on and brought in lately: nothing", () => {
  assert.equal(libraryDue(at({}), NOW), null);
  assert.equal(libraryDue(at({ last: ago(HALF_YEAR - 1) }), NOW), null);
});
test("six months on, it's time, however much is on", () => {
  const d = libraryDue(at({ last: ago(HALF_YEAR) }), NOW);
  assert.equal(d.why, "old");
  assert.match(d.line, /^5 shows are on now, 4 start within a month\. /);
});
test("running short comes first, and sooner", () => {
  const d = libraryDue(at({ onNow: 1, soon: 1, last: ago(3) }), NOW);
  assert.equal(d.why, "short");
  assert.match(d.line, /^Only 1 show is on now, 1 starts within a month\./);
  assert.equal(libraryDue(at({ onNow: 0, soon: 4 }), NOW), null, "four about to start is enough");
});
