// What an outsider found in answers sent late (December 24, 2026; docs/PLAN-lost-signal.md, "Ten holes"): a dead zone whose requests hang rather than fail,
// and somebody trying to win by it. The real queue (src/lib/outbox.ts) and the real rule (src/lib/sports/late.ts), time standing still but for what
// a test lets by. The same on a football call, through the server's own code: tests/late-midgame.test.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { Outbox, unheard } = jiti("../src/lib/outbox.ts");
const { cameIn, closedOn, hadBy, reached } = jiti("../src/lib/sports/late.ts");
const { reachOf } = jiti("../src/lib/server/sports/reaches.ts");
const [AT, S, MIN] = [1_800_000_000_000, 1000, 60_000];
const CALLS = ["mid", "call"];

/** The queue on a phone whose requests hang till `back`; what's still out then lands, oldest first. `land`: the server. */
function phone(back, land) {
  let [now, kept, n] = [0, null, 0];
  const [timers, out] = [[], []];
  const at = (t, run) => {
    const x = { t, run };
    timers.push(x);
    return () => void (x.t = Infinity);
  };
  const ok = (what) => (land(what, now), { status: 200, body: {}, date: AT + now });
  const ask = (what, ms) =>
    new Promise((done) => {
      if (now >= back) return void at(now + 100, () => done(ok(what)));
      const h = { go: () => (stop(), done(ok(what))) };
      const stop = at(now + ms, () => (out.splice(out.indexOf(h), 1), done({ status: 0, body: {}, date: null })));
      out.push(h);
    });
  at(back, () => out.splice(0).forEach((h) => h.go()));
  const box = new Outbox({
    load: () => kept,
    save: (v) => (kept = v),
    steady: () => now,
    later: (run, ms) => at(now + ms, run),
    online: () => true,
    key: () => `k${n++}`,
    turn: (run) => run(),
    send: (url, method, body, ms) => ask({ ...body, url, method }, ms),
  });
  box.answered(AT);
  const till = async (t) => {
    for (;;) {
      for (let i = 0; i < 60; i++) await null;
      const x = timers.filter((y) => y.t <= t).sort((a, b) => a.t - b.t)[0];
      if (!x) return void (now = t);
      timers.splice(timers.indexOf(x), 1);
      now = x.t;
      x.run();
    }
  };
  return { box, ask, at, till, now: () => now };
}
const call = (answer) => ({ kind: "call", slot: "call:1", url: "/api/x", body: { answer }, note: { value: answer } });

/** The answer tapped 5 s into a dead zone, its call closed at 10: how it came in, the signal back after `back` s, the reads begun at `starts`. */
async function deadZone(back, starts, beats = false) {
  let [heard, came] = [AT - 5 * S, null];
  const p = phone(back * S + 137, (x, now) => {
    if (x.beat) heard = AT + now; // watch-sessions.ts beatOwnSession
    else if (x.answer) came ??= cameIn({ closed: AT + 10 * S, tapped: x.tapped, heard, now: AT + now, lates: 0 });
  });
  // src/new/outbox.ts ask, as the watch along's reads go by it: one try of the answer first, then the read, 20 s at most.
  const read = async () => {
    await p.box.saidFirst(CALLS);
    const url = p.box.waits(CALLS) && !beats ? unheard("/api/night/s/1?t=x&beat=1") : "/api/night/s/1?t=x&beat=1";
    const told = p.box.asked();
    const r = await p.ask({ beat: url.includes("beat=1") }, 20 * S);
    told({ ok: !!r.status, date: r.date });
    p.at(p.now() + 5 * S, read);
  };
  p.at(starts * S, read);
  p.at(5 * S, () => p.box.put(call("Yes")));
  await p.till((back + 60) * S);
  return came;
}

test("1: a dead zone's own heartbeats don't refuse an answer tapped in time", async () => {
  const no = [];
  let before = 0;
  for (let back = 45; back <= 240; back += 5)
    for (let starts = 0; starts < 5; starts++) {
      const came = await deadZone(back, starts);
      if (came !== "late") no.push(`${back} s, from ${starts}: ${came}`);
      if ((await deadZone(back, starts, true)) === "closed") before++;
    }
  assert.deepEqual(no, []);
  assert.ok(before > 50, `with the heartbeat left on, ${before} of 200 were refused: the test still sees it`);
});

test("1: what a watch along's read is without its heartbeat", () => {
  assert.equal(unheard("/api/night/s/6?t=a.b&beat=1&on=1"), "/api/night/s/6?t=a.b&on=1");
  assert.equal(unheard("/api/sports/league/chat?league=football%2Fnfl&on=4&told=1"), "/api/sports/league/chat?league=football%2Fnfl&on=4");
  assert.equal(unheard("/api/seasons/s/watch/6/together?couch=c&beat=1"), "/api/seasons/s/watch/6/together?couch=c");
  assert.equal(unheard("/api/sports/midgame"), "/api/sports/midgame");
  assert.equal(new URLSearchParams(unheard(`/api/screen?p=${encodeURIComponent("/api/seasons/s/watch/6?at=1&beat=1")}&p=%2Fapi%2Fx`).split("?")[1]).getAll("p").join(), "/api/seasons/s/watch/6?at=1,/api/x");
  // The clock kept for the couch, and the night's session: held till the answer's in.
  assert.equal(unheard("/api/seasons/s/watch/6/session?couch=c", "POST"), null);
  assert.equal(unheard("/api/seasons/s/watch/6/together?couch=c", "POST"), null);
  assert.equal(unheard("/api/seasons/s/watch/6/calls?couch=c", "POST"), "/api/seasons/s/watch/6/calls?couch=c");
});

test("3: tapped after it closed, by the phone's own word, isn't in time, however soon it comes", () => {
  assert.equal(cameIn({ closed: AT, tapped: AT + 29 * S, heard: 0, now: AT + 30 * S, lates: 8 }), "closed");
  assert.equal(cameIn({ closed: AT, tapped: AT + 9 * S, heard: 0, now: AT + 12 * S, lates: 8 }), "open", "a phone hears a little after us");
  assert.equal(cameIn({ closed: AT, tapped: null, heard: 0, now: AT + 12 * S, lates: 8 }), "open", "a page that doesn't say");
});

test("3: a play first read after nobody had asked for a while came when a play does, not then", () => {
  // Read every 5 s up to 100, then not till 250: the play of 110 had been up since 170 at the latest.
  const log = [];
  for (let t = 60; t <= 100; t += 5) reached(log, AT + t * S, AT + 40 * S);
  reached(log, AT + 250 * S, AT + 200 * S);
  assert.equal(hadBy(log, AT + 110 * S), AT + 170 * S);
  assert.equal(hadBy(log, AT + 200 * S), AT + 250 * S, "one that's only just been came as it was read");
  // Read all along, it's as it was read, however slow ESPN was.
  const slow = [];
  for (let t = 60; t <= 245; t += 5) reached(slow, AT + t * S, AT + 40 * S);
  reached(slow, AT + 250 * S, AT + 110 * S);
  assert.equal(hadBy(slow, AT + 110 * S), AT + 250 * S);
  // The server only just started, the game long over: nothing's only just closed.
  assert.equal(hadBy(reached([], AT + 3600 * S, AT), AT - 600 * S), AT - 540 * S);
  // A recording's plays have no time of the wall's, and wound back it's another showing.
  const tape = reached(reached([], AT, AT, true), AT + 60 * S, AT - 900 * S, true);
  assert.deepEqual([hadBy(tape, AT - 900 * S), hadBy(tape, AT)], [AT + 60 * S, null]);
  assert.equal(hadBy(reached(reached([], AT, AT, true), AT + 60 * S, AT - 20 * S, true), AT), AT, "a play taken back isn't");
  assert.equal(hadBy(reached([], AT + 3600 * S, AT, true), AT - 600 * S), AT + 3600 * S);
});

test("3: how far a game's got is read off ESPN's own answer", () => {
  const at = (s) => ({ wallclock: new Date(AT + s * S).toISOString() });
  assert.equal(reachOf({ drives: { previous: [{ plays: [at(1), at(9)] }, { plays: [at(12)] }], current: { plays: [at(20), {}] } } }), AT + 20 * S);
  assert.equal(reachOf({ plays: [at(5), { wallclock: "?" }] }), AT + 5 * S);
  for (const x of [{}, { plays: null, drives: {} }, { drives: { previous: [null] } }]) assert.equal(reachOf(x), null);
});

test("4: tapped again after it closed, with no signal: the answer given in time still goes", async () => {
  const got = [];
  const p = phone(120 * S, (x) => got.push([x.answer, x.tapped]));
  p.at(50 * S, () => void p.box.put(call("Yes")).done.catch(() => {}));
  p.at(100 * S, () => p.box.put(call(null))); // it closed at 60: a tap on your own answer, to see that it's in
  await p.till(200 * S);
  assert.deepEqual(got, [["Yes", AT + 50 * S], [null, AT + 100 * S]]);
});

test("5: paused with no signal, a call still open there isn't refused", () => {
  // The server has the clock running since 38:00. Paused at 40:10, the pause unsent; it has the call closing at 41:00.
  const closed = closedOn({ at: 38 * MIN, since: AT, changed: AT }, 41 * MIN);
  const o = { closed, stopped: true, tapped: AT + 3.5 * MIN, heard: AT + 2 * MIN, now: AT + 5 * MIN, lates: 0 };
  assert.equal(cameIn(o), "late");
  assert.equal(cameIn({ ...o, stopped: false }), "closed");
  // Twenty minutes into the pause, it's five from the tap that count; and always one of the eight, never in time unmarked.
  assert.equal(cameIn({ ...o, tapped: AT + 20 * MIN, now: AT + 20 * MIN + 5 * S }), "late");
  assert.equal(cameIn({ ...o, tapped: AT + 20 * MIN, now: AT + 26 * MIN }), "long");
  assert.equal(cameIn({ ...o, tapped: AT + 20 * MIN, now: AT + 20 * MIN + 5 * S, lates: 8 }), "lots");
  // A phone that's been heard from since it closed had a signal to say it by.
  assert.equal(cameIn({ ...o, heard: AT + 4 * MIN }), "closed");
});

test("6: a line taken back on its way isn't said", async () => {
  const got = [];
  const p = phone(60 * S, (x) => got.push(`${x.method} ${x.url.split("?")[0]}`));
  let key;
  p.at(0, () => void ({ key } = p.box.put({ kind: "say", url: "/api/x", undo: "/api/x/:key", body: { text: "no" } })));
  p.at(3 * S, () => assert.equal(p.box.takeOut(key), true));
  await p.till(100 * S);
  assert.deepEqual(got, [`DELETE /api/x/${key}`]);
});

test("9: a pause half an hour on doesn't open a call that closed long ago", () => {
  // Paused at 70:00, AT + 32 min, their clock heard from all the way there: it closed at 41:00.
  const clock = { at: 70 * MIN, since: null, changed: AT + 32 * MIN, been: [{ to: 70 * MIN, at: AT + 32 * MIN }] };
  assert.equal(closedOn(clock, 41 * MIN), AT + 3 * MIN);
  const o = { closed: AT + 3 * MIN, tapped: AT + 32 * MIN, heard: AT + 32 * MIN, now: AT + 32 * MIN + 5 * S, lates: 8 };
  assert.equal(cameIn(o), "closed");
  // Going on again is the same.
  assert.equal(closedOn({ ...clock, since: AT + 50 * MIN }, 41 * MIN), AT + 3 * MIN);
});

test("9: a clock put back before the close opens it again, unless they'd been shown how it came out", () => {
  // They'd been to 45:00; now it's at 38:00, running since AT + 10 min.
  const clock = { at: 38 * MIN, since: AT + 10 * MIN, changed: AT + 10 * MIN, been: [{ to: 45 * MIN, at: AT + 7 * MIN }] };
  assert.equal(closedOn(clock, 41 * MIN), AT + 13 * MIN, "as their clock gets there");
  assert.equal(closedOn(clock, 41 * MIN, AT + 3 * MIN), AT + 3 * MIN, "shown by then");
  assert.equal(closedOn({ ...clock, since: null }, 41 * MIN), null);
  assert.equal(closedOn({ ...clock, since: null }, 41 * MIN, AT + 3 * MIN), AT + 3 * MIN);
});

test("9: back after ten minutes, the TV had been stopped, the clock put right: a call still ahead of them there is open", () => {
  // Left at 20:00. The return bar carried the clock on to 30:00 (AT) and told the couch; put back to 20:00 15 s later.
  const clock = { at: 20 * MIN, since: AT + 15 * S, changed: AT + 15 * S, been: [{ to: 30 * MIN, at: AT }] };
  // A friend's call closes at 25:00; tapped at 23:00 on their own clock, with a signal.
  const now = AT + 15 * S + 3 * MIN;
  assert.equal(cameIn({ closed: closedOn(clock, 25 * MIN), tapped: now, heard: now - 5 * S, now: now + 300, lates: 0 }), "open");
});
