// The E2E drivers' page markers (scripts/dev-test/e2e-markers.js): every `data-*` marker e2e-play.js and e2e-create.js read is still set
// somewhere in the app, so a redesign that drops or renames one fails here, at build time, not as a check that quietly reads nothing in
// a run (BACKLOG 460). When this fails: the redesign either keeps the marker on the new element that does the same job, or the driver's
// read moves to the new marker in the same change. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("../scripts/dev-test/e2e-markers.js");

test("every marker the E2E drivers read is still set by the app", () => {
  const rows = M.contract();
  assert.ok(rows.length > 50, `the drivers read ${rows.length} markers`);
  const missing = rows.filter((r) => r.missing).map((r) => `${r.name} (read at ${r.read.join(", ")})`);
  assert.deepEqual(missing, [], `markers the app no longer sets:\n${missing.join("\n")}`);
});

test("a marker is found by name, not by a longer one that starts with it", () => {
  // data-strip is set; data-stri must not count as set by it.
  assert.ok(M.whereSet("data-strip").length > 0);
  assert.equal(M.whereSet("data-stri").length, 0);
});
