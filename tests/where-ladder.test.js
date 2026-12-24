// Where everyone is, the sheet's list (src/new/watching/ladder.tsx), rendered to text. Two rounds of cold readers took big bare numbers for places in
// a league, so: an episode is always "Ep 4", whoever's furthest comes first, and everybody else has how many they've still to watch. `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { renderToStaticMarkup } = require("react-dom/server");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
const { Ladder } = jiti("../src/new/watching/ladder.tsx");

const episodes = (n) => Array.from({ length: n }, (_, i) => ({ number: i + 1, title: `Title ${i + 1}`, airAt: new Date(Date.UTC(2026, 6, 1 + i * 7, 18)).toISOString() }));
const on = (name, seen, o = {}) => ({ userId: name, name, seen, line: "Watches it", ...o });
const you = { id: "me", name: "Alex" };
/** Each row and fold as its words, top to bottom. */
function rows(props) {
  const el = React.createElement(Ladder, { onChange() {}, onPerson() {}, episodes: episodes(props.s.aired), named: props.seen, you, people: [], ...props });
  const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client: new QueryClient() }, el));
  return html
    .split(/(?=<(?:button|div)[^>]*data-ledger-(?:row|older|seen|here)=)/)
    .filter((x) => /^<(button|div)[^>]*data-ledger-(row|older)=/.test(x) || /Not started/.test(x))
    .map((x) => x.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

test("whoever's furthest first, each episode by name, and how many the rest have still to watch: never behind", () => {
  const said = rows({ s: { aired: 4, total: 16 }, seen: 4, fixed: true, upTo: 4, people: [on("Sam", 2), on("Jordan", 3), on("Riley", 4)] });
  // (Episode 1 has nobody on it, and on a season you play there's no going back to it.)
  assert.deepEqual(said, ["Ep 4 You and Riley All caught up", "Ep 3 Jordan 1 to watch", "Ep 2 Sam 2 to watch"]);
  assert.ok(!said.some((x) => /behind/.test(x)));
});

test("a long season folds the runs nobody's on, and keeps the next one of yours", () => {
  const said = rows({ s: { aired: 15, total: 36 }, seen: 8, people: [on("Riley", 15), on("Jordan", 11)] });
  assert.deepEqual(said.map((x) => /^(Ep \d+|Episodes \d+ to \d+)/.exec(x)[1]), ["Ep 15", "Episodes 12 to 14", "Ep 11", "Ep 10", "Ep 9", "Ep 8", "Episodes 1 to 7"]);
  // An episode past your mark says when it aired, never what it's called: a title can give it away.
  assert.doesNotMatch(said[4], /Title/);
});

test("alone on a season you play, or where you can go back, every episode's there with its name", () => {
  const s = { aired: 4, total: 16 };
  const names = [/^Ep 4 You All caught up$/, /^Ep 3 Title 3 /, /^Ep 2 Title 2 /, /^Ep 1 Title 1 /];
  for (const said of [rows({ s, seen: 4, fixed: true, upTo: 4 }), rows({ s, seen: 4, people: [on("Riley", 4)] }).map((x) => x.replace("You and Riley", "You"))]) names.forEach((n, i) => assert.match(said[i], n));
});

test("a show being added has every episode to tap, from not started", () => {
  const said = rows({ s: { aired: 8, total: 13 }, seen: 0, you: null, open: true, people: [on("Riley", 8)] });
  assert.equal(said.filter((x) => /^Ep \d/.test(x)).length, 8);
  assert.match(said.at(-1), /Not started/);
});

test("somebody on it now says so in place of how far they are", () => {
  const said = rows({ s: { aired: 6 }, seen: 5, people: [on("Riley", 6, { now: true, line: "Watching Episode 7 now" }), on("Sam", 6)] });
  assert.equal(said[0], "Ep 6 Riley and Sam Riley is watching Episode 7 now");
});

test("Seen up to which? goes from the next one on, each with its date", () => {
  const said = rows({ s: { aired: 9 }, seen: 7, named: 4, from: 5, toggle: true, onPerson: undefined });
  assert.deepEqual(said.map((x) => /^Ep \d/.exec(x)[0]), ["Ep 5", "Ep 6", "Ep 7", "Ep 8", "Ep 9"]);
  assert.ok(said.every((x) => /\w{3}, \w{3} \d+/.test(x)), said.join(" | "));
});
