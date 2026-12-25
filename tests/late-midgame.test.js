// A football call's answer, late or not, as the server's own answerMidgame takes it (docs/PLAN-lost-signal.md, "Ten holes": 2, 3, 10), on a real game: somebody
// who says they're behind and isn't, somebody watching the drive on television with their phone in airplane mode, two phones of one
// person's. The rule alone: tests/late.test.js, tests/late-holes.test.js; the real routes and database: scripts/dev-test/check-late-answers.js.
// Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const { answerMidgame, game, readAllAlong, windowOpenedAt, windowCall, db, world, toldLive } = require("./fixtures/midgame-server");
const [S, MIN] = [1000, 60_000];

const me = { id: "alex", name: "Alex" };
const say = async (c, answer, o) => {
  try {
    await answerMidgame(me, "00000000-0000-0000-0000-000000000001", { league: "football/nfl", event: world.event, play: c.id, at: c.at, make: c.make, answer, bet: 40, ...o });
    return db.answers.find((a) => a.call_id === db.calls.find((x) => x.play === c.id).id && a.user_id === me.id).late_at ? "late" : "in";
  } catch (e) {
    if (!e.status) throw e;
    return e.message;
  }
};
const right = (plays, c) => windowCall(plays, c.make.part, true);

test("2: saying they're behind, with no clock of their own on the game, they're judged as live", async () => {
  const { plays, calls } = game(20 * MIN);
  readAllAlong(plays);
  // Silent since, or new to the couch, once it's over: every call of the night, right, as if before each play.
  const got = [];
  for (const c of calls) if (right(plays, c)) got.push(await say(c, right(plays, c), { moment: windowOpenedAt(plays, c.make.part) - S }));
  assert.ok(got.length > 5, `${got.length} calls`);
  assert.deepEqual([...new Set(got)], ["Too long ago to count"]);
  assert.equal(db.answers.length, 0);
  // Three minutes after one closed, saying when they tapped it: late, marked, one of the eight.
  const g = game(0);
  const c = g.calls[1];
  const opens = windowOpenedAt(g.plays, c.make.part);
  globalThis.gysReaches.set(world.event, [{ at: Date.now() - 3 * MIN - 5 * S, to: opens - 1 }, { at: Date.now() - 3 * MIN, to: opens }]);
  assert.equal(await say(c, right(g.plays, c), { moment: opens - S, tapped: Date.now() - 3 * MIN - 5 * S }), "late");
});

test("2: somebody really behind has one, and it's theirs to answer as ever", async () => {
  const { plays, calls } = game(20 * MIN);
  readAllAlong(plays);
  world.behind = true;
  const c = calls[2];
  const opens = windowOpenedAt(plays, c.make.part);
  assert.equal(await say(c, right(plays, c), { moment: opens - S }), "in");
  assert.match(await say(calls[3], right(plays, calls[3]), { moment: windowOpenedAt(plays, calls[3].make.part) + S }), /under way/);
  // But not one a phone of theirs has had live since.
  const d = calls[4];
  toldLive.set(`alex|${world.event}`, windowOpenedAt(plays, d.make.part) + 5 * MIN);
  assert.match(await say(d, right(plays, d), { moment: windowOpenedAt(plays, d.make.part) - S }), /under way/);
});

test("2: the app's own clock put back in a dead spot, the drive watched, then answered: late, one of the eight, five minutes from the tap", async () => {
  const { plays, calls } = game(20 * MIN);
  readAllAlong(plays);
  const c = calls[2];
  // The place goes ahead of the answer, so they've a clock of their own; live had told them the break.
  Object.assign(world, { behind: true, seen: c.at });
  toldLive.set(`alex|${world.event}`, c.at + 45 * S);
  const o = { live: false, stopped: true, moment: c.at + 10 * S };
  assert.equal(await say(c, right(plays, c), { ...o, tapped: Date.now() - 6 * MIN }), "Too long ago to count");
  assert.equal(await say(c, right(plays, c), { ...o, tapped: Date.now() }), "late");
  // Heard from live since it closed: no.
  toldLive.set(`alex|${world.event}`, windowOpenedAt(plays, calls[3].make.part) + 5 * MIN);
  assert.match(await say(calls[3], right(plays, calls[3]), { ...o, moment: calls[3].at + 10 * S, tapped: Date.now() }), /under way/);
});

test("3: airplane mode, the drive watched on television, then answered: not in time, by the phone's own word", async () => {
  for (const since of [75, 120, 180, 205, 240, 3600]) {
    const { plays: all, calls } = game(0);
    const c = calls[1];
    // The game as it stands `since` seconds after the call's first play, and nobody's phone but theirs reading it: till just before that play.
    const by = Date.now() - since * S - windowOpenedAt(all, c.make.part);
    const plays = all.map((p) => (p.at ? { ...p, at: new Date(Date.parse(p.at) + by).toISOString() } : p)).filter((p) => !p.at || Date.parse(p.at) <= Date.now());
    const from = c.make.part.from;
    const make = { ...c.make, part: { ...c.make.part, from: from.kind === "moment" ? { ...from, at: Math.round(from.at + by) } : from } };
    Object.assign(world, { plays, final: false });
    globalThis.gysReaches.set(world.event, [{ at: Date.now() - since * S - 30 * S, to: c.at + by, looked: Date.now() - since * S - 5 * S }]);
    const answer = Object.keys(make.odds)[0];
    const got = await say({ ...c, at: c.at + by, make }, answer, { live: true, moment: Date.now(), tapped: Date.now() });
    assert.match(got, /under way/, `${since} s after`);
    // Tapped before it, and only sent now: late, or too long ago.
    const late = await say({ ...c, at: c.at + by, make }, answer, { live: true, moment: Date.now() - since * S - 2 * S, tapped: Date.now() - since * S - 2 * S });
    assert.equal(late, since < 90 ? "in" : since < 360 ? "late" : "Too long ago to count", `${since} s after, tapped before`);
  }
});

test("3: the server only just started, the game an hour over: nothing's only just closed", async () => {
  const { plays, calls } = game(60 * MIN);
  assert.match(await say(calls[2], right(plays, calls[2]), { live: true, moment: Date.now(), tapped: Date.now() }), /under way/);
});

test("10: an older answer of theirs, come after a newer from another phone, never takes its place", async () => {
  const { plays, calls } = game(0);
  const c = calls[1];
  // Still open to everybody.
  Object.assign(world, { plays: plays.filter((p) => !p.at || Date.parse(p.at) < windowOpenedAt(plays, c.make.part)), final: false });
  const [yes, no] = Object.keys(c.make.odds);
  const now = Date.now();
  assert.equal(await say(c, no, { live: true, moment: c.at + 8 * S, tapped: now - 10 * S }), "in");
  assert.equal(await say(c, yes, { live: true, moment: c.at + 2 * S, tapped: now - 40 * S }), "in");
  assert.equal(db.answers[0].answer, no);
  assert.equal(await say(c, yes, { live: true, moment: c.at + 9 * S, tapped: now }), "in");
  assert.equal(db.answers[0].bet, 40);
  // A page that doesn't say when it was tapped: the same answer with another bet is another answer.
  assert.equal(await say(c, yes, { live: true, moment: c.at + 9 * S, bet: 10 }), "in");
  assert.equal(db.answers[0].bet, 10);
  assert.equal(db.answers[0].answer, yes);
});
