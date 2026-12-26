// Where the words over a season's line stand (src/new/manage/board/season-line.ts), on a phone of 320: the number of whichever's next and what counts double never run into whoever plays
// for it, the trophy or each other, and none is left out for want of room. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { lineWords, NARROWEST } = jiti("../src/new/manage/board/season-line.ts");
const { cellsOf } = jiti("../src/lib/game/game-board.ts");

/** What stands at the end: the trophy, and so many people beside it. */
const wide = (people, says = false) => 19 + people * 22 + (says ? 24 : 0);
const number = (o) => lineWords({ times: [], ...o }).find((w) => w.text === String(o.next));

test("with one, two or three weeks left the number's under its own bar, whoever plays for it over the last", () => {
  for (const next of [16, 17, 18]) for (const people of [0, 2, 4]) {
    const w = number({ total: 22, next, last: 18, end: wide(people) });
    if (people || next > 16) assert.deepEqual([w.under, w.off], [true, 0], `Week ${next}, ${people} play for it`);
  }
  assert.equal(number({ total: 22, next: 9, last: 18, end: wide(2) }).under, false, "with room it stands over it");
});
test("a show's: one episode left, two, and halfway", () => {
  assert.equal(number({ total: 13, next: 13, last: 13, end: wide(0) }).under, true);
  assert.equal(number({ total: 13, next: 12, last: 13, end: wide(0) }).under, true);
  assert.equal(number({ total: 13, next: 11, last: 13, end: wide(2) }).under, true);
  assert.equal(number({ total: 13, next: 7, last: 13, end: wide(2) }).under, false);
  assert.equal(number({ total: 13, next: 14, last: 13, end: wide(2) }), undefined, "over: nothing's next in it");
});
test("the next one counts double near the end: the two side by side in the middle of its bar", () => {
  const [x, n] = lineWords({ total: 13, next: 12, last: 13, end: wide(0, true), times: [{ at: 12, says: "×2" }, { at: 13, says: "×2" }] });
  assert.deepEqual([x.text, n.text, x.under, n.under], ["×2", "12", true, true]);
  assert.ok(n.off < 0 && x.off > 0, "the number first");
});
test("a run that counts double is said once, over the whole of it", () => {
  const run = lineWords({ total: 13, next: 3, last: 13, end: wide(0), times: [{ at: 5, to: 8, says: "×2" }] });
  assert.deepEqual(run.map((w) => [w.text, w.from, w.to]), [["×2", 5, 8], ["3", 3, 3]]);
  const two = [{ at: 5, says: "×2" }, { at: 6, says: "×2" }];
  assert.equal(lineWords({ total: 11, next: 1, last: 11, end: wide(0), times: two }).filter((w) => w.text === "×2").length, 2, "side by side where there's room for both");
  assert.equal(lineWords({ total: 24, next: 1, last: 24, end: wide(0), times: two }).filter((w) => w.text === "×2").length, 1);
});
test("whatever the season, nothing runs into anything and nothing's left out", () => {
  const sets = (n, last) => [
    [],
    [{ at: n, says: "×2" }],
    [{ at: n, says: "×1.5" }, { at: last, says: "×3" }],
    [{ at: n, says: "×2" }, { at: n + 1, says: "×2" }],
    [{ at: Math.max(1, last - 3), to: last, says: "×2" }],
    [{ at: 2, to: 5, says: "×½" }, { at: last, says: "×2" }],
  ].map((l) => l.filter((t) => t.at <= last));
  let n = 0;
  for (const total of [1, 2, 3, 6, 10, 13, 17, 22, 30, 34]) for (let last = 1; last <= total; last++) for (let next = 0; next <= last + 1; next++) for (const end of [0, wide(0), wide(2), wide(4)]) for (const times of sets(Math.max(1, next), last)) {
    const words = lineWords({ total, next, last, end, times });
    const bar = NARROWEST / total;
    const at = (w) => ((w.from + w.to - 1) / 2) * bar + w.off;
    const half = (w) => w.text.length * w.size * 0.24;
    const what = JSON.stringify({ total, last, next, end, times, words });
    const left = last > total / 2 ? last * bar - end : last < 4 ? (last - 1) * bar : (last - 0.5) * bar - end / 2;
    for (const [i, w] of words.entries()) {
      if (!w.under && end) assert.ok(at(w) + half(w) <= left || at(w) - half(w) >= left + end, `into what's at its end: ${what}`);
      for (const x of words.slice(i + 1)) if (x.under === w.under) assert.ok(Math.abs(at(w) - at(x)) >= half(w) + half(x), `two together: ${what}`);
    }
    if (next >= 1 && next <= last) assert.equal(words.filter((w) => w.size === 19).length, 1, `the next one's number: ${what}`);
    for (const t of times) for (let e = t.at; e <= Math.min(t.to ?? t.at, last); e++) if (e !== last || !end) assert.ok(words.some((w) => w.size === 15 && e >= w.from && e <= w.to), `Episode ${e} counts double and isn't said: ${what}`);
    n++;
  }
  assert.ok(n > 20000, String(n));
});
test("a game's run of double episodes reaches the line whole", () => {
  const spec = (times) => ({ get: { by: "draft", each: 5, order: "snake", own: "exclusive" }, score: { by: "moments", times }, rank: { by: "total" }, span: { from: 1, to: null } });
  const se = { part: "episode", parts: "episodes", total: 13, next: 4, end: "finale" };
  const drawn = (times) => cellsOf(spec(times), se, { sport: null, starts: null, phases: {}, points: null, stats: null, waivers: null, games: null, group: "Tribe", turns: null, won: null }).find((c) => c.id === "season").draw.times;
  assert.deepEqual(drawn([{ from: 6, to: 9, times: 2 }]), [{ at: 6, to: 9, says: "×2" }]);
  assert.deepEqual(drawn([{ from: 10, times: 2 }]), [{ at: 10, to: 13, says: "×2" }]);
  assert.deepEqual(drawn([{ episode: 6, times: 3 }, { finale: true, times: 2 }]), [{ at: 6, says: "×3" }, { at: 13, says: "×2" }]);
});
