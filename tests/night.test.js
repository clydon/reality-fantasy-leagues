// Live nights (docs/PLAN-settle-once.md step 4a; src/lib/server/night.ts, migration 0479): the night's ticket (signed here, for one
// season and episode, an hour, refused when tampered with, another night's, run out, or while the ask is off), the next-moment
// helpers, and the room versions the migration's triggers move: what's said, called (a call, its answers, what was said of it),
// scored (a result, its taps and marks), said in the show's chat and who's on (a session, a person joining and leaving) move the
// couch's room; a heartbeat, a solo watcher's line and a league's chat don't; research's results move the season's own room, and so
// does scoring once research is in (scripts/dev-test/room-versions.js, which the Neon rehearsal runs too). The database part runs in
// one transaction that's rolled back, on the local database only
// (skipped without one). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local"), quiet: true });
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });

const SECRET = "zt-night-secret";
const withSecret = (fn, env = {}) => {
  const was = { s: process.env.BETTER_AUTH_SECRET, o: process.env.NIGHT_ASK };
  process.env.BETTER_AUTH_SECRET = SECRET;
  if ("NIGHT_ASK" in env) process.env.NIGHT_ASK = env.NIGHT_ASK;
  else delete process.env.NIGHT_ASK;
  try {
    return fn();
  } finally {
    if (was.s === undefined) delete process.env.BETTER_AUTH_SECRET;
    else process.env.BETTER_AUTH_SECRET = was.s;
    if (was.o === undefined) delete process.env.NIGHT_ASK;
    else process.env.NIGHT_ASK = was.o;
  }
};
const N = jiti("../src/lib/server/night.ts");
const SEASON = "11111111-1111-4111-8111-111111111111";
const COUCH = "22222222-2222-4222-8222-222222222222";
const T0 = Date.parse("2026-12-17T20:00:00Z");
const status = (fn) => {
  try {
    fn();
    return 200;
  } catch (e) {
    return e.status ?? 500;
  }
};

test("night ticket: what's signed comes back, for its season and episode, for an hour", () =>
  withSecret(() => {
    const t = N.signTicket({ u: "zt-u1", c: COUCH, s: SEASON, n: 6, w: true }, T0);
    assert.ok(t && t.split(".").length === 2);
    const back = N.readTicket(t, SEASON, 6, T0 + 59 * 60_000);
    assert.deepEqual({ ...back, x: undefined }, { u: "zt-u1", c: COUCH, s: SEASON, n: 6, w: true, x: undefined });
    assert.equal(status(() => N.readTicket(t, SEASON, 6, T0 + 60 * 60_000)), 401, "an hour on, it's run out");
    assert.equal(status(() => N.readTicket(t, SEASON, 7, T0)), 401, "another episode");
    assert.equal(status(() => N.readTicket(t, COUCH, 6, T0)), 401, "another season");
    // Anyone else's: their name put in, the signature kept.
    const [body, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), u: "zt-u2" })).toString("base64url");
    assert.equal(status(() => N.readTicket(`${forged}.${sig}`, SEASON, 6, T0)), 401, "a changed ticket");
    assert.equal(status(() => N.readTicket(`${body}.${sig}x`, SEASON, 6, T0)), 401, "a changed signature");
    for (const bad of [undefined, null, "", "x", "a.b.c", 42, "x".repeat(2000)]) assert.equal(status(() => N.readTicket(bad, SEASON, 6, T0)), 401, `not a ticket: ${String(bad).slice(0, 10)}`);
  }));

test("night ticket: another secret's isn't one; the ask turned off hands none out and refuses the ones out there (404: back to the polls)", () => {
  const t = withSecret(() => N.signTicket({ u: "zt-u1", c: null, s: SEASON, n: 1, w: false }, T0));
  const was = process.env.BETTER_AUTH_SECRET;
  process.env.BETTER_AUTH_SECRET = "zt-another-secret";
  try {
    assert.equal(status(() => N.readTicket(t, SEASON, 1, T0)), 401);
  } finally {
    if (was === undefined) delete process.env.BETTER_AUTH_SECRET;
    else process.env.BETTER_AUTH_SECRET = was;
  }
  withSecret(
    () => {
      assert.equal(N.signTicket({ u: "zt-u1", c: null, s: SEASON, n: 1, w: false }, T0), null);
      assert.equal(status(() => N.readTicket(t, SEASON, 1, T0)), 404);
    },
    { NIGHT_ASK: "off" }
  );
});

test("next moments: the earliest after a point, nulls and the past left out; two reads' next as one", () => {
  assert.equal(N.firstAfter([5, 3, null, undefined, 9, NaN, Infinity], 3), 5);
  assert.equal(N.firstAfter([1, 2, 3], 3), null);
  assert.equal(N.firstAfter([], 0), null);
  assert.deepEqual(N.sooner({ ms: 10, wall: null }, { ms: 5, wall: 7 }), { ms: 5, wall: 7 });
  assert.deepEqual(N.sooner({ ms: null, wall: null }, { ms: null, wall: 3 }), { ms: null, wall: 3 });
});

const DB = process.env.AUTH_DATABASE_URL || "";
const LOCAL = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB);

test("room versions: what moves a couch's room and the season's, and what doesn't (rolled back)", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const { Pool } = require("pg");
  const { checkRooms } = require("../scripts/dev-test/room-versions");
  const pool = new Pool({ connectionString: DB, max: 1 });
  let c;
  try {
    c = await pool.connect();
  } catch (e) {
    await pool.end();
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  }
  try {
    await c.query("BEGIN");
    const failed = [];
    const ran = await checkRooms(c, (ok, what, detail) => ok || failed.push(`${what} (${detail})`), (line) => t.diagnostic(line));
    if (!ran) return t.skip("nothing to check it on here");
    assert.deepEqual(failed, []);
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
});
