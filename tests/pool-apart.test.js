// Three pools, by how long a connection's kept (src/lib/server/pool.ts): what's asked inside a transaction never waits for another one like it. No database: pg's own Pool, with a stand-in for its client.
// On a real server, with people making accounts: scripts/dev-test/check-rush.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { EventEmitter } = require("events");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { keepApart, pool, authPool } = jiti("../src/lib/server/pool.ts");

class Client extends EventEmitter {
  connect(cb) { setImmediate(cb); }
  query(text, values, cb) { setTimeout(() => (cb ?? values)(null, { rows: [{ text }] }), 1); }
  end(cb) { setImmediate(() => cb?.()); }
  ref() {}
  unref() {}
}
/** `wait`: how long one waits for its turn. Short where nobody's to get one; long where everybody is, as a busy PC's timers run slow. */
const poolOf = (max, wait = 300) => new Pool({ Client, max, connectionTimeoutMillis: wait });

/** `n` at once that each keep a connection and ask the pool something meanwhile. */
const rush = (p, n) =>
  Promise.allSettled(
    Array.from({ length: n }, async () => {
      const mine = await p.connect();
      try {
        await new Promise((r) => setTimeout(r, 5));
        return (await p.query("SELECT 1")).rows.length;
      } finally {
        mine.release();
      }
    })
  ).then((all) => all.filter((x) => x.status === "fulfilled").length);

test("thirty at once that keep one and ask for another: with one pool they wait for each other for good; apart, they're all answered", async () => {
  assert.equal(await rush(poolOf(3), 30), 0, "one pool of three: it was ever so");
  const p = poolOf(3, 10_000);
  keepApart(p, poolOf(3, 10_000));
  assert.equal(await rush(p, 30), 30);
  await p.end();
});
test("the app's own: Better Auth has another than the app's, both guarded, and nobody waits for good", () => {
  assert.notEqual(authPool, pool);
  assert.equal(authPool.options.max, 4);
  for (const p of [pool, authPool]) assert.ok(p.options.connectionTimeoutMillis === 15_000 && p.listenerCount("error") > 0);
});
