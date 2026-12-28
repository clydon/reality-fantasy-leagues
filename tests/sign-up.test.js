"use strict";
// Making an account (src/lib/auth.ts): an email's optional, so giving one never shuts the door till its letter comes (somebody was stuck at it, 2026-12-27). What an address on its own opens, an invite
// sent to it, waits until it's confirmed; and a letter that wasn't sent is said, without whose it was. The parts with accounts use zt- rows in the local database and take them out again
// (skipped without one). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like every test here */
const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local"), quiet: true });
process.env.BETTER_AUTH_SECRET ||= "a-secret-for-the-tests-and-nothing-else";
process.env.BETTER_AUTH_URL ||= "http://localhost:3000";
delete process.env.RESEND_API_KEY;
// Google's sign-in on, by keys that are nobody's: its two addresses are stood in for below.
process.env.GOOGLE_CLIENT_ID = "not-a-client";
process.env.GOOGLE_CLIENT_SECRET = "not-a-secret";
const DB = process.env.AUTH_DATABASE_URL || "";
const LOCAL = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB);
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });

// A day has only so many letters of a kind (LETTERS_A_DAY), and a busy day of running these uses them up.
before(() => LOCAL && jiti("../src/lib/server/pool.ts").pool.query("DELETE FROM letters_sent").catch(() => null));
after(() => LOCAL && jiti("../src/lib/server/pool.ts").pool.end().catch(() => null));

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
  }
});

test("a username's asked about as it's typed, and an email's put right after", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const { Pool } = require("pg");
  const db = new Pool({ connectionString: DB });
  try {
    await db.query("SELECT 1");
  } catch (e) {
    await db.end();
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  }
  const { auth } = jiti("../src/lib/auth.ts");
  const { checkUsername } = jiti("../src/lib/server/free-username.ts");
  const { changeEmail, sendAgain } = jiti("../src/lib/server/my-email.ts");
  const password = "zt-password-1";
  const down = () => db.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_su\\_%'`);
  const row = async () => (await db.query(`SELECT email, name, username, "emailVerified" AS ok FROM "user" WHERE username = 'zt_su_bea'`)).rows[0];
  try {
    await down();
    assert.deepEqual(await checkUsername("zt_su_Bea"), { free: true, other: null });
    let made;
    await said(async () => (made = await auth.api.signUpEmail({ body: { name: "zt_su_Bea", username: "zt_su_Bea", email: "zt_su_bea@example.con", password }, returnHeaders: true })));
    assert.equal((await row()).name, "zt_su_Bea", "friends see it as it was typed");
    assert.deepEqual(await checkUsername("ZT_SU_BEA"), { free: false, other: "ZT_SU_BEA2" }, "however it's written, it's hers");
    assert.equal((await checkUsername("Zq")).free, false, "too short to be one");

    const cookie = made.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    const req = new Request("http://localhost:3000/api/me/email", { headers: { cookie } });
    const me = () => auth.api.getSession({ headers: req.headers });
    // A link to a new password is out, at the wrong address.
    await db.query(`INSERT INTO verification (id, identifier, value, "expiresAt", "createdAt", "updatedAt") VALUES ('zt-su-v', 'reset-password:zt-su', $1, now() + interval '1 hour', now(), now())`, [made.response.user.id]);
    let out;
    const log = await said(async () => (out = await changeEmail(req, await me(), " ZT_su_bea@Example.invalid ", undefined)));
    assert.deepEqual(out, { email: "zt_su_bea@example.invalid", sent: true }, "never confirmed: put right with nothing asked");
    assert.match(log, /To: zt_su_bea@example\.invalid[\s\S]*verify-email\?token=/, "and it gets its own letter");
    assert.equal((await db.query(`SELECT 1 FROM verification WHERE id = 'zt-su-v'`)).rowCount, 0, "the link that went to the wrong one is no use to anybody");
    assert.equal((await row()).ok, false);
    assert.match(await said(async () => sendAgain(req, await me())), /Confirm your email/);

    // The letter's opened: it's hers.
    const token = /token=([^&\s]+)/.exec(log)[1];
    await auth.api.verifyEmail({ query: { token } });
    assert.equal((await row()).ok, true, "opened, it's confirmed");
    await assert.rejects(async () => sendAgain(req, await me()), (e) => e.status === 409);
    await assert.rejects(async () => changeEmail(req, await me(), "zt_su_other@example.invalid", undefined), (e) => e.status === 403 && /password/i.test(e.message), "a confirmed one is what gets her back in: her password first");
    await assert.rejects(async () => changeEmail(req, await me(), "zt_su_other@example.invalid", "not-it"), (e) => e.status === 403);
    assert.equal((await row()).email, "zt_su_bea@example.invalid");
    await said(async () => changeEmail(req, await me(), "zt_su_other@example.invalid", password));
    assert.deepEqual([(await row()).email, (await row()).ok], ["zt_su_other@example.invalid", false], "changed, and unconfirmed till its own letter's opened");
    await assert.rejects(auth.api.verifyEmail({ query: { token } }), "and the old letter opens nothing");
    await assert.rejects(async () => changeEmail(req, { ...(await me()), session: { impersonatedBy: "x" } }, "a@example.invalid", undefined), (e) => e.status === 403, "nobody acting as her");
  } finally {
    await down();
    await db.end();
  }
});

/** Somebody taps Continue with Google and comes back, as `who` in Google's own words. `cookie`: signed in here already, and linking it from Settings. */
async function byGoogle(auth, who, cookie = "") {
  const site = new URL(process.env.BETTER_AUTH_URL).origin;
  const at = `${site}/api/auth`;
  const post = (p, body) => auth.handler(new Request(at + p, { method: "POST", headers: { "content-type": "application/json", origin: site, cookie }, body: JSON.stringify(body) }));
  const go = await post(cookie ? "/link-social" : "/sign-in/social", { provider: "google", callbackURL: "/", errorCallbackURL: "/signin?error=google" });
  const url = new URL((await go.json()).url);
  const jar = [cookie, ...go.headers.getSetCookie().map((c) => c.split(";")[0])].filter(Boolean).join("; ");
  const part = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const idToken = `${part({ alg: "none" })}.${part({ iss: "https://accounts.google.com", aud: "not-a-client", iat: now, exp: now + 600, nonce: url.searchParams.get("nonce") ?? undefined, ...who })}.x`;
  const had = globalThis.fetch;
  globalThis.fetch = async (u, o) => (/oauth2\.googleapis\.com\/token/.test(String(u?.url ?? u)) ? new Response(JSON.stringify({ access_token: "a", id_token: idToken, expires_in: 600, token_type: "Bearer", scope: "openid email profile" }), { headers: { "content-type": "application/json" } }) : had(u, o));
  try {
    const back = await auth.handler(new Request(`${at}/callback/google?code=c&state=${encodeURIComponent(url.searchParams.get("state"))}`, { headers: { cookie: jar } }));
    return { to: back.headers.get("location"), cookie: back.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
  } finally {
    globalThis.fetch = had;
  }
}

test("Google with the address of an account here: joined; one that was never confirmed has its old password and phones taken off it first", { skip: !LOCAL && "needs the local database" }, async (t) => {
  const { Pool } = require("pg");
  const db = new Pool({ connectionString: DB });
  try {
    await db.query("SELECT 1");
  } catch (e) {
    await db.end();
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  }
  const { auth } = jiti("../src/lib/auth.ts");
  const password = "zt-password-1";
  const down = () => db.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_su\\_%' OR email LIKE 'zt\\_su\\_%'`);
  const make = async (username) => {
    let r;
    await said(async () => (r = await auth.api.signUpEmail({ body: { name: username, username, email: `${username}@example.invalid`, password }, returnHeaders: true })));
    return { id: r.response.user.id, cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
  };
  const ways = async (id) => (await db.query(`SELECT "providerId" AS p FROM account WHERE "userId" = $1 ORDER BY 1`, [id])).rows.map((r) => r.p);
  const confirmed = async (id) => (await db.query(`SELECT "emailVerified" AS ok FROM "user" WHERE id = $1`, [id])).rows[0].ok;
  const who = async (cookie) => (await auth.api.getSession({ headers: new Headers({ cookie }) }))?.user.id ?? null;
  const signIn = (username) => auth.api.signInUsername({ body: { username, password } });
  try {
    await down();
    // Never confirmed: somebody else may have made it with her address.
    const cat = await make("zt_su_cat");
    await db.query(`INSERT INTO account (id, "accountId", "providerId", "userId", "createdAt", "updatedAt") VALUES ('zt-su-g', 'zt-su-somebody-else', 'google', $1, now(), now())`, [cat.id]);
    const refused = await byGoogle(auth, { sub: "zt-su-1", email: "zt_su_cat@example.invalid", email_verified: false, name: "Cat" });
    assert.match(refused.to, /error/, "Google hasn't checked it either: nothing's joined");
    assert.ok((await signIn("zt_su_cat")).token, "and nothing's taken off it");
    const in1 = await byGoogle(auth, { sub: "zt-su-1", email: "ZT_su_cat@example.invalid", email_verified: true, name: "Cat" });
    assert.doesNotMatch(in1.to, /error/, "no error page");
    assert.equal(await who(in1.cookie), cat.id, "in, on the account that was there");
    assert.equal(await confirmed(cat.id), true, "Google's word confirms the address");
    assert.deepEqual(await ways(cat.id), ["google"], "her Google is the one way in");
    assert.equal((await db.query(`SELECT "accountId" AS a FROM account WHERE "userId" = $1`, [cat.id])).rows[0].a, "zt-su-1");
    await assert.rejects(signIn("zt_su_cat"), "the old password gets nobody in");
    assert.equal(await who(cat.cookie), null, "and the phone that was signed in is out");
    const again = await byGoogle(auth, { sub: "zt-su-1", email: "zt_su_cat@example.invalid", email_verified: true, name: "Cat" });
    assert.equal(await who(again.cookie), cat.id, "the next time's only signing in");
    assert.equal(await who(in1.cookie), cat.id, "and takes nothing off anybody");

    // Confirmed: it's hers, and stays as it was.
    const dee = await make("zt_su_dee");
    await db.query(`UPDATE "user" SET "emailVerified" = true WHERE id = $1`, [dee.id]);
    const in2 = await byGoogle(auth, { sub: "zt-su-2", email: "zt_su_dee@example.invalid", email_verified: true, name: "Dee" });
    assert.equal(await who(in2.cookie), dee.id);
    assert.deepEqual(await ways(dee.id), ["credential", "google"]);
    assert.ok((await signIn("zt_su_dee")).token, "her password still works");
    assert.equal(await who(dee.cookie), dee.id, "her phone's still in");

    // Linked from Settings, signed in: her own account, confirmed or not.
    const eve = await make("zt_su_eve");
    const linked = await byGoogle(auth, { sub: "zt-su-3", email: "zt_su_eve@example.invalid", email_verified: true, name: "Eve" }, eve.cookie);
    assert.doesNotMatch(linked.to, /error/);
    assert.deepEqual(await ways(eve.id), ["credential", "google"]);
    assert.equal(await who(eve.cookie), eve.id, "nothing of hers goes");

    // Nobody here has it: a new account, with the username still to pick.
    const new1 = await byGoogle(auth, { sub: "zt-su-4", email: "zt_su_new@example.invalid", email_verified: true, name: "Fay Example" });
    const { rows } = await db.query(`SELECT id, username, "emailVerified" AS ok FROM "user" WHERE email = 'zt_su_new@example.invalid'`);
    assert.deepEqual([rows[0].id, rows[0].username, rows[0].ok], [await who(new1.cookie), null, true]);
  } finally {
    await down();
    await db.end();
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
