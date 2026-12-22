// Episode facts for the watch along's calls (src/lib/server/episode-facts.ts): what's known of them on a show, kept some minutes a season
// (factContextKept), and research's word on a title quote call (quoteWord). A stand-in answers the database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { pool } = jiti("../src/lib/server/pool.ts");
const { factContextKept, quoteWord } = jiti("../src/lib/server/episode-facts.ts");

const MIN = 60_000;

test("a show's facts are read once a season for some minutes, and a read that fails isn't kept", async (t) => {
  let fail = false;
  let reads = 0;
  t.mock.method(pool, "query", async (sql) => {
    if (fail) throw new Error("the database is away");
    if (/FROM episode_research/.test(sql)) reads += 1;
    return { rows: /SELECT s\.slug/.test(sql) ? [{ slug: "survivor" }] : [] };
  });
  const [a, b] = await Promise.all([factContextKept("s1", 0), factContextKept("s1", 0)]);
  assert.equal(a, b);
  assert.ok(a.titleQuote.asked > 0);
  await factContextKept("s1", 9 * MIN);
  assert.equal(reads, 1, "asked together and again, read once");
  await factContextKept("s2", 9 * MIN);
  assert.equal(reads, 2, "another season its own");
  await factContextKept("s1", 11 * MIN);
  assert.equal(reads, 3, "read again after a while");
  fail = true;
  await assert.rejects(factContextKept("s3", 0));
  fail = false;
  assert.ok((await factContextKept("s3", 0)).titleQuote, "the failure wasn't kept");
});

test("a title quote call's answer is the cast's own name, however research spelled it", () => {
  const said = (q) => quoteWord({ titleQuote: { isQuote: "yes", line: "x", by: "Jose Perez", sure: "high", ...q } }, ["José Pérez", "Kyle Fraser"]);
  assert.deepEqual(said({}), { answer: "José Pérez" });
  assert.deepEqual(said({ by: "Jeff Probst" }), { answer: "Jeff Probst" }, "someone outside the cast");
  assert.deepEqual(said({ isQuote: "no" }), { notShown: true });
  assert.equal(said({ sure: "low" }), null);
  assert.equal(quoteWord(null, ["Kyle Fraser"]), null);
});
