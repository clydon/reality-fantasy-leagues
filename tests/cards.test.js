// Cards (docs/PLAN-settle-once.md step 3): the versions migration 0480's triggers move, each row of Appendix A written and then rewritten
// unchanged (scripts/dev-test/card-versions.js, which the Neon rehearsal runs too), in one transaction that's rolled back, on the local
// database only (skipped without one). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local"), quiet: true });

const DB = process.env.AUTH_DATABASE_URL || "";
const LOCAL = /^postgres(ql)?:\/\/[^@]*@(localhost|127\.0\.0\.1)(:\d+)?\//.test(DB);

test("card versions: what moves a game's, a season's and a person's, and what doesn't (rolled back)", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const { Pool } = require("pg");
  const { checkCards } = require("../scripts/dev-test/card-versions");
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
    const ran = await checkCards(c, (ok, what, detail) => ok || failed.push(`${what} (${detail})`), (line) => t.diagnostic(line));
    if (!ran) return t.skip("nothing to check it on here");
    assert.deepEqual(failed, []);
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
  }
});

const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });

test("a card's next moment: the earliest time still to come anywhere in what it was made from", () => {
  const { nextMoment } = jiti("../src/lib/server/cards.ts");
  const now = Date.parse("2026-12-18T12:00:00Z");
  const state = {
    episodes: [
      { number: 1, airsAt: "2026-12-11T01:00:00.000Z", endsAt: "2026-12-11T02:00:00.000Z" },
      { number: 2, airsAt: "2026-12-18T01:00:00.000Z" },
      { number: 3, airsAt: "2026-12-25T01:00:00.000Z", locksAt: "2026-12-24T23:00:00Z" },
    ],
    draft: { at: Date.parse("2026-12-20T00:00:00Z") },
    score: 1734523200000 - 1, // a number that isn't a time in range is still read as one only from 2017 on
    name: "2026-12-19 is not a time without its hour",
  };
  assert.equal(nextMoment([state], now), Date.parse("2026-12-20T00:00:00Z"));
  assert.equal(nextMoment([{ deadline: "2026-12-18T12:30:00Z" }, state], now), Date.parse("2026-12-18T12:30:00Z"));
  assert.equal(nextMoment([{ episodes: [{ airsAt: "2026-12-01T00:00:00Z" }] }], now), null);
  assert.equal(nextMoment([], now), null);
});

test("the shadow's differences: paths and the card they came from, never a value", () => {
  const { differences } = jiti("../src/lib/server/cards.ts");
  const where = new Map([["g1", "game=g1 seat=p1 mark=4"]]);
  const a = { moves: [{ leagueId: "g1", text: "Set your lineup", deadline: null }], shows: [{ results: { reveal: null } }], n: 1 };
  assert.deepEqual(differences(a, structuredClone(a), where), []);
  const b = structuredClone(a);
  b.moves[0].text = "Make your pick";
  b.shows[0].results.reveal = { episode: 5 };
  assert.deepEqual(differences(a, b, where), ["path=moves[0].text game=g1 seat=p1 mark=4", "path=shows[0].results.reveal"]);
  assert.deepEqual(differences({ moves: [1, 2] }, { moves: [1] }, where), ["path=moves.length"]);
  // A key missing on one side and undefined on the other is no difference (JSON drops both).
  assert.deepEqual(differences({ a: undefined, b: 1 }, { b: 1 }, where), []);
  assert.ok(!differences(a, b, where).some((d) => /lineup|pick/i.test(d)));
});
