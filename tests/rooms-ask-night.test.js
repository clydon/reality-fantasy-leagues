// A whole recorded game in a room where people keep asking (docs/design-round/football-questions-spec.md, section 4): the room itself, and every phone's own code, on a clock that's ours. Every turn of
// theirs is somebody's and they go round; ours are ours still; a television forty seconds behind is told of nothing early; nobody's asked what anybody's seen; and every phone has the same night, among
// friends, in a public room, and with a friend whose page is from before. The line by itself: tests/rooms-ask.test.js. What a phone makes of a turn: tests/ask-anybody.test.js. Against the page people
// have open today: scripts/dev-test/two-pages.js --kinds=asks-friends,asks-lobby. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { askNight } = require("./fixtures/ask-night");
const { EVEN, THEIRS } = jiti("../src/lib/sports/ask-pace.ts");
const { standingOf } = jiti("../src/lib/sports/call-view.ts");
const { table, LIVE } = require("./fixtures/room-night");

const odds = (c) => Math.max(...Object.values(c.body.odds));
/** What holds in every room: all of them to the end with one table, every question of anybody's on every phone, and nothing in it that had been seen. */
function same({ n, f, all }) {
  const calls = all[0].s.calls;
  assert.ok(all.every((p) => p.game.finished), "it ends");
  for (const p of all.slice(1)) assert.deepEqual(table(p, n), table(all[0], n), `${p.name}'s table is ${all[0].name}'s`);
  const theirs = calls.filter((c) => c.by);
  for (const p of all) assert.deepEqual(theirs.filter((c) => !p.game.saved.asked.some((a) => a.q.id === c.id)).map((c) => c.body.text), [], `${p.name} has all of them`);
  for (const c of theirs) assert.equal(standingOf(c.body.make, f.plays.filter((p) => Date.parse(p.at) <= c.t), false).answer, null, `${c.body.text} had been seen`);
  for (let k = 1; k < calls.length; k++) if (!calls[k - 1].off) assert.ok(calls[k].body.at - calls[k - 1].body.at >= 4 * 60_000, "none's asked on top of another");
  return { calls, theirs };
}

test("four friends who always want one: they go round, ours are ours still, and one of them's forty seconds behind", () => {
  const night = askNight(LIVE, { phones: [["Sam"], ["Mo"], ["Bea", { behind: 40 }], ["Kit"]], wants: { Sam: 0, Mo: 1, Bea: 2, Kit: 4 } });
  const { calls, theirs } = same(night);
  const nameOf = (id) => night.all[0].s.who.find((w) => w.id === id).name;
  assert.ok(theirs.length >= 6, `${theirs.length} of ${calls.length}`);
  assert.ok(calls.length - theirs.length >= 4, "the big ones, the half's and the night's first are ours");
  assert.ok(!theirs.some((c) => c.first));
  const order = theirs.filter((c) => !c.off).map((c) => nameOf(c.by.who[0]));
  for (let k = 0; k + 4 <= order.length; k += 4) assert.equal(new Set(order.slice(k, k + 4)).size, 4, `everybody has one before anybody has two: ${order.join(", ")}`);
  assert.equal(night.early, 0, "nothing's early on the one behind, nor is who's waiting");
  assert.ok(night.said.some((x) => x.name === "Bea" && x.k === "waits"), "and she's asked some of them herself");
});

test("a public room: how many, and never who, to anybody", () => {
  const night = askNight(LIVE, { lobby: true, phones: [["Sam"], ["Mo"], ["Bea"], ["Kit"], ["Jo"], ["Al"]], wants: { Sam: 0, Mo: 0, Bea: 0, Kit: 1, Jo: 2 } });
  const { theirs } = same(night);
  assert.ok(theirs.length >= 6);
  for (const p of night.all) {
    for (const c of p.s.calls) assert.ok(!c.by?.who, "nobody's told who");
    assert.ok(!p.came.some((t) => /"wants":\[[^\]]*"who"/.test(t)) && p.came.some((t) => /"wants":\[\{/.test(t)));
  }
  assert.ok(theirs.some((c) => c.by.n === 3 && c.by.some?.length === 3) && theirs.some((c) => c.by.n === 1 && !c.by.some));
});

test("a friend's page is from before anybody could ask: it's one night for all of them, and no question's further from even than that page has", () => {
  const night = askNight(LIVE, { phones: [["Sam"], ["Mo"], ["Bea", { v: 2 }]], wants: { Sam: 0, Mo: 2 } });
  const { theirs } = same(night);
  assert.ok(theirs.length >= 4, `${theirs.length}`);
  assert.ok(theirs.every((c) => odds(c) <= 100 * EVEN + 1));
  assert.ok(THEIRS > EVEN);
});

test("nobody asks: it's the night it always was", () => {
  const night = askNight(LIVE, { phones: [["Sam"], ["Mo"]], wants: {} });
  const { calls, theirs } = same(night);
  assert.equal(theirs.length, 0);
  assert.ok(calls.length >= 12);
});
