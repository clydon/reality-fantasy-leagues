// Dev-only: what the app's own routes answer for Start a game's wall, kept to look at the wall with no server up (src/new/dev/wall/lab.tsx, wall-shots.js): somebody's home, a season's page of
// what can be started on it, and its cast as far as they've seen. Real answers off a local copy, read by route-worker.js; nothing written but one session.
//
//   node scripts/dev-test/wall-world.js --who=zt_es_alex --seasons=survivor:<season id>,crew:<season id>
//       writes .ui-atlas/wall/worlds/<name>.json (ignored: a copy's casts and pictures are real)
//
// Whatever database .env.local names, on this machine alone; the person a zt_ one.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const root = path.join(__dirname, "..", "..");
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? "";

(async () => {
  const db = process.env.AUTH_DATABASE_URL;
  const who = arg("who");
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(db) || !/^zt_/.test(who)) throw new Error("a local database, and a zt_ person");
  const out = path.join(root, ".ui-atlas", "wall", "worlds");
  fs.mkdirSync(out, { recursive: true });
  const pool = new Pool({ connectionString: db, max: 1 });
  const { rows } = await pool.query('SELECT u.id, (SELECT couch_id FROM couch_members WHERE user_id = u.id LIMIT 1) AS couch FROM "user" u WHERE username = $1', [who]);
  const token = crypto.randomBytes(24).toString("base64url");
  await pool.query('INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval \'1 hour\', now(), now())', [crypto.randomUUID(), token, rows[0].id]);
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  const worker = await require("./route-worker").start({ root, db });
  const get = async (url) => {
    const r = await worker.call("GET", url, undefined, { cookie });
    if (r.status !== 200) throw new Error(`${url}: ${r.status} ${String(r.text).slice(0, 200)}`);
    return JSON.parse(r.text);
  };
  try {
    const home = await get("/api/me/home");
    for (const s of arg("seasons").split(",").filter(Boolean)) {
      const [name, id] = s.split(":");
      try {
        const wizard = await get(`/api/seasons/${id}/start?couch=${rows[0].couch}&wizard=1&start=here`);
        const stats = await get(`/api/seasons/${id}/stats?couch=${rows[0].couch}`);
        const whatifs = wizard.sport ? null : await get(`/api/seasons/${id}/what-ifs?couch=${rows[0].couch}`).catch(() => null);
        fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify({ seasonId: id, couchId: rows[0].couch, home, wizard, stats, whatifs }));
        console.log(`${name}: ${wizard.label}, from ${wizard.from}, ${stats.cast.length} people, ${wizard.blocked ?? "open"}`);
      } catch (e) {
        console.log(String(e.message));
        process.exitCode = 1;
      }
    }
  } finally {
    await worker.end();
    await pool.query("DELETE FROM session WHERE token = $1", [token]);
    await pool.end();
  }
})().catch((e) => (console.error(e), process.exit(1)));
