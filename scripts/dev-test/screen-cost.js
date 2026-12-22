// Dev-only: where a screen's first load goes, read by read (docs/RELEASE-2.md, "What's next: speed"): the calls it makes in the order it
// makes them (a wave waits for the one before), and for each read in them its queries, how many of those wait on one another, its time
// with the database as far as production's, its work with no distance at all, the server's own CPU, what it sent (uncompressed) and what it
// costs live: (in a row x --trip, 16 ms) + (CPU x --slower, 3.2), the live server as measured 2026-12-22 (docs/PLAN-speed.md). A wave's
// live cost is its longest row of trips and all of its reads' CPU: one Node process does their work one after another.
//
//   node scripts/dev-test/db-far.js                                             (the far database: :5433, its control on :5434; another: --far=<its control>)
//   (a build through it: next build, then node --inspect=9345 node_modules/next/dist/bin/next start -p <port>, AUTH_DATABASE_URL=...:5433/<db>)
//   node scripts/dev-test/screen-cost.js --port=<port> --db=<db> --inspect=9345 --user=<id> --paths=/,/show/<seasonId>/tonight [--ms=28] [--times=5] [--reads="<path> <path>", these reads alone, no screen; a screen's whole call as /api/screen?p=...&p=...]
//
// In a row: (its time far - its time near) / the distance: the trips nothing else could overlap. Each read is asked alone, warm, the median
// of --times; a screen's own calls share a request's reads (one auth, one season's marks), so a wave costs less than its reads added up.
// The session it signs in with is made in the database and deleted when it ends; local databases only.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Client } = require("pg");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("local databases only");
const DB = arg("db", "");
url.pathname = `/${DB}`;
process.env.BASE = `http://localhost:${arg("port", "3045")}`;
const { open, BASE } = require("./browser");
const { inspector } = require("./cpu-cost");
const MS = Number(arg("ms", "28"));
const TIMES = Number(arg("times", "5"));
const TRIP = Number(arg("trip", "16"));
const SLOWER = Number(arg("slower", "3.2"));
const live = (row) => Math.round(row.inRow * TRIP + row.cpu * SLOWER);
const far = async (q = "") => (await fetch(`http://127.0.0.1:${arg("far", "5434")}/${q}`)).json();
const median = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const short = (p) => p.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "<id>").replace(/[?&](couch|tz)=[^&]*/g, "").replace(/^\/api\//, "");

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const token = crypto.randomBytes(24).toString("base64url");
  await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, arg("user", "")]);
  const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
  const cpu = await inspector(arg("inspect", "9345"));
  /** One read asked alone: its queries, far and near, its CPU and size. */
  const cost = async (p) => {
    let bytes = 0;
    const ask = async () => { const t = performance.now(); bytes = (await (await fetch(`${BASE}${p}`, { headers: { cookie: `better-auth.session_token=${value}` } })).arrayBuffer()).byteLength; return performance.now() - t; };
    await ask();
    const before = (await far()).queries[DB] || 0;
    const slow = [];
    for (let i = 0; i < TIMES; i++) slow.push(await ask());
    await new Promise((r) => setTimeout(r, 120));
    const queries = Math.round((((await far()).queries[DB] || 0) - before) / TIMES);
    await far("?ms=0");
    const c0 = await cpu.cpu();
    const near = [];
    for (let i = 0; i < TIMES; i++) near.push(await ask());
    const work = ((await cpu.cpu()) - c0) / TIMES;
    await far(`?ms=${MS}`);
    const row = { name: short(p), queries, far: Math.round(median(slow)), near: Math.round(median(near)), cpu: Math.round(work), kb: Math.round(bytes / 1024) };
    row.inRow = Math.max(0, Math.round((row.far - row.near) / MS));
    row.live = live(row);
    return row;
  };
  try {
    if (arg("reads", "")) {
      console.log("queries  in a row   far ms  near ms  cpu ms      KB  live ms  read");
      for (const p of arg("reads", "").split(" ").filter(Boolean)) {
        const r = await cost(p);
        console.log(`${String(r.queries).padStart(7)} ${String(r.inRow).padStart(9)} ${String(r.far).padStart(8)} ${String(r.near).padStart(8)} ${String(r.cpu).padStart(7)} ${String(r.kb).padStart(7)} ${String(r.live).padStart(8)}  ${r.name.slice(0, 90)}`);
      }
      return;
    }
    for (const at of arg("paths", "/").split(",")) {
      await far(`?ms=${MS}`);
      let waves = [];
      for (let k = 0; k < 2; k++) {
        waves = [];
        const { page, close } = await open({ width: 390, height: 844 });
        await page.context().addCookies([{ name: "better-auth.session_token", value, url: BASE }]);
        const t0 = Date.now();
        page.on("request", (r) => {
          const x = new URL(r.url());
          if (!x.pathname.startsWith("/api/") || r.method() !== "GET") return;
          waves.push({ at: Date.now() - t0, end: null, req: r, reads: x.pathname === "/api/screen" ? x.searchParams.getAll("p") : [x.pathname + x.search] });
        });
        page.on("requestfinished", (r) => { const w = waves.find((y) => y.req === r); if (w) w.end = Date.now() - t0; });
        await page.goto(`${BASE}${at}`);
        await page.waitForTimeout(9000);
        await close();
      }
      console.log(`\n${at.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "<id>")}`);
      const rows = [];
      for (const w of waves) {
        const names = [];
        for (const p of w.reads) {
          const row = await cost(p);
          rows.push(row);
          names.push(row);
        }
        w.live = Math.round(Math.max(0, ...names.map((n) => n.inRow)) * TRIP + names.reduce((t, n) => t + n.cpu, 0) * SLOWER);
        console.log(`  from ${String(w.at).padStart(5)} to ${String(w.end ?? "?").padStart(5)} ms: ${names.map((n) => n.name).join(" + ")} · live about ${w.live} ms`);
      }
      console.log(`  ${"read".padEnd(34)} queries  in a row   far ms  near ms  cpu ms      KB  live ms`);
      for (const r of rows.sort((a, b) => b.live - a.live)) console.log(`  ${r.name.slice(0, 34).padEnd(34)} ${String(r.queries).padStart(7)} ${String(r.inRow).padStart(9)} ${String(r.far).padStart(8)} ${String(r.near).padStart(8)} ${String(r.cpu).padStart(7)} ${String(r.kb).padStart(7)} ${String(r.live).padStart(8)}`);
      console.log(`  ${rows.length} reads, ${rows.reduce((t, r) => t + r.queries, 0)} queries asked alone, ${rows.reduce((t, r) => t + r.cpu, 0)} ms of CPU, ${rows.reduce((t, r) => t + r.kb, 0)} KB`);
    }
  } finally {
    await far(`?ms=${MS}`).catch(() => {});
    cpu.close();
    await c.query("DELETE FROM session WHERE token = $1", [token]);
    await c.end();
  }
})().catch((e) => { console.error(e); process.exit(1); });
