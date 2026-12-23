// Dev-only: which kinds of game don't play on each show of a restored copy, and what the engine says of each (start-gallery galleryFor's `why`):
// what Start a game's "Not for this show" has to say in plain words (src/new/couch/start-range/fits.ts). Reads only, but for one session.
//
//   node scripts/dev-test/kinds-that-fit.js --db=restore_<name> --user=<username, a zt one, on a couch>
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
const path = require("path");
const crypto = require("crypto");
const root = path.join(__dirname, "..", "..");
require("dotenv").config({ path: path.join(root, ".env.local"), quiet: true });
const { Pool } = require("pg");
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? "";
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^restore_\w+$/.test(arg("db"))) throw new Error("--db is a restore_<name> on this machine");
url.pathname = `/${arg("db")}`;
const gm = require("../../src/lib/game/start-gallery/index.js");
const Menu = require("../../src/lib/game/start-gallery/menu.js");

(async () => {
  const pool = new Pool({ connectionString: url.toString() });
  const worker = await require("./route-worker").start({ root, db: url.toString() });
  const { rows: who } = await pool.query(`SELECT u.id, m.couch_id AS couch FROM "user" u JOIN couch_members m ON m.user_id = u.id WHERE u.username = $1 LIMIT 1`, [arg("user")]);
  const token = crypto.randomBytes(24).toString("base64url");
  await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, who[0].id]);
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  const kinds = new Set(Menu.KIND_GROUPS.flatMap((g) => g.kinds));
  const { rows } = await pool.query("SELECT ss.id, s.name, ss.season_number AS n, (SELECT count(*)::int FROM season_cast c WHERE c.season_id = ss.id) AS people FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE s.kind IS DISTINCT FROM 'sport' ORDER BY 2, 3");
  for (const r of rows) {
    const x = await worker.call("GET", `/api/seasons/${r.id}/start?wizard=1&couch=${who[0].couch}`, undefined, { cookie });
    const page = x.status === 200 ? JSON.parse(x.text).wizard?.page : null;
    if (!page) {
      console.log(`${r.name} ${r.n}: ${x.status}, no page`);
      continue;
    }
    const on = gm.galleryFor(page).filter((v) => kinds.has(v.id));
    const plays = (v) => ["plays", "small"].includes(v.state);
    console.log(`\n${r.name} ${r.n}, ${r.people} people: ${on.filter(plays).length} play`);
    for (const v of on) if (!plays(v)) console.log(`  ${v.id} (${v.state}): ${v.why}`);
  }
  await pool.end();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
