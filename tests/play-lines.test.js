// Every kind of game's line, and what a replay of it can't show (docs/PLAN-play.md slice 2): a kind added to the gallery needs its line
// before the wall, Play or the release check (scripts/dev-test/check-wall.js) can say what it is. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { BASES, SPORT } = require("../src/lib/game/start-gallery/index.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { NOT_YET, NO_PICTURE, whyNot } = jiti("../src/lib/game/play-notes.ts");
const W = require("../tools/gameplay-bench/preview/what-if.cjs");
const { season } = require("./fixtures/preview-season/season.js");

const lined = [...BASES, ...SPORT.filter((b) => b.line)];

test("every kind has its line", () => {
  assert.deepEqual(BASES.filter((b) => !b.line).map((b) => b.id), []);
});

test("a line is one or two short sentences, on one line of a phone", () => {
  for (const b of lined) {
    const said = b.line.split(/(?<=[.?!]) /);
    assert.ok(said.length <= 2, `${b.id} says ${said.length} sentences: ${b.line}`);
    for (const s of said) assert.ok(s.length <= 52, `${b.id}: "${s}" is ${s.length} long`);
    assert.ok(b.line.length <= 57, `${b.id}: "${b.line}" is ${b.line.length} long`);
    assert.match(b.line, /[.?]$/, b.id);
  }
});

test("no line is in one show's words, or in ours", () => {
  // Survivor's and The Traitors' words, and the trade's: a kind's line is read on any show.
  const theirs = /castaway|tribe|tribal|merge|immunity|idol|jury|houseguest|banish|murder|challenge|roster|waiver|snake|redraft|standings|cumulative|parlay/i;
  for (const b of BASES) assert.doesNotMatch(b.line, theirs, `${b.id}: ${b.line}`);
});

test("what can't play, and what has no picture, are kinds the gallery has, each once, with a reason", () => {
  const ids = new Set(BASES.map((b) => b.id));
  for (const [id, why] of [...Object.entries(NOT_YET), ...Object.entries(NO_PICTURE)]) {
    assert.ok(ids.has(id), id);
    assert.match(why, /\.$/, id);
  }
  for (const id of Object.keys(NOT_YET)) assert.ok(!NO_PICTURE[id], id);
  // Never the runtime's own words; and a show nobody leaves says so, whatever else is missing.
  assert.equal(whyNot("sheet", "Settlement modifier needs an adapter"), whyNot("callearly", "Question rider needs an explicit adapter"));
  assert.equal(whyNot("callearly", "The show's results don't say who goes home or wins"), "The show's results don't say who goes home or wins.");
});

test("a replay: whoever loses somebody has the replacement in time, a finished game stops there, and nobody else plays a game that's yours alone", () => {
  const people = [{ id: "seat-1", name: "Ann" }, { id: "seat-2", name: "Bo" }, { id: "seat-3", name: "Cy" }];
  const first = W.play(season(), { base: "fantasy", people, seed: 51 });
  assert.ok(first.ok, first.why);
  // Three episodes in, two of Ann's own have gone home, and nobody of hers in the last.
  const name = (id) => first.weeks[0].cast.find((c) => c.id === id).name;
  const [a, b] = first.weeks[0].table[0].team.map(name), s = { ...season(), real: [a, b].map((x, i) => ({ n: i + 1, kind: "elimination", name: x, method: null, type: null })) };
  const seen = {};
  W.playAll(s, { people, seed: 51, kinds: ["fantasy", "coop", "solo", "teams"] }, (row, run) => (seen[row.id] = { row, run }));
  const { fantasy, solo, teams, coop } = seen;
  assert.ok(fantasy.row.ok, fantasy.row.why);
  const { cast, table } = fantasy.run.weeks.at(-1), hers = table.find((r) => r.name === "Ann").team.map((id) => cast.find((c) => c.id === id));
  assert.equal(hers.length, 5);
  assert.deepEqual(hers.filter((c) => [a, b].includes(c.name)), []);
  assert.equal(fantasy.run.through, s.mark);
  assert.deepEqual(solo.run.weeks.at(-1).table.map((r) => r.name), ["Ann"]);
  assert.equal(teams.run.weeks.at(-1).table.length, 4);
  if (coop.run.ended) assert.equal(coop.run.weeks.at(-1).through, coop.run.ended);
});
