// Each of the couch's own pages (src/new/hub/couch-pages.tsx PAGES) has a way in on Home, and goes by its own name there. When this Home became
// everybody's, By the numbers had none (its only one was the Home before it), and Who joins in was "Couch points · You lead".
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "src", "new");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

const block = read("hub/couch-pages.tsx").split("const PAGES = {")[1].split("};")[0];
const pages = Object.fromEntries([...block.matchAll(/^\s+(\w+): "([^"]+)"/gm)].map((m) => [m[1], m[2]]));
// (Who's won opens pages of its own over it: won/page.tsx, by the title everybody's has there.)
const won = read("won/page.tsx");
if (/HOME[^\n]*\bwon: \{ k: "all" \}/.test(won)) pages.won = won.match(/title=\{l\.k === "all" \? "([^"]+)"/)[1];

/** What's on screen: the couch's own sheet, and Home itself. */
const screens = ["couch/couch-sheets.tsx", ...fs.readdirSync(path.join(root, "hub/channels")).filter((f) => f.endsWith(".tsx")).map((f) => `hub/channels/${f}`)];

test("the couch's pages are the ones we know", () => {
  assert.deepEqual(Object.keys(pages).sort(), ["numbers", "previously", "rankings", "won"]);
});

test("each has a way in on Home", () => {
  const none = Object.keys(pages).filter((k) => !screens.some((f) => new RegExp(`openPage\\("${k}"\\)|usePushedPage\\("${k}"`).test(read(f))));
  assert.deepEqual(none, [], "Give it a row on the couch's own sheet (couch-sheets.tsx), or a way in from Home.");
});

test("and by its own name on the couch's sheet", () => {
  const sheet = read("couch/couch-sheets.tsx");
  const rows = [...sheet.matchAll(/<(?:Value|Won)Row [^\n]*title="([^"]+)"[^\n]*openPage\("(\w+)"\)/g)].map((m) => [m[2], m[1]]);
  assert.ok(rows.length >= 3, "the rows");
  for (const [k, title] of rows) assert.equal(title, pages[k], k);
});
