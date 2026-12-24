// Dev-only: what else can happen while the show library brings a season in (docs/PLAN-show-library.md, "On the server"): an import is one long
// transaction in the app's own process, a minute or two with production's database 16 ms away. How much processor it takes, how long it ever
// holds the process at a stretch, and what one of the app's own reads takes beside it.
//
//   node scripts/dev-test/db-far.js --port=5433 --ms=16 --to=5442 &
//   AUTH_DATABASE_URL=…localhost:5433/restore_<name> node --no-deprecation scripts/dev-test/import-hold.js <season.json> --who=<username>
//
// Tries the import (nothing's kept) twice: once to warm up, once measured, with Home read over and over beside it, and as many times with nothing
// on. The live server takes 3.2 times this PC's processor time (docs/HOSTING.md). A local restore_ copy only; prints times, never a name.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { monitorEventLoopDelay } = require("perf_hooks");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^\/restore_\w+$/.test(url.pathname)) throw new Error("AUTH_DATABASE_URL is a restore_<name> on this machine");
const who = process.argv.find((a) => a.startsWith("--who="))?.slice(6);
const root = path.join(__dirname, "..", "..");
console.log = ((log) => (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a)))(console.log);
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const mid = (xs, q = 0.5) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))];

(async () => {
  const file = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const { importSeason } = jiti("../../src/lib/server/library/import.ts");
  const { GET } = jiti("../../src/app/api/me/home/route.ts");
  const { pool } = jiti("../../src/lib/server/db.ts");
  const user = (await pool.query('SELECT id FROM "user" WHERE username = $1', [who])).rows[0];
  const token = crypto.randomBytes(24).toString("base64url");
  await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, user.id]);
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  const home = async () => {
    const t = performance.now();
    const r = await GET(new Request("http://localhost/api/me/home?tz=America%2FNew_York", { headers: { cookie } }));
    if (!r.ok) throw new Error(`Home: ${r.status}`);
    await r.text();
    return performance.now() - t;
  };
  const reads = async (n, while_) => {
    const out = [];
    while (while_ ? while_() : out.length < n) out.push(await home());
    return out;
  };
  await importSeason(file, { go: false });
  await reads(5);
  const alone = await reads(15);
  const [c0, t0] = [process.cpuUsage(), performance.now()];
  await importSeason(file, { go: false });
  const c = process.cpuUsage(c0);
  const secs = (performance.now() - t0) / 1000;
  const cpu = (c.user + c.system) / 1e6;
  const hold = monitorEventLoopDelay({ resolution: 1 });
  hold.enable();
  let on = true;
  const beside = reads(0, () => on);
  await importSeason(file, { go: false });
  on = false;
  const xs = await beside;
  hold.disable();
  console.log(`the import: ${secs.toFixed(1)} s, ${cpu.toFixed(1)} s of processor here, ${(cpu * 3.2).toFixed(1)} s on the live server's: ${Math.round((100 * cpu * 3.2) / (secs + cpu * 2.2))}% of it while it runs`);
  console.log(`held at a stretch, Home and all: ${(hold.percentile(99) / 1e6).toFixed(0)} ms at 99 in 100, ${(hold.max / 1e6).toFixed(0)} at the most`);
  console.log(`Home alone: ${Math.round(mid(alone))} ms; beside it: ${Math.round(mid(xs))} (slowest tenth ${Math.round(mid(xs, 0.9))}, worst ${Math.round(Math.max(...xs))}; ${xs.length} read)`);
  await pool.query("DELETE FROM session WHERE token = $1", [token]);
  await pool.end();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
