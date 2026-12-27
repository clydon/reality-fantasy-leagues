/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// I'm in, said before a game starts, and watching it (src/lib/server/sports/watching.ts; db/migrations/0515): on a database, rolled back.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local"), quiet: true });
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });

const LOCAL = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "");
const LEAGUE = "football/zt-watch";
const HOUR = 3_600_000;

test("in for a game is only that till they open it once it's on, and everybody on the couch sees it", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const { pool } = jiti("../src/lib/server/db.ts");
  const { couchWatching, setWatching } = jiti("../src/lib/server/sports/watching.ts");
  const { watchingNow } = jiti("../src/lib/server/watching-now.ts");
  let c;
  try {
    c = await pool.connect();
  } catch (e) {
    await pool.end();
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  }
  const real = pool.query;
  try {
    await c.query("BEGIN");
    // (What they ask, they ask of this one connection.)
    pool.query = (...a) => c.query(...a);
    const user = (who) => ({ id: `zt_w_${who}`, name: who });
    for (const who of ["me", "riley", "sam"]) await c.query(`INSERT INTO "user" (id, name, email, "emailVerified", username) VALUES ($1, $2, $3, true, $1)`, [`zt_w_${who}`, who, `zt_w_${who}@zt.invalid`]);
    const couch = (await c.query("INSERT INTO couches (name) VALUES ('ZT watch') RETURNING id")).rows[0].id;
    for (const who of ["me", "riley", "sam"]) await c.query("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch, `zt_w_${who}`]);
    // Sam keeps When I'm watching to himself.
    await c.query("INSERT INTO user_settings (user_id, share_where) VALUES ('zt_w_sam', false)");
    const now = Date.now();
    const start = new Date(now + 3 * HOUR).toISOString();
    const say = (who, on, o = {}) => setWatching(user(who), couch, { league: LEAGUE, game: "zt-1", on, ...o }, o.now ?? now);
    const seen = async (by = "me") => ((r) => [r.watching.map((x) => x.name).join(), r.in.map((x) => x.name).join()])(await couchWatching(user(by), couch, LEAGUE));
    const hub = async () => (await watchingNow(user("me"), couch, [{ teams: async () => null }])).map((x) => x.name).join();

    await say("riley", true, { at: start });
    await say("sam", true, { at: start });
    assert.deepEqual([await seen(), await hub()], [["", "riley,sam"], ""], "said before it starts: in, by everybody who said so, and nobody's watching anything");
    const after = Date.parse(start) + 60_000;
    await say("riley", true, { now: after });
    await say("sam", true, { now: after });
    assert.deepEqual([await seen(), await hub()], [["riley", "riley,sam"], "riley"], "opened once it's on: watching it, for whoever shares that; and he'd still said he's in");
    assert.deepEqual(await seen("sam"), ["riley,sam", "riley,sam"], "his own is always his to see");
    await say("riley", false);
    assert.deepEqual(await seen(), ["", "sam"], "not after all");
    // A start that's gone, or days off, isn't a game tonight.
    for (const at of [new Date(now - HOUR).toISOString(), new Date(now + 72 * HOUR).toISOString(), "soon"]) {
      await say("riley", true, { at });
      assert.deepEqual(await seen(), ["riley", "sam"], at);
      await say("riley", false);
    }

    // Just me (src/new/just-me.ts): their place is kept as theirs, and nobody's told of it, themselves neither; nor of a mark that landed after it.
    const { setPlace } = jiti("../src/lib/server/sports/places.ts");
    const place = (who, more = {}) => setPlace(`zt_w_${who}`, { game: "zt-1", league: LEAGUE, place: { wall: Date.now(), moment: null, words: "Q1 9:40", mode: "live", running: true, ...more }, clock: { mode: "live" } });
    await place("riley");
    assert.deepEqual([await seen(), await hub()], [["riley", "sam"], "riley"], "a game's watch along open: watching it");
    // Closed by his own hand: nobody has him on it, by his place there or by a mark; what he'd said of tonight stands; and open again, there he is.
    await say("riley", true, { now: after });
    await say("riley", false, { left: true });
    await place("riley", { out: true });
    assert.deepEqual([await seen(), await hub(), await seen("riley")], [["", "sam"], "", ["", "sam"]], "left it: not on it, on anybody's page");
    await say("sam", true, { at: start, now });
    await say("sam", false, { left: true });
    assert.equal((await seen())[1], "sam", "I'm in, said before it, is for him to take back");
    await place("riley");
    assert.deepEqual([await seen(), await hub()], [["riley", "sam"], "riley"], "in again");
    const word = Date.now();
    await place("riley", { just: word });
    assert.deepEqual([await seen(), await hub(), await seen("riley")], [["", "sam"], "", ["", "sam"]], "with the couch's switch off, not a word of it");
    // Another screen of theirs, left open on it with the couch: what it says of its place doesn't undo it, and it hears.
    assert.equal((await place("riley")).just, word);
    assert.deepEqual([await seen(), await hub()], [["", "sam"], ""], "nor by another screen of theirs that's still on it");
    assert.equal((await place("riley", { just: -(word - 60_000) })).just, word, "nor by an older word");
    const { hereOn, switched } = jiti("../src/lib/server/sports/here.ts");
    const on = (who) => hereOn(`zt_w_${who}`, { couchId: couch, league: LEAGUE, event: "zt-1" }, { live: true, at: null, running: true });
    await on("riley");
    assert.deepEqual((await on("me")).map((x) => x.name), [], "whose phone goes on asking as if the couch were on");
    await say("riley", true, { now: after });
    assert.deepEqual([await seen(), await hub()], [["", "sam"], ""], "nor of a mark on it that got there late");
    const back = (await place("riley", { just: -(word + 1) })).just;
    switched("zt_w_riley", "zt-1", back);
    await on("riley");
    assert.deepEqual([await seen(), await hub(), (await on("me")).map((x) => x.name)], [["riley", "sam"], "riley", ["riley"]], "on again: there they are, at once");
    switched("zt_w_riley", "zt-1", back);
    assert.equal((await on("me")).length, 1, "the same word again moves nobody");
    switched("zt_w_riley", "zt-1", (await place("riley", { just: Date.now() + 60_000 })).just);
    assert.equal((await on("me")).length, 0, "off again: out of who's here at once");
    assert.ok((await place("riley")).just <= Date.now(), "a phone whose clock runs ahead hasn't the last word for good");
    await place("riley", { just: -Date.now() - 1 });
    // Before a game starts there's no place, only the mark: turned off, it's taken back on every couch of theirs.
    const second = (await c.query("INSERT INTO couches (name) VALUES ('ZT watch 2') RETURNING id")).rows[0].id;
    for (const who of ["me", "riley"]) await c.query("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [second, `zt_w_${who}`]);
    const on2 = async () => ((r) => r.in.map((x) => x.name).join())(await couchWatching(user("me"), second, LEAGUE));
    for (const id of [couch, second]) await setWatching(user("riley"), id, { league: LEAGUE, game: "zt-2", on: true, at: start }, now);
    assert.equal(await on2(), "riley");
    await setWatching(user("riley"), couch, { league: LEAGUE, game: "zt-2", on: false });
    assert.equal(await on2(), "riley", "not after all, said to one couch, is that couch's");
    await setWatching(user("riley"), couch, { league: LEAGUE, game: "zt-2", on: false, everywhere: true });
    assert.equal(await on2(), "", "just me is every couch's");
  } finally {
    pool.query = real;
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
});
