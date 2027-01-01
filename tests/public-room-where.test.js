// Where you are in a public room's live game (docs/design-round/watch-along-one-spec.md; src/play/room/together.ts, where.tsx): stopped, left, put to what a television says, and half a minute back. Real phones'
// own code in the real room over a recorded game, on one clock that's ours (fixtures/room-night.js). Nothing of anybody's is ever up before that phone's own clock has got to it.
//
//   node --test tests/public-room-where.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const { night, feedOf, LIVE } = require("./fixtures/room-night");

const MIN = 60_000;
/** Two phones in a public room, its game on: Sam as it happens, and Bea. `go(ms)` runs it on, and looks at Bea's every second. */
function room({ into = 20 } = {}) {
  const f = feedOf(LIVE), kick = Date.parse(f.plays[0].at);
  const n = night({ mode: "live", starts: kick, now: kick - MIN, lobby: true });
  const [sam, bea] = [n.phone("Sam"), n.phone("Bea")];
  for (const p of [sam, bea]) n.play(p, { ...f.at(kick - 1000), plays: [] }, f.averages);
  sam.send({ k: "start" });
  let [last, t] = [null, 0];
  /** When each play first got to these phones, which is what "behind" is counted from. */
  const got = new Map(), early = [];
  const w = { n, sam, bea, f, kick, got, early, far: 0, plays: () => bea.game.plays.map((p) => p.id) };
  w.go = (ms) =>
    n.run(ms, () => {
      if (n.now - t >= 10_000) {
        t = n.now;
        const facts = f.at(n.now);
        if (facts !== last) for (const p of n.phones) p.game.take(facts, { over: facts.over, off: false, now: n.now });
        last = facts;
        for (const p of facts.plays) if (!got.has(p.id)) got.set(p.id, n.now);
      }
      for (const p of bea.game.plays) if (got.get(p.id) > n.now - w.far * 1_000 + 1_100) early.push(`${p.id} ${Math.round((got.get(p.id) - n.now) / 1000 + w.far)} s early`);
    }, 500);
  w.go((into + 1) * MIN);
  assert.ok(bea.game.plays.length > 10 && bea.game.placed, "a public room's game, on");
  return w;
}

test("stopped, it stays stopped; on again it's that much later, and nothing was up before its time", () => {
  const w = room(), { bea, sam, n } = w;
  bea.game.stop(n.now, n.now);
  const was = w.plays();
  for (let i = 1; i <= 10; i++) {
    w.far = i * 30;
    w.go(30_000);
    assert.deepEqual(w.plays(), was, `still there after ${i * 30} s`);
  }
  sam.send({ k: "say", x: "What a catch" });
  w.far = 300;
  w.go(1_000);
  assert.ok(sam.game.plays.length > was.length, "and the game's gone on");
  bea.game.go(n.now);
  assert.equal(Math.round(bea.game.behind / 10), 30, "five minutes behind from then on");
  assert.ok(!bea.game.lines(n.now).some((l) => l.text === "What a catch"), "nor what anybody says");
  w.go(3 * MIN);
  assert.ok(!bea.game.lines(n.now).some((l) => l.text === "What a catch"));
  w.go(2.1 * MIN);
  assert.ok(bea.game.lines(n.now).some((l) => l.text === "What a catch"), "till hers has got there");
  assert.deepEqual(w.early, []);
});

test("a pause leaves the order of what's been said as it was", () => {
  const w = room(), { bea, sam, n } = w;
  for (const x of ["One", "Two", "Three"]) {
    sam.send({ k: "say", x });
    w.go(40_000);
  }
  const places = () => bea.game.lines(n.now).map((l) => [l.text, bea.game.lineAt(l)]);
  const was = places();
  assert.equal(was.length, 3);
  bea.game.stop(n.now, n.now);
  w.far = 240;
  w.go(4 * MIN);
  bea.game.go(n.now);
  w.go(5_000);
  assert.deepEqual(places(), was);
});

test("left for twenty minutes it's covered: no score, no play, till they say where they are", () => {
  const w = room(), { bea, n } = w;
  w.go(3 * MIN);
  const since = n.now;
  w.go(19 * MIN);
  assert.equal(bea.game.goneFrom(since, n.now), false, "nineteen minutes of a live game and it just goes on");
  w.go(1.1 * MIN);
  assert.equal(bea.game.goneFrom(since, n.now), true);
  assert.equal(bea.game.stand, "away");
  assert.equal(Math.round(bea.game.behind), 20 * 60 + 6, "stopped where they left it");
  n.run(1_000);
  assert.equal(n.room.s.who.find((x) => x.id === bea.s.me).away != null || bea.game.hiddenAt != null, true, "and they're away to everybody");
  // "I'm still live": it goes on as if it had never stopped.
  bea.game.go(n.now, true);
  assert.equal(bea.game.behind, 0);
  assert.equal(bea.game.stand, null);
});

test("covered, then back to where they were: it waits there for their television, and goes on from there", () => {
  const w = room(), { bea, n } = w;
  const since = n.now, was = w.plays();
  w.go(25 * MIN);
  bea.game.goneFrom(since, n.now);
  bea.game.backThere(n.now);
  assert.equal(bea.game.stand, "put");
  w.far = 25 * 60;
  w.go(2 * MIN);
  assert.deepEqual(w.plays(), was);
  bea.game.go(n.now);
  w.far = 27 * 60;
  w.go(3 * MIN);
  assert.ok(w.plays().length > was.length, "and on");
  assert.deepEqual(w.early, []);
  // The room's told no more than it takes, and everything here still waits the whole of it.
  assert.equal(n.room.s.who.find((x) => x.id === bea.s.me).behind, 600);
});

test("a recording left for a few minutes asks where it would go on, and shows nothing past where they left it", () => {
  const w = room(), { bea, n } = w;
  bea.game.putTo(n.now - 5 * MIN, n.now, { copy: "rec" });
  w.far = 300;
  w.go(MIN);
  const since = n.now, was = w.plays();
  w.go(3 * MIN);
  assert.equal(bea.game.goneFrom(since, n.now), true);
  assert.equal(bea.game.stand, "gone");
  assert.deepEqual(w.plays(), was);
  assert.deepEqual(w.early, []);
});

test("opened again after an hour, it's covered before anything's drawn", () => {
  const w = room(), { bea, n } = w;
  w.go(20_000);
  const mine = JSON.parse(JSON.stringify(bea.game.mine));
  assert.ok(mine.last, "when they were last here is kept");
  const was = w.plays().length;
  w.go(60 * MIN);
  const again = new bea.code.Together({ facts: w.f.at(n.now), averages: w.f.averages, link: bea, mine, mode: "live", now: n.now });
  assert.equal(again.stand, "away");
  assert.ok(again.behind > 59 * 60, `${again.behind} s`);
  // (A phone that's new to the game counts a play from when ESPN would have had it.)
  assert.ok(Math.abs(again.plays.length - was) <= 2, `${again.plays.length} plays, ${was} when they left`);
});

test("put to what their television says, that's where it is; half a minute back is half a minute later", () => {
  const w = room({ into: 60 }), { bea, n } = w;
  const at = bea.game.timed()[20];
  bea.game.putTo(Date.parse(at.at), n.now, { copy: "rec" });
  n.run(500);
  assert.equal(bea.game.plays.at(-1).id, at.id);
  const b = bea.game.behind;
  bea.game.setBehind(b + 30, n.now);
  n.run(500);
  assert.ok(bea.game.plays.length <= 21 && Math.abs(bea.game.behind - b - 30) < 1);
});
