/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: "What do you watch?", asked once (src/lib/server/watch-ask.ts, migration 0502): with its switch off nobody can ask or is shown it; on, a
// couch's others are asked one time ever, by whoever asked first, and answering ends it; it isn't put to somebody who keeps what they watch to
// themselves, nor to somebody on no couch now. No server and no browser: the code itself, on the local database, with made-up people (zt-wa-*) taken
// down at the end and the switch put back as it was.
//
//   node scripts/dev-test/check-watch-ask.js
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { pool } = jiti("../../src/lib/server/pool.ts");
const { ASK_COLUMNS, askWhatTheyWatch, answeredWatchAsk } = jiti("../../src/lib/server/watch-ask.ts");

const PEOPLE = ["ann", "bo", "cy", "out"];
const id = (w) => `zt-wa-${w}`;
let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok ? "" : `  (${JSON.stringify(got)})`}`);
  if (!ok) failed++;
};
const down = () => pool.query("DELETE FROM couches WHERE created_by LIKE 'zt-wa-%'").then(() => pool.query(`DELETE FROM "user" WHERE id LIKE 'zt-wa-%'`));
/** As the home read asks it. */
const home = async (w) => (await pool.query(`SELECT ${ASK_COLUMNS} FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.id = $1`, [id(w)])).rows[0];
const put = (v) => pool.query("INSERT INTO app_settings (key, value, updated_at) VALUES ('watch_ask', $1::jsonb, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()", [JSON.stringify(v)]);

(async () => {
  const was = (await pool.query("SELECT value FROM app_settings WHERE key = 'watch_ask'")).rows[0];
  try {
    await down();
    for (const w of PEOPLE) await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, now(), now())`, [id(w), `${w[0].toUpperCase()}${w.slice(1)} Zt`, `${id(w)}@example.invalid`]);
    const couch = (await pool.query("INSERT INTO couches (name, created_by) VALUES ('zt wa', $1) RETURNING id", [id("ann")])).rows[0].id;
    for (const w of ["ann", "bo", "cy"]) await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)", [couch, id(w), w === "ann" ? "owner" : "member"]);
    const ask = (w) => askWhatTheyWatch({ id: id(w), role: "user" }, couch).then(() => "asked", (e) => e.status ?? String(e));

    await pool.query("DELETE FROM app_settings WHERE key = 'watch_ask'");
    check((await home("ann")).askable === null, "off until somebody turns it on: nobody's offered it", await home("ann"));
    check((await ask("ann")) === 404, "nor can they ask", await ask("ann"));

    await put(true);
    check((await home("ann")).askable?.[0] === couch, "on: a couch with somebody who's never been asked", await home("ann"));
    check(((x) => x === 403 || x === 404)(await ask("out")), "nobody off the couch can ask it");
    check((await ask("ann")) === "asked", "ann asks");
    const [ann, bo, cy] = [await home("ann"), await home("bo"), await home("cy")];
    check(bo.asked_by === "Ann" && cy.asked_by === "Ann" && ann.asked_by === null, "the others are asked, by first name; not the one who asked", [ann, bo, cy]);
    check(ann.askable.length === 0, "there's nobody left to ask", ann);

    check((await ask("cy")) === "asked", "cy asks too, and is told no different");
    check((await home("bo")).asked_by === "Ann", "bo is asked once, by whoever asked first", await home("bo"));
    check((await home("ann")).asked_by === "Cy", "and ann, who hadn't been, now is", await home("ann"));
    await answeredWatchAsk(id("bo"));
    await ask("cy");
    check((await home("bo")).asked_by === null, "answered: never again, whoever asks", await home("bo"));

    const share = (on) => pool.query("UPDATE user_settings SET share_where = $2 WHERE user_id = $1", [id("ann"), on]);
    await share(false);
    check((await home("ann")).asked_by === null && (await home("cy")).askable.length === 0, "ann keeps what she watches to herself: it isn't put to her, and nobody's told", [await home("ann"), await home("cy")]);
    await share(true);
    check((await home("ann")).asked_by === "Cy", "shared again, it is");
    await pool.query("DELETE FROM couch_members WHERE user_id = $1", [id("ann")]);
    check((await home("ann")).asked_by === null, "on no couch now, there's nobody to tell", await home("ann"));
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'owner')", [couch, id("ann")]);

    await put(false);
    const off = await home("ann");
    check(off.asked_by === null && off.askable === null, "turned off, nobody who was asked is shown it", off);
  } finally {
    await down();
    if (was) await put(was.value);
    else await pool.query("DELETE FROM app_settings WHERE key = 'watch_ask'");
    await pool.end();
  }
  process.exit(failed ? 1 : 0);
})();
