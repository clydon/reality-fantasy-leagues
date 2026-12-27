"use strict";
// Making an account (src/lib/auth.ts): an email's optional, so giving one never shuts the door till its letter comes (somebody was stuck at it, 2026-12-27). What an address on its own opens, an invite
// sent to it, waits until it's confirmed; and a letter that wasn't sent is said, without whose it was. The parts with accounts use zt- rows in the local database and take them out again
// (skipped without one). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like every test here */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local"), quiet: true });
process.env.BETTER_AUTH_SECRET ||= "a-secret-for-the-tests-and-nothing-else";
process.env.BETTER_AUTH_URL ||= "http://localhost:3000";
delete process.env.RESEND_API_KEY;
const DB = process.env.AUTH_DATABASE_URL || "";
const LOCAL = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB);
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });

/** What was said to the log while `run` ran. */
async function said(run) {
  const [log, error, out] = [console.log, console.error, []];
  console.log = console.error = (...a) => out.push(a.join(" "));
  try {
    await run();
  } finally {
    [console.log, console.error] = [log, error];
  }
  return out.join("\n");
}

test("an account made with an email is in at once; its address opens nothing till it's confirmed", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const { Pool } = require("pg");
  const db = new Pool({ connectionString: DB });
  try {
    await db.query("SELECT 1");
  } catch (e) {
    await db.end();
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  }
  const { auth } = jiti("../src/lib/auth.ts");
  const { loadOwnPendingInvite } = jiti("../src/lib/server/invites.ts");
  const { pool } = jiti("../src/lib/server/pool.ts");
  const [ann, email, password] = ["zt_su_ann", "zt_su_ann@example.invalid", "zt-password-1"];
  const down = async () => {
    await db.query(`DELETE FROM leagues WHERE slug = 'zt-su'`);
    await db.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_su\\_%'`);
  };
  try {
    await down();
    let made;
    const letters = await said(async () => (made = await auth.api.signUpEmail({ body: { name: "Ann", username: ann, email, password, callbackURL: "/" } })));
    assert.ok(made.token, "signed in as it's made");
    assert.equal(made.user.emailVerified, false, "its email still to confirm");
    assert.match(letters, /Confirm your email/, "and asked to, in its own time");
    assert.match(letters, /You.re in already/);
    const again = await auth.api.signInUsername({ body: { username: ann, password } });
    assert.ok(again.token, "and it signs in again before the letter's opened");
    await assert.rejects(auth.api.signUpEmail({ body: { name: "Ann", username: "zt_su_ann2", email, password } }), (e) => /USER_ALREADY_EXISTS/.test(e.body?.code), "a second account on that email is told so, not let think it's made");

    // An invite sent to the address, and one sent to the name.
    const league = (await db.query(`INSERT INTO leagues (name, slug, join_code, state) VALUES ('ZT', 'zt-su', 'ZTSU01', '{}') RETURNING id`)).rows[0].id;
    const invite = async (to) => (await db.query(`INSERT INTO league_invites (league_id, invited_by, identifier) VALUES ($1, $2, $3) RETURNING id`, [league, made.user.id, to])).rows[0].id;
    const [byEmail, byName] = [await invite(email), await invite(ann)];
    const me = { id: made.user.id };
    await assert.rejects(loadOwnPendingInvite(byEmail, me), (e) => e.status === 404, "anybody can type an address, so it isn't theirs yet");
    assert.equal((await loadOwnPendingInvite(byName, me)).league_id, league, "their own name is");
    await db.query(`UPDATE "user" SET "emailVerified" = true WHERE id = $1`, [made.user.id]);
    assert.equal((await loadOwnPendingInvite(byEmail, me)).league_id, league, "and the address, once it's confirmed");
  } finally {
    await down();
    await db.end();
    await pool.end().catch(() => null);
  }
});

test("a letter that isn't sent is said in the log and to whoever sent it, never whose it was", async () => {
  const { sendAuthEmail } = jiti("../src/lib/auth.ts");
  const had = globalThis.fetch;
  process.env.RESEND_API_KEY = "re_not_a_key";
  globalThis.fetch = async () => new Response(JSON.stringify({ statusCode: 422, name: "validation_error", message: "You can't send to sam@example.invalid." }), { status: 422, headers: { "content-type": "application/json" } });
  try {
    let threw = null;
    const log = await said(async () => {
      threw = await sendAuthEmail({ to: "sam@example.invalid", subject: "Confirm your email", text: "x" }).then(() => null, (e) => e);
    });
    assert.match(threw?.message ?? "", /validation_error/);
    assert.match(log, /"Confirm your email" wasn't sent/);
    assert.doesNotMatch(log + threw.message, /sam@/);
  } finally {
    globalThis.fetch = had;
    delete process.env.RESEND_API_KEY;
  }
});
