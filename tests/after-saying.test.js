/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// What somebody says is there once they've said it, whatever has come of the read it belongs in (src/lib/after-saying.ts). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { QueryClient, QueryObserver } = require("@tanstack/query-core");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { afterSaying } = jiti("../src/lib/after-saying.ts");

const KEY = ["talk", 11];
const settle = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const put = (line) => (had) => ({ lines: [...had.lines.filter((l) => l !== line), line] });

/** A page whose read is answered by `serve`, which looks at what's been said as it's asked. */
function page(serve) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const off = new QueryObserver(client, { queryKey: KEY, queryFn: serve }).subscribe(() => {});
  return { client, lines: () => client.getQueryData(KEY)?.lines, off };
}

test("there already: added at once, and never twice", async () => {
  const said = ["a"];
  const p = page(async () => ({ lines: [...said] }));
  await settle();
  afterSaying(p.client, KEY, put("b"));
  assert.deepEqual(p.lines(), ["a", "b"]);
  afterSaying(p.client, KEY, put("b"));
  assert.deepEqual(p.lines(), ["a", "b"]);
  p.off();
});

test("still on its way, answered from before the line was written: asked again, and there", async () => {
  const said = ["a"];
  const p = page(async () => {
    const then = [...said];
    await settle(60);
    return { lines: then };
  });
  await settle();
  said.push("b");
  afterSaying(p.client, KEY, put("b"));
  await settle(150);
  assert.deepEqual(p.lines(), ["a", "b"]);
  p.off();
});

test("couldn't be read: asked again, and there", async () => {
  const said = ["a"];
  let down = true;
  const p = page(async () => {
    if (down) throw new Error("down");
    return { lines: [...said] };
  });
  await settle();
  assert.equal(p.lines(), undefined);
  down = false;
  said.push("b");
  afterSaying(p.client, KEY, put("b"));
  await settle();
  assert.deepEqual(p.lines(), ["a", "b"]);
  p.off();
});
