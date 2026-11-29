// Dev-only: what a screen reads. Opens each of a league's screens in sport-week-world.js's stand-in world as alex (new-fixture's
// couch) and lists every /api request it makes while loading and settling: the path (ids shortened), how many times, the status,
// the bytes and the slowest time. For docs/PLAN-sports-polish.md step 0 (one tidy read a screen) and to rerun after each step.
//
//   node scripts/dev-test/page-reads.js [--width=390] [--only=week,schedule,team,sheet,series] [--json=<file>] [--keep]
//
// Needs the dev server (BASE) running this checkout and the local database. Rows: new-fixture's couch and the sports world's,
// brought up and taken down (--keep leaves them). Never run beside another check on new-fixture's couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const world = require("./sport-week-world");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const ONLY = arg("only", "") ? arg("only", "").split(",") : null;
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("page-reads runs against a local database only");

/** A request's path as one kind of read: query values and ids shortened so repeats group. */
const kindOf = (url) => {
  const u = new URL(url);
  const path = u.pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/g, "<id>").replace(/\/\d{3,}(?=\/|$)/g, "/<n>");
  const keys = [...u.searchParams.keys()].sort().join(",");
  return keys ? `${path}?${keys}` : path;
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  await world.cleanup(pool);
  await fixture.up(pool);
  const w = await world.up(pool, fixture);
  const { FB, MB } = world;
  const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers });
  const p = b.page;
  let log = [];
  const started = new Map();
  p.on("request", (r) => {
    if (r.url().includes("/api/")) started.set(r, Date.now());
  });
  p.on("requestfinished", async (r) => {
    if (!r.url().includes("/api/")) return;
    const res = await r.response().catch(() => null);
    const body = await res?.body().catch(() => null);
    log.push({ kind: `${r.method()} ${kindOf(r.url())}`, status: res?.status() ?? 0, bytes: body?.length ?? 0, ms: Date.now() - (started.get(r) ?? Date.now()) });
  });
  const screens = [
    ["week", "This week", async () => {
      await p.goto(`${BASE}/league/${FB}/week`, { waitUntil: "load" });
      await p.locator("[data-game-card]").first().waitFor({ timeout: 30000 });
    }],
    ["schedule", "Schedule", async () => {
      await p.goto(`${BASE}/league/${FB}/schedule`, { waitUntil: "load" });
      await p.locator("[data-scores-day] [data-game-card]").first().waitFor({ timeout: 30000 });
    }],
    ["team", "A team's schedule (the Cowboys)", async () => {
      await p.goto(`${BASE}/league/${FB}/schedule?team=9312`, { waitUntil: "load" });
      await p.locator('[data-team-schedule="9312"]').waitFor({ timeout: 30000 });
    }],
    ["sheet", "A game's sheet (opened on This week: only what the tap adds)", async () => {
      await p.goto(`${BASE}/league/${FB}/week`, { waitUntil: "load" });
      await p.locator("[data-game-card]").first().waitFor({ timeout: 30000 });
      await p.waitForTimeout(4000);
      log = [];
      await p.locator('[data-game-card="93203"] [data-card-open]').click();
      await p.locator("[data-game-sheet]").waitFor({ timeout: 15000 });
    }],
    ["series", "A baseball team's month, then its series sheet", async () => {
      await p.goto(`${BASE}/league/${MB}/schedule?team=9411`, { waitUntil: "load" });
      await p.locator("[data-sched-monthview]").waitFor({ timeout: 30000 });
      await p.locator("[data-series-row]").first().click();
      await p.locator("[data-series-sheet]").waitFor({ timeout: 15000 });
    }],
  ];
  const out = {};
  try {
    for (const [id, title, go] of screens) {
      if (ONLY && !ONLY.includes(id)) continue;
      await p.goto("about:blank");
      log = [];
      await go();
      await p.waitForTimeout(4000);
      const byKind = new Map();
      for (const r of log) {
        const k = byKind.get(r.kind) ?? { kind: r.kind, n: 0, bytes: 0, ms: 0, status: new Set() };
        k.n++;
        k.bytes += r.bytes;
        k.ms = Math.max(k.ms, r.ms);
        k.status.add(r.status);
        byKind.set(r.kind, k);
      }
      const rows = [...byKind.values()].sort((a, c) => c.bytes - a.bytes);
      out[id] = rows.map((r) => ({ ...r, status: [...r.status] }));
      console.log(`\n== ${title}: ${log.length} requests, ${rows.length} kinds, ${Math.round(log.reduce((s, r) => s + r.bytes, 0) / 1024)} KB`);
      for (const r of rows) console.log(`  ${String(r.n).padStart(2)}×  ${String(Math.round(r.bytes / 1024)).padStart(4)} KB  ${String(r.ms).padStart(5)} ms  ${[...r.status].join("/")}  ${r.kind}`);
    }
  } finally {
    await b.close().catch(() => {});
    await w.close();
    if (arg("json", "")) fs.writeFileSync(arg("json", ""), JSON.stringify(out, null, 2));
    if (!args.includes("--keep")) {
      await world.cleanup(pool);
      await fixture.down(pool);
    }
    await pool.end();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
