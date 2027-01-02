// Our bot signed out of ChatGPT's website (src/lib/bot-door.ts, src/lib/server/bot-door.ts): the admins are told once for each time it drops, again after three days, and never for a hiccup.
// No database and nothing sent: the pool, the bot's /health and the push are stood in for. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
process.env.RESEND_API_KEY = "";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const listen = require("../scripts/dev-test/listen.js");
const D = jiti("../src/lib/bot-door.ts");

const T = Date.parse("2026-12-28T00:00:00Z");
const [MIN, DAY] = [60_000, 86_400_000];
const out = (error, ok = null) => ({ ok, error, out: true });

test("one ask that found it signed out tells nobody; two in a row do, or ten minutes of it", () => {
  const one = D.look(null, out(T), T);
  assert.deepEqual(one, { is: { since: T, told: null }, tell: false });
  assert.equal(D.look(one.is, out(T), T + 5 * MIN).tell, false);
  assert.deepEqual(D.look(one.is, out(T + 2 * MIN), T + 2 * MIN), { is: { since: T, told: T + 2 * MIN }, tell: true });
  assert.equal(D.look(one.is, out(T), T + 10 * MIN).tell, true);
});

test("a hiccup is over with the next answer; so is a drop, and the next one is told of again", () => {
  const one = D.look(null, out(T), T).is;
  assert.deepEqual(D.look(one, { ok: T + MIN, error: T, out: true }, T + MIN), { is: { back: T + MIN }, tell: false });
  const back = D.look({ since: T, told: T + MIN }, { ok: T + DAY, error: T, out: true }, T + DAY).is;
  assert.deepEqual(back, { back: T + DAY });
  const again = D.look(back, out(T + 2 * DAY, T + DAY), T + 2 * DAY).is;
  assert.equal(D.look(again, out(T + 2 * DAY + MIN, T + DAY), T + 2 * DAY + MIN).tell, true);
});

test("said once, then each three days it stays so", () => {
  const told = { since: T, told: T };
  assert.equal(D.look(told, out(T + 2 * DAY), T + 2 * DAY).tell, false);
  assert.deepEqual(D.look(told, out(T + 3 * DAY), T + 3 * DAY), { is: { since: T, told: T + 3 * DAY }, tell: true });
});

test("a slow page, a bot starting over or one that's away neither starts it nor ends it", () => {
  const told = { since: T, told: T };
  for (const seen of [null, { ok: null, error: null, out: false }, { ok: T - DAY, error: T + DAY, out: false }]) {
    assert.deepEqual(D.look(null, seen, T + DAY), { is: null, tell: false });
    assert.deepEqual(D.look(told, seen, T + DAY), { is: told, tell: false });
  }
});

test("the words: what's happened, what the backup has left, and how it's put right", () => {
  const w = D.signedOutWords({ since: T }, { used: 90, resetsAt: "2027-01-01T01:02:00Z" }, "America/New_York");
  assert.deepEqual(w.mail.lines, [
    "Our bot’s been signed out of ChatGPT, since Sunday, December 27 at 7:00 PM.",
    "It’s answering from its backup, which has 10% of its month left, and starts again on Thursday, December 31 at 8:02 PM.",
    "To sign it in, be at the PC and ask Claude for “the bot’s sign-in window”.",
  ]);
  assert.equal(w.push.body, "It’s on its backup, with 10% of the month left. To sign it in, be at the PC and ask Claude for “the bot’s sign-in window”.");
  assert.match(D.signedOutWords({ since: T }, { used: 100, resetsAt: null }, "UTC").mail.lines[1], /has nothing left, so nothing’s being looked up/);
});

test("on the server: two looks at once are one email, one that couldn't go is tried in an hour, and with no key it's only logged", async (t) => {
  process.env.BOT_DOOR = "on";
  // (However slow this PC is just now: a stand-in that took over the 2.5 seconds read as a bot that's away.)
  t.mock.method(AbortSignal, "timeout", () => new AbortController().signal);
  const http = require("http");
  let last = { error_at: new Date(T).toISOString(), ok_at: null, error: "chatgpt: signed out (its log-in page)" };
  let needs = [];
  const bot = http.createServer((_, r) => r.end(JSON.stringify({ needs_login: needs, last: { chatgpt: last }, limits: { codex: { five_hour: { used_percent: 90, resets_at: "2099-01-01T00:00:00Z" } } } })));
  await listen(bot);
  t.after(() => bot.close());
  const { pool } = jiti("../src/lib/server/pool.ts");
  let kept = null;
  let letters = true;
  pool.query = async (sql, v = []) => {
    if (/SELECT value FROM app_settings/.test(sql)) return { rows: kept ? [{ value: JSON.parse(kept) }] : [] };
    if (/INSERT INTO app_settings/.test(sql)) return kept ? { rowCount: 0, rows: [] } : ((kept = v[1]), { rowCount: 1, rows: [] });
    if (/UPDATE app_settings/.test(sql)) return kept === v[2] ? ((kept = v[1]), { rowCount: 1, rows: [] }) : { rowCount: 0, rows: [] };
    if (/letters_sent/.test(sql)) return { rowCount: letters ? 1 : 0, rows: [] };
    if (/u.role = 'admin'/.test(sql)) return { rows: [{ id: "a", email: "owner@example.com", tz: null }] };
    return { rows: [], rowCount: 0 };
  };
  const said = [];
  t.mock.method(console, "log", (x) => /Subject: /.test(String(x)) && said.push(String(x)));
  t.mock.method(console, "error", () => {});
  const { lookAtDoor } = jiti("../src/lib/server/bot-door.ts");
  const at = { bot: `http://127.0.0.1:${bot.address().port}` };
  await lookAtDoor({ ...at, now: T });
  assert.equal(said.length, 0);
  last = { ...last, error_at: new Date(T + MIN).toISOString() };
  await Promise.all([lookAtDoor({ ...at, now: T + MIN }), lookAtDoor({ ...at, now: T + MIN })]);
  assert.equal(said.length, 1);
  assert.match(said[0], /Subject: Our bot’s been signed out of ChatGPT/);
  await lookAtDoor({ ...at, now: T + DAY });
  assert.equal(said.length, 1);
  letters = false;
  await lookAtDoor({ ...at, now: T + 4 * DAY });
  letters = true;
  await lookAtDoor({ ...at, now: T + 4 * DAY + 30 * MIN });
  assert.equal(said.length, 1);
  await lookAtDoor({ ...at, now: T + 4 * DAY + 61 * MIN });
  assert.equal(said.length, 2);
  last = { ...last, ok_at: new Date(T + 5 * DAY).toISOString() };
  await lookAtDoor({ ...at, now: T + 5 * DAY });
  assert.deepEqual(JSON.parse(kept), { back: T + 5 * DAY });

  // Signed out and answering all the same, without its account: told the same way, in words of its own.
  needs = ["chatgpt"];
  for (const m of [0, 1]) {
    last = { ok_at: new Date(T + 6 * DAY + m * MIN).toISOString(), error_at: null, error: null };
    await lookAtDoor({ ...at, now: T + 6 * DAY + m * MIN });
  }
  assert.equal(said.length, 3);
  assert.match(said[2], /still answering, without its account/);
  needs = [];
  last = { ...last, ok_at: new Date(T + 7 * DAY).toISOString() };
  await lookAtDoor({ ...at, now: T + 7 * DAY });
  assert.deepEqual(JSON.parse(kept), { back: T + 7 * DAY });
});
