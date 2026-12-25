// An answer tapped in time and sent late (src/lib/sports/late.ts; docs/PLAN-lost-signal.md): the cases the app and the party's rooms share, the
// edges that are the app's own, when a show's call closed on somebody's clock, and what somebody trying to cheat with it gets. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { cameIn, closedOn, tapOf, lateWords, LATE_MS, LATE_MOST } = jiti("../src/lib/sports/late.ts");
const { winBack, cameLate } = jiti("../src/lib/late-words.ts");
const { cases } = require("./fixtures/late-cases.json");

const AT = 1_800_000_000_000;
const s = (n) => (n == null ? 0 : AT + n * 1000);
const came = (o) => cameIn({ closed: AT, tapped: null, heard: 0, lates: 0, ...o });

for (const [what, c, counts] of cases)
  test(`shared with the rooms: ${what}`, () => {
    const got = came({ tapped: s(c.tapped), heard: s(c.heard), now: s(c.sent), lates: c.lates });
    assert.equal(got === "late" || got === "open", counts, got);
  });

test("the rooms' numbers are these", (t) => {
  const [protocol, room] = ["protocol.ts", "room.ts"].map((f) => path.join(__dirname, "..", "rooms", "src", f));
  if (!fs.existsSync(protocol)) return t.skip("no rooms on this branch");
  assert.equal(jiti(protocol).LATE_MS, LATE_MS);
  assert.equal(jiti(protocol).SAME_BREAK_MS, jiti("../src/lib/sports/call-prompt.ts").SAME_BREAK_MS);
  assert.match(fs.readFileSync(room, "utf8"), new RegExp(`late: ${LATE_MOST}\\b`));
});

test("half a minute after it closed is in time as ever, whatever else is so", () => {
  assert.equal(came({ tapped: s(-2), heard: s(25), now: s(30) }), "open");
  assert.equal(came({ tapped: s(-2), heard: s(-9), now: s(31) }), "late");
});

test("not closed, that the server knows: in time", () => {
  assert.equal(came({ closed: null, tapped: s(-2), heard: s(5000), now: s(5000) }), "open");
});

test("why it doesn't count", () => {
  assert.equal(came({ tapped: s(-5), heard: s(60), now: s(90) }), "closed");
  assert.equal(came({ tapped: s(-5), heard: s(-20), now: s(400) }), "long");
  assert.equal(came({ tapped: s(-5), heard: s(-20), now: s(60), lates: 8 }), "lots");
  assert.equal(winBack(lateWords("long"), true, 20), "Too long ago to count. Your 20 is back");
  assert.equal(winBack(lateWords("closed"), true, 20), "It had closed by then. Your 20 is back");
  assert.equal(winBack("Too late: it's under way", false, 20), "Too late: it's under way");
  assert.equal(winBack(lateWords("lots"), true, null), "It had closed by then");
  assert.equal(winBack(lateWords("closed"), true, 20, true), "It had closed by then. Your first answer counts", "changed too late: their points are still on the first");
});

test("somebody trying it: a tap from the future, a clock set back, a page that says nothing", () => {
  const now = s(90);
  assert.equal(tapOf(now + 60_000, now), now, "never later than now");
  assert.equal(came({ tapped: tapOf(now + 60_000, now), heard: s(-20), now }), "closed");
  for (const x of ["1", -4, NaN, null, undefined, {}]) assert.equal(tapOf(x, now), null);
  // The phone had it live as the call closed: whatever it says of the tap, no.
  for (const tapped of [s(-3600), s(-1), null]) assert.equal(came({ tapped, heard: s(20), now }), "closed");
  // Off the line all along, and it lies: five minutes, eight times.
  assert.equal(came({ tapped: s(-1), heard: s(-20), now: s(301) }), "long");
});

test("a show's call closes as their own clock gets there", () => {
  const clock = { at: 40 * 60_000, since: AT, changed: AT };
  assert.equal(closedOn(clock, 42 * 60_000), s(120));
  assert.equal(closedOn({ ...clock, since: null }, 42 * 60_000), null, "paused before it: still open");
  assert.equal(closedOn({ ...clock, at: 50 * 60_000 }, 42 * 60_000), AT, "jumped past it: closed then");
  assert.equal(closedOn({ at: 50 * 60_000, since: null, changed: s(9) }, 42 * 60_000), s(9));
  assert.equal(closedOn(null, 42 * 60_000), null);
});

test("whose came late, beside the name", () => {
  const a = (name, more) => ({ name, ...more });
  assert.equal(cameLate([a("Riley"), a("Sam")]), null);
  assert.equal(cameLate([a("Riley", { late: true }), a("Sam"), a("Alex", { late: true, you: true })]), "Riley, late");
  assert.equal(cameLate(["Riley", "Sam"].map((x) => a(x, { late: true }))), "Riley and Sam, late");
  assert.equal(cameLate(["Riley", "Sam", "Jo"].map((x) => a(x, { late: true }))), "3 late");
});
