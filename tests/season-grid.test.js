// A season, a number an episode (src/new/watching/season-grid.tsx), rendered to text: who's on which, how many more where they don't fit, and which a tap
// may land on. `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { renderToStaticMarkup } = require("react-dom/server");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
const { SeasonGrid } = jiti("../src/new/watching/season-grid.tsx");
const { numbersOf } = jiti("../src/lib/game/adding.ts");

const on = (name, seen) => ({ id: name, name, seen });
const you = { id: "me", name: "Kim" };
function squares({ aired, total, ...props }) {
  const el = React.createElement(SeasonGrid, { ...numbersOf(aired, total, { least: 1, rows: 5 }), aired, seen: 0, word: "Episode", people: [], go: 0, tall: true, you, onSay() {}, ...props });
  const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client: new QueryClient() }, el));
  return html.split(/(?=<button)/).slice(1).map((b) => ({
    n: Number(/data-episode="(\d+)"/.exec(b)[1]),
    off: /<button[^>]*\sdisabled/.test(b),
    here: Number(/data-standing="(\d+)"/.exec(b)?.[1] ?? 0),
    mine: /data-you-at/.test(b),
    more: /\+(?:<!-- -->)?(\d+)/.exec(b.replace(/<[^>]*>/g, ""))?.[1] ?? null,
    label: /aria-label="([^"]*)"/.exec(b)[1],
  }));
}

test("everybody on the last one they've seen, yours on yours, and how many more where they don't fit", () => {
  const s = squares({ aired: 9, total: 13, seen: 6, people: [on("Mo", 9), on("Rose", 6), on("Dev", 6), on("Bea", 6), on("Kit", 12), on("Gus", 0)] });
  assert.equal(s.length, 9);
  assert.deepEqual(s.filter((x) => x.here).map((x) => [x.n, x.here, x.mine, x.more]), [[6, 4, true, "3"], [9, 2, false, null]]);
  assert.match(s[5].label, /^I’ve seen Episode 6\. Rose, Dev and Bea are there$/);
});

test("on a season you play a tap goes on, as far as the results are in, and never back", () => {
  assert.deepEqual(squares({ aired: 9, seen: 7, from: 7, to: 8 }).filter((x) => !x.off).map((x) => x.n), [7, 8]);
  assert.deepEqual(squares({ aired: 9, seen: 7, from: 1, to: 0 }).filter((x) => !x.off), []);
});

test("one out is a season to be on; thirty stand still, and more than that scroll in their own place", () => {
  assert.equal(squares({ aired: 1, total: 10, seen: 1 }).length, 1);
  assert.equal(numbersOf(1, 10), null);
  assert.equal(numbersOf(30, 30, { least: 1, rows: 5 }).scrolls, false);
  assert.equal(numbersOf(82, 82, { least: 1, rows: 5 }).scrolls, true);
});
