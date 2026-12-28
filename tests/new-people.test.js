// What a stranger's new account can set off, and what stops it (src/lib/server/sign-ups.ts, newcomers.ts): accounts and letters by connection and by address, who's new, and our AI's share.
// No database: the pool's own answers are stood in for. On a real one, with a server: scripts/dev-test/check-new-people.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });

const { pool } = jiti("../src/lib/server/pool.ts");
const S = jiti("../src/lib/server/sign-ups.ts");
const N = jiti("../src/lib/server/newcomers.ts");
const { inAiRequest, aiRequestUser } = jiti("../src/lib/server/ai-usage.ts");

/** The pool answers with these, in turn by what's asked. */
const answers = (by) => {
  pool.query = async (sql, values) => {
    for (const [is, rows] of by) if (is.test(sql)) return ((r) => ({ rows: r, rowCount: r.length }))(typeof rows === "function" ? rows(values) : rows);
    throw new Error(`not expected: ${sql.slice(0, 80)}`);
  };
};
const HOUR = 3_600_000;

test("accounts from one connection: ten an hour, twenty-five a day, and another connection's its own", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-28T12:00:00Z") });
  for (let i = 0; i < 10; i++) {
    assert.equal(S.mayMakeOne("1.2.3.4"), null);
    S.countMade("1.2.3.4");
  }
  assert.equal(S.mayMakeOne("1.2.3.4"), S.LOTS_FROM_HERE);
  assert.equal(S.mayMakeOne("5.6.7.8"), null);
  t.mock.timers.tick(HOUR);
  for (let i = 0; i < 10; i++) S.countMade("1.2.3.4");
  t.mock.timers.tick(HOUR);
  for (let i = 0; i < 5; i++) {
    assert.equal(S.mayMakeOne("1.2.3.4"), null);
    S.countMade("1.2.3.4");
  }
  assert.equal(S.mayMakeOne("1.2.3.4"), S.LOTS_TODAY);
  t.mock.timers.tick(24 * HOUR);
  assert.equal(S.mayMakeOne("1.2.3.4"), null);
});

test("a lobby's guests are counted apart: as many as they may be from one connection, and it can still make its accounts", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-01-02T12:00:00Z") });
  for (let i = 0; i < 10; i++) {
    assert.equal(S.mayGuest("2.2.2.2"), null);
    S.countGuest("2.2.2.2");
  }
  assert.equal(S.mayGuest("2.2.2.2"), S.LOTS_OF_GUESTS);
  assert.equal(S.mayMakeOne("2.2.2.2"), null);
  assert.equal(S.mayGuest("3.3.3.3"), null);
});

test("letters: three a day ask about one address however it's typed and whoever asks; a new password's link is five; twelve from one connection", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-29T12:00:00Z") });
  assert.ok(S.mayWriteTo("confirm", "sam@example.com", "9.9.9.1") && S.mayWriteTo("confirm", " SAM@example.com", "9.9.9.2") && S.mayWriteTo("confirm", "sam@example.com", null));
  assert.equal(S.mayWriteTo("confirm", "sam@example.com", "9.9.9.3"), false);
  for (let i = 0; i < 5; i++) assert.ok(S.mayWriteTo("password", "sam@example.com", `9.9.8.${i}`), "asking about it never used up a new password's");
  assert.equal(S.mayWriteTo("password", "sam@example.com", "9.9.8.9"), false);
  for (let i = 0; i < 12; i++) assert.ok(S.mayWriteTo("confirm", `p${i}@example.com`, "9.9.7.1"));
  assert.equal(S.mayWriteTo("confirm", "p13@example.com", "9.9.7.1"), false);
});

test("a day's letters: the ones asking and the admins' stop well short of Resend's hundred, and a new password's never does", async () => {
  assert.ok(S.LETTERS_A_DAY.confirm + S.LETTERS_A_DAY.admins <= 50);
  assert.equal(S.LETTERS_A_DAY.password, undefined);
  let most;
  answers([[/letters_sent/, ([, n]) => ((most = n), n === null ? [{}] : [])]]);
  assert.equal(await S.oneMoreLetter("confirm"), false);
  assert.equal(most, S.LETTERS_A_DAY.confirm);
  assert.equal(await S.oneMoreLetter("password"), true);
  assert.equal(most, null);
});

test("let in as it's made while the doors are open, till a hundred have been in a day; never when the setting can't be read", async () => {
  const now = (value, made) => answers([[/signups/, [{ value, made }]]]);
  now(null, 3); assert.equal(await S.openNow(), true);
  now("open", S.MADE_A_DAY); assert.equal(await S.openNow(), false);
  now("invites", 0); assert.equal(await S.openNow(), false);
  answers([]); assert.equal(await S.openNow(), false);
});

/** What's kept of whether the bot's signed in to ChatGPT (bot-door.ts): on its backup, on the website, or nobody's looked yet. */
const [BACKUP, WEBSITE, UNSAID] = [[{ value: { since: 1, told: 1 } }], [{ value: { back: 1 } }], []];

test("our AI: somebody new has six a day of its backup's month and twelve of ChatGPT's website, new people twelve and forty-eight between them; nobody else is asked about, nor a site admin", async (t) => {
  process.env.NEWCOMERS_FROM = "2026-12-28T00:00:00Z";
  t.after(() => delete process.env.NEWCOMERS_FROM);
  let door = BACKUP;
  const is = (isnew, all, mine) => answers([[/AS isnew/, [{ isnew }]], [/FROM ai_usage/, [{ all, mine }]], [/bot_door/, door]]);
  const ask = (user, admin = false) => inAiRequest("/api/x", async () => {
    aiRequestUser(user, admin);
    return N.mayAsk();
  });
  is(true, 5, 5); await ask("new");
  is(true, 6, 6); await assert.rejects(ask("new"), (e) => e.status === 429 && e.message === N.NO_MORE_TODAY);
  is(true, 12, 0); await assert.rejects(ask("new"), { status: 429 });
  door = UNSAID;
  is(true, 12, 0); await assert.rejects(ask("new"), { status: 429 });
  door = WEBSITE;
  is(true, 47, 11); await ask("new");
  is(true, 12, 12); await assert.rejects(ask("new"), { status: 429 });
  is(true, 48, 0); await assert.rejects(ask("new"), { status: 429 });
  is(false, 50, 50); await ask("here-before");
  answers([]); await ask("admin", true);
  await N.mayAsk();
});

test("the clock leaves what's only new people's once their share's gone, and nothing before that", async (t) => {
  process.env.NEWCOMERS_FROM = "2026-12-28T00:00:00Z";
  t.after(() => delete process.env.NEWCOMERS_FROM);
  const is = (all, door = BACKUP) => {
    N.forgetHeld();
    answers([[/bot_door/, door], [/FROM ai_usage/, [{ all, mine: 0 }]], [/AS kind/, [{ kind: "season", id: "s1" }, { kind: "couch", id: "c1" }]]]);
  };
  is(11); assert.equal((await N.heldNow()).seasons.size, 0);
  is(47, WEBSITE); assert.equal((await N.heldNow()).seasons.size, 0);
  is(48, WEBSITE); assert.equal((await N.heldNow()).seasons.size, 1);
  is(12);
  const held = await N.heldNow();
  assert.deepEqual([[...held.seasons], [...held.couches]], [["s1"], ["c1"]]);
});

test("what every couch goes by isn't a new account's to write, but on a season that's only theirs", async (t) => {
  process.env.NEWCOMERS_FROM = "2026-12-28T00:00:00Z";
  t.after(() => delete process.env.NEWCOMERS_FROM);
  const is = (isnew, others) => answers([[/AS isnew/, [{ isnew }]], [/FROM on_it WHERE/, others ? [{}] : []]]);
  is(true, true); await assert.rejects(N.sharedIsnt("new", "s"), { status: 403 });
  is(true, false); await N.sharedIsnt("new", "s");
  is(false, true); await N.sharedIsnt("here-before", "s");
  await N.sharedIsnt(null, "s");
});
