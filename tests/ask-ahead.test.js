// A first look the server makes ahead of somebody (src/lib/server/ask-ahead.ts) is let in by a key only this process knows, for a read only, and only
// while the pass is on. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
process.env.AUTH_DATABASE_URL ??= "postgres://nobody@localhost:1/none";
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { askedAheadFor, AHEAD_HEADER } = jiti("../src/lib/server/ask-ahead.ts");

const req = (said, method = "GET") => new Request("http://localhost/api/me/home", { method, headers: said === null ? {} : { [AHEAD_HEADER]: said } });

test("nobody's let in without the key of a pass that's on", () => {
  assert.equal(askedAheadFor(req(null)), null);
  assert.equal(askedAheadFor(req(":someone")), null);
  assert.equal(askedAheadFor(req("null:someone")), null, "no pass on: no key is right");
  globalThis.__gysAhead.key = "right";
  try {
    assert.equal(askedAheadFor(req("right:someone")), "someone");
    assert.equal(askedAheadFor(req("right:a:b")), "a:b");
    for (const said of [null, "", "right", "right:", ":someone", "wrong:someone", "righ:someone", "rightt:someone"]) assert.equal(askedAheadFor(req(said)), null, String(said));
    assert.equal(askedAheadFor(req("right:someone", "POST")), null, "a read only");
  } finally {
    globalThis.__gysAhead.key = null;
  }
  assert.equal(askedAheadFor(req("right:someone")), null, "and gone once the pass ends");
});
