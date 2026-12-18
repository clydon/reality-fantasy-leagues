// Live nights (docs/PLAN-settle-once.md step 4a; src/lib/server/night.ts, migration 0479): the night's ticket (signed here, for one
// season and episode, an hour, refused when tampered with, another night's, run out, or while the ask is off), the next-moment
// helpers, and the room versions the migration's triggers move: what's said, called (a call, its answers, what was said of it),
// scored (a result, its taps and marks), said in the show's chat and who's on (a session, a person joining and leaving) move the
// couch's room; a heartbeat, a solo watcher's line and a league's chat don't; research's results move the season's own room, and so
// does scoring once research is in. The database part runs in one transaction that's rolled back, on the local database only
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
  const pool = new Pool({ connectionString: DB, max: 1 });
  let c;
  try {
    c = await pool.connect();
  } catch (e) {
    await pool.end();
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  }
  try {
    const have = await c.query("SELECT to_regclass('room_versions') AS t");
    if (!have.rows[0].t) return t.skip("migration 0479 not applied here");
    await c.query("BEGIN");
    // Any season, couch and person on this database: everything below is rolled back.
    const { rows } = await c.query(`SELECT COALESCE((SELECT season_id FROM season_decisions WHERE status = 'accepted' AND kind IN ('event', 'elimination', 'noexit') ORDER BY season_id LIMIT 1), (SELECT id FROM show_seasons ORDER BY id LIMIT 1)) AS s, (SELECT id FROM couches ORDER BY id LIMIT 1) AS c, (SELECT id FROM "user" ORDER BY id LIMIT 1) AS u`);
    const { s, c: couch, u } = rows[0];
    if (!s || !couch || !u) return t.skip("no season, couch or person here");
    const room = async (cid = couch) => Number((await c.query("SELECT v FROM room_versions WHERE season_id = $1 AND couch_id = $2", [s, cid])).rows[0]?.v ?? 0);
    const season = () => room(N.SEASON_ROOM);
    const moves = async (what, fn, by = 1, of = room) => {
      const before = await of();
      await fn();
      assert.equal((await of()) - before, by, what);
    };

    await moves("a line said on the couch", () => c.query("INSERT INTO watch_reactions (season_id, episode, runtime_ms, user_id, couch_id, kind, text) VALUES ($1, 1, 60000, $2, $3, 'text', 'zt')", [s, u, couch]));
    await moves("a solo line moves nothing", () => c.query("INSERT INTO watch_reactions (season_id, episode, runtime_ms, user_id, couch_id, kind, text) VALUES ($1, 1, 60000, $2, NULL, 'text', 'zt')", [s, u]), 0);
    await moves("a line taken back", () => c.query("DELETE FROM watch_reactions WHERE season_id = $1 AND couch_id = $2 AND text = 'zt'", [s, couch]));

    const session = (await c.query("INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode, clock_ms) VALUES ($1, 1, $2, $3, 'stream', 0) RETURNING id", [s, couch, u])).rows[0].id;
    await moves("someone joining", () => c.query("INSERT INTO watch_session_people (session_id, user_id) VALUES ($1, $2)", [session, u]));
    await moves("a heartbeat moves nothing", () => c.query("UPDATE watch_session_people SET seen_at = now() + interval '1 second' WHERE session_id = $1", [session]), 0);
    await moves("touching the session moves nothing", () => c.query("UPDATE watch_sessions SET updated_at = now() WHERE id = $1", [session]), 0);
    await moves("the clock starting", () => c.query("UPDATE watch_sessions SET running_since = now() WHERE id = $1", [session]));
    await moves("the clock moved", () => c.query("UPDATE watch_sessions SET clock_ms = 90000 WHERE id = $1", [session]));
    await moves("together's version", () => c.query("UPDATE watch_sessions SET version = version + 1 WHERE id = $1", [session]));
    await moves("someone leaving", () => c.query("UPDATE watch_session_people SET left_at = now() WHERE session_id = $1", [session]));
    await moves("coming back", () => c.query("UPDATE watch_session_people SET left_at = NULL WHERE session_id = $1", [session]));

    const call = (await c.query(`INSERT INTO show_calls (season_id, episode, couch_id, made_by, ask, anchor, made_at_ms, span_ms, mode) VALUES ($1, 1, $2, $3, '{}', '{}', 60000, 60000, 'stream') RETURNING id`, [s, couch, u])).rows[0].id;
    await moves("a call answered", () => c.query("INSERT INTO show_call_answers (call_id, who, user_id, answer) VALUES ($1, $2, $2, 'Yes')", [call, u]));
    await moves("an answer taken back", () => c.query("UPDATE show_call_answers SET taken_back_at = now() WHERE call_id = $1", [call]));
    await moves("what happened, said", () => c.query("INSERT INTO show_call_said (call_id, user_id, answer, at_ms) VALUES ($1, $2, 'Yes', 70000)", [call, u]));
    await moves("a call ended", () => c.query("UPDATE show_calls SET ended_at = now() WHERE id = $1", [call]));
    await moves("a solo call moves nothing", () => c.query(`INSERT INTO show_calls (season_id, episode, couch_id, made_by, ask, anchor, made_at_ms, span_ms, mode) VALUES ($1, 1, NULL, $2, '{}', '{}', 60000, 60000, 'stream')`, [s, u]), 0);

    await moves("a show chat line", () => c.query("INSERT INTO chat_messages (league_id, user_id, author_name, type, text, couch_id, season_id) VALUES (NULL, $1, 'zt', 'message', 'zt', $2, $3)", [u, couch, s]));
    const league = (await c.query("SELECT id FROM leagues ORDER BY id LIMIT 1")).rows[0]?.id;
    if (league) await moves("a league's chat moves nothing", () => c.query("INSERT INTO chat_messages (league_id, user_id, author_name, type, text) VALUES ($1, $2, 'zt', 'message', 'zt')", [league, u]), 0);

    // Scoring on an episode research hasn't reached: the couch's room only.
    const ep = 99;
    await c.query("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number = $2", [s, ep]);
    const result = (await c.query(`INSERT INTO live_results (season_id, episode, couch_id, entry, kind, moment, people) VALUES ($1, $2, $3, 'zt', 'event', 'zt', '{"zt"}') RETURNING id`, [s, ep, couch])).rows[0].id;
    await moves("a tap", () => c.query("INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode) VALUES ($1, $2, 61000, 'stream')", [result, u]));
    await moves("a tap, the season's untouched before research", () => c.query("UPDATE live_result_taps SET taken_back_at = now() WHERE result_id = $1", [result]), 0, season);
    await moves("a mark", () => c.query("INSERT INTO live_result_marks (result_id, user_id, revealed_at) VALUES ($1, $2, now())", [result, u]));

    // Research's results: the season's room; and then scoring moves the season's too.
    const decision = (await c.query("SELECT id, episode_number FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind IN ('event', 'elimination', 'noexit') LIMIT 1", [s])).rows[0];
    if (decision) {
      await moves("research's result touched", () => c.query("UPDATE season_decisions SET status = status WHERE id = $1", [decision.id]), 1, season);
      const after = (await c.query(`INSERT INTO live_results (season_id, episode, couch_id, entry, kind, moment, people) VALUES ($1, $2, $3, 'zt', 'event', 'zt', '{"zt2"}') RETURNING id`, [s, decision.episode_number, couch])).rows[0].id;
      await moves("a tap once research is in: the season's too", () => c.query("INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode) VALUES ($1, $2, 62000, 'stream')", [after, u]), 1, season);
    } else t.diagnostic("no research results on this season: its room not checked");
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
});
