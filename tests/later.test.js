// The parts of the app that aren't sent with every page (src/new/later.tsx): asked for once, one that didn't come asked for again, and in what order the
// quiet phone fetches them. scripts/dev-test/check-later.js opens each on a built package.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { later, partsFrom } = jiti("../src/new/later.tsx");
const { renderToStaticMarkup } = require("react-dom/server");
const h = React.createElement;

test("a part is fetched once however often it's asked for, and is itself when it's here", async () => {
  let n = 0;
  const A = later("a", async () => (n++, ({ x }) => h("b", null, `itself ${x}`)), ({ x, wait }) => h("i", null, `${wait.failed ? "failed" : "waiting"} ${x}`));
  assert.equal(renderToStaticMarkup(h(A, { x: 1 })), "<i>waiting 1</i>", "its loading look, told what it'll be told");
  await Promise.all([A.bring(), A.bring()]);
  await A.bring();
  assert.equal(n, 1);
  assert.equal(A.here(), true);
  assert.equal(renderToStaticMarkup(h(A, { x: 2 })), "<b>itself 2</b>");
});

test("one fetched for nobody that didn't come is only not here, and comes the next time", async () => {
  let up = false;
  const B = later("b", async () => { if (!up) throw new Error("no signal"); return () => h("b", null, "itself"); }, ({ wait }) => h("i", null, wait.failed ? "failed" : "waiting"));
  await B.bring();
  assert.equal(B.here(), false);
  assert.equal(renderToStaticMarkup(h(B, {})), "<i>waiting</i>", "nobody's told of a fetch they didn't ask for");
  up = true;
  await B.bring();
  assert.equal(B.here(), true);
});

test("a page's likeliest first, then the rest as they were named", () => {
  assert.deepEqual(partsFrom(["b"]).map((p) => p.key), ["b", "a"]);
  assert.deepEqual(partsFrom(["not here"]).map((p) => p.key), ["a", "b"]);
});
