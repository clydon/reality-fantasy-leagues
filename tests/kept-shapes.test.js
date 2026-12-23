// A read kept on a phone whose answer has changed has its number moved up with it (src/lib/kept-pages.ts; scripts/kept-shapes.js).
const test = require("node:test");
const assert = require("node:assert");
const { check } = require("../scripts/kept-shapes.js");

test("every kept read's answer is the shape its number stands for", () => {
  const { changed, missing } = check();
  assert.deepEqual(missing, [], "a kept read's query isn't in src/new any more: take it out of kept-pages.ts, or teach scripts/kept-shapes.js its key");
  assert.deepEqual(
    changed,
    [],
    `what phones kept of ${changed.join(", ")} is in another shape: move the number up in src/lib/kept-pages.ts (unless all that's new is a field the screens treat as optional), then node scripts/kept-shapes.js --write. --diff --ref=<commit> says which fields.`
  );
});
