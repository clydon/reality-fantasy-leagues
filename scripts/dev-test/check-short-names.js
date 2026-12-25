/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a name as short as somebody likes, end to end: made at sign-up and in Settings by the app's own routes, what everybody sees and what they sign in
// with (src/new/way-in.ts usernamesFor; src/lib/server/profile.ts rename). Mo is Mo, and signs in as mo1.
//
//   node scripts/dev-test/check-short-names.js
//
// No server and no browser (in-process.js). Needs .env.local's local database; its accounts sign in as zt-something or are made here and taken out after.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { usernamesFor } = jiti("../../src/new/way-in.ts");
const { placeholderEmail } = jiti("../../src/lib/no-email.ts");
const app = require("./in-process").app({ whole: true });

const PASS = "zt-pass-12345";
const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 2 });
let failed = 0;
const check = (ok, what, more = "") => (ok || failed++, console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || !more ? "" : `  (${String(more).slice(0, 300)})`}`));
const made = [];
/** Signed up as the page does it (welcome/you.tsx): their name, and the first username of theirs nobody has. */
async function signUp(name, animal) {
  const tried = [];
  for (const username of usernamesFor(name, animal)) {
    tried.push(username);
    const r = await app.ask("POST", "/api/auth/sign-up/email", { name, username, email: placeholderEmail(username), password: PASS });
    if (r.status === 200) {
      made.push(username);
      // (Let in, whatever this machine's desk says of new people.)
      await pool.query('UPDATE "user" SET approved = true WHERE username = $1', [username]);
      return { username, tried, as: await app.signIn(username, PASS) };
    }
    if (r.json?.code !== "USERNAME_IS_ALREADY_TAKEN") throw new Error(`${username}: ${r.status} ${r.text}`);
  }
  throw new Error(`nothing left for ${name}: ${tried}`);
}
const row = async (username) => (await pool.query('SELECT id, name, username FROM "user" WHERE username = $1', [username])).rows[0];

(async () => {
  // (Animals nobody else's check signs up as.)
  const mo = await signUp("Mo", "hedgehog");
  check((await row(mo.username))?.name === "Mo" && /^mo(1|_hedgehog\d*)$/.test(mo.username), "two letters: Mo's Mo, and signs in as mo1 or the first that's free", mo.username);
  const again = await signUp("Mo", "hedgehog");
  check(again.username !== mo.username && again.tried.includes(mo.username) && (await row(again.username)).name === "Mo", "another Mo: called the same, and the next username", again.username);
  const j = await signUp("J", "ladybug");
  check((await row(j.username)).name === "J" && j.username.length >= 3, "one letter", j.username);
  const owl = await signUp("🦉", "polar-bear");
  check((await row(owl.username)).name === "🦉" && /^polarbear\d*$/.test(owl.username), "an emoji: kept whole, and signs in as the animal", owl.username);

  const read = async (who) => (await who.as("GET", "/api/me/profile")).json;
  const was = await read(mo);
  check(was.name === "Mo" && was.account.username === mo.username, "Settings has the name people see, and what he signs in as beside it", JSON.stringify([was.name, was.account.username]));
  const put = (who, name, username) => who.as("PUT", "/api/me/profile", { name, ...(username ? { username } : {}) });
  const same = await put(mo, "MO", mo.username);
  check(same.status === 200 && same.json.name === "MO" && same.json.account.username === mo.username, "a capital changed: what he signs in as stays", same.text);
  const to = await put(mo, "Al", usernamesFor("Al", "hedgehog")[2]);
  made.push(usernamesFor("Al", "hedgehog")[2]);
  check(to.status === 200 && to.json.name === "Al" && to.json.account.username === "al_hedgehog2", "a new name of two letters, and the username said with it", to.text);
  check((await app.signIn("al_hedgehog2", PASS).then(() => true, () => false)) && !(await app.signIn(mo.username, PASS).then(() => true, () => false)), "he signs in by the new one, and not the old");
  const taken = await put(j, "Mo", again.username);
  check(taken.status === 409 && /taken/i.test(taken.json.error), "one somebody has: said so, so the next can be offered", `${taken.status} ${taken.text}`);
  check((await read(j)).name === "J", "and nothing's changed by it");
  for (const bad of ["", "   ", "!!!", "..."]) check((await put(j, bad)).status === 400, `not a name: ${JSON.stringify(bad)}`);
  const signs = await put(j, "!!!");
  check(signs.json.error === "Your name needs at least one letter.", "and it says what it needs", signs.text);
  // An older page, still open somewhere, sends the name alone.
  const old = await put(j, "Zqjo");
  made.push("zqjo");
  check(old.status === 200 && old.json.name === "Zqjo" && old.json.account.username === "zqjo", "a page from before sends only the name: as it always was", old.text);
})()
  .catch((e) => (failed++, console.log(`FAIL  it ran  (${e.stack ?? e})`)))
  .finally(async () => {
    await pool.query('DELETE FROM "user" WHERE username = ANY($1)', [made]).catch((e) => console.log("not cleaned:", e.message));
    await pool.end();
    await app.close();
    console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
    process.exit(failed ? 1 : 0);
  });
