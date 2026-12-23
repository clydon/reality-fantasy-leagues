// Every idea the front page types (src/front2/yours/ideas.js) is a game the app would make that minute: most are rows of the capability tracker
// (docs/ENGINE-CAPABILITIES.md, their specs in tests/fixtures/engine-capabilities.json), and the rest have a spec here. Each has to pass the app's own validator.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");
const C = require("../src/lib/game/game-spec/capabilities.js");
const T = require("../scripts/engine-capabilities.js");
const ROOT = path.join(__dirname, "..");

const m = { exports: {} };
new Function("module", "exports", esbuild.buildSync({ entryPoints: [path.join(ROOT, "src/front2/yours/ideas.js")], bundle: true, write: false, format: "cjs" }).outputFiles[0].text)(m, m.exports);
const { IDEAS, dealt } = m.exports;
const rows = new Map(C.rowsOf(JSON.parse(fs.readFileSync(T.TRACKER, "utf8"))).map((r) => [r.id, r]));

const answers = { get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" } };
/** What an idea is, by what it's called: the tracker's row, or a page and a spec of its own. */
const IS = {
  "Winner’s twist": "s40",
  "Kids v grown-ups": [{ show: "The Amazing Race", rulebook: "amazingRace" }, { ...answers, rank: { by: "total", teams: { of: 2, made: "choose", score: "sum" } }, ask: [{ id: "leg", ask: "Which team wins the leg?", answer: "person", points: 1, asked: "each", settle: { by: "moment", moment: "pitStopFirst", take: "who" } }] }],
  "Finale night": "w049",
  "Fourth judge": "p5",
  "The judges’ points": "w046",
  "Half-price help": "p27",
  "Secret traitors": "s24",
  "Worst team wins": "s07",
  Tears: [{ show: "Below Deck", rulebook: "belowDeck" }, { ...answers, ask: [{ id: "cry", ask: "Does somebody cry?", answer: "yesNo", points: 1, asked: "each", settle: { by: "couch" } }] }],
  "Office pool": [{ sport: "football", league: "nfl", cadence: "week" }, { preset: "survival-pool", get: { by: "pick" }, score: { by: "survive", lives: 1 }, rank: { by: "standing" } }],
  "Homer draft": "p2",
  "Both shows": "s20",
  "Mom rules": "p30",
  "Better together": "s18",
  "Your turn to host": "s43",
  "Five lives": "s37",
  "No repeats": "w047",
  Guillotine: "s01",
};

test("every one is a game the app plays now", () => {
  for (const { name } of IDEAS) {
    const is = IS[name];
    assert.ok(is, `${name}: said here what it is`);
    const row = typeof is === "string" ? rows.get(is) : { id: name, page: is[0], spec: is[1] };
    assert.ok(row, `${name}: ${is} is in the tracker`);
    const st = C.statusOf(row, T.ctxOf(row.page));
    assert.equal(st.state, "yes", `${name}: ${JSON.stringify([...(st.problems ?? []), ...(st.waits ?? [])])}`);
  }
});

test("each is short enough to be read as it's typed, and none is a bingo", () => {
  for (const x of IDEAS) {
    assert.ok(x.words.length <= 84 && x.name.length <= 18 && x.how.length <= 48, `${x.name}: ${x.words.length} ${x.name.length} ${x.how.length}`);
    assert.doesNotMatch(JSON.stringify(x), /bingo/i);
  }
});

test("dealt: all of them before any comes round, a big show first, and never two of a kind in a row", () => {
  for (let i = 0; i < 400; i++) {
    const l = dealt(IDEAS);
    assert.equal(new Set(l).size, IDEAS.length);
    assert.equal(l[0].show, "bigbrother");
    for (let k = 1; k < l.length; k++) assert.notEqual(l[k].kind, l[k - 1].kind, l.map((x) => x.kind).join(" "));
    const again = dealt(IDEAS, l.at(-1));
    assert.notEqual(again[0], l.at(-1));
    assert.notEqual(again[0].kind, l.at(-1).kind);
  }
});
