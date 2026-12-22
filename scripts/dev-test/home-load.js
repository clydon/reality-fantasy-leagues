// Dev-only: the first load of a screen on two builds, side by side on the same data (docs/RELEASE-2.md, speed): how long until the page is
// there, how many calls it makes, and how many queries they cost, with the database as far away as production's (db-far.js).
//
//   node scripts/dev-test/db-far.js                         # the far database (:5433, its counts on :5434)
//   (each build: next build, then next start on a copy of the same database through :5433, a database each)
//   node scripts/dev-test/home-load.js --a=<port>:<db> --b=<port>:<db> --users=<id,id> --paths=/,/show/<seasonId>/tonight [--times=3]
//        [--shots=<dir>] [--tap=episodes [--rest=4000]] [--far=5433]
//
// `--tap`: that tab of the show, tapped from each path once the page has settled and then rested --rest ms (what a phone does while someone
// looks), timed from the tap. "On screen": a tab's page shown whole (ui/loaded.tsx), before what it reads after that.
// Each load is a fresh browser (nothing cached but what the server keeps); the builds take turns, and the first round (cold cards) is told
// apart from the rest. "There": the page's words have stopped changing and nothing on it says it's loading. Prints the slowest calls of the
// last round. The sessions it signs in with are made in the two databases and deleted when it ends; local databases only.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const base = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(base.hostname)) throw new Error("local databases only");
const sides = ["a", "b"].map((k) => arg(k, "")).filter(Boolean).map((x) => ({ port: x.split(":")[0], db: x.split(":")[1] }));
const users = arg("users", "").split(",").filter(Boolean);
const paths = arg("paths", "/").split(",");
const TIMES = Number(arg("times", "3"));
const SHOTS = arg("shots", "");
const TAP = arg("tap", "");
const REST = Number(arg("rest", "4000"));
// The far database's count, a port over its own (db-far.js --port: another lane's may have 5433).
const far = async (db) => { try { return (await (await fetch(`http://127.0.0.1:${Number(arg("far", "5433")) + 1}/`)).json()).queries[db] || 0; } catch { return 0; } };
const median = (xs) => xs.slice().sort((x, y) => x - y)[Math.floor(xs.length / 2)];

async function signIn(db, ids) {
  const u = new URL(base);
  u.pathname = `/${db}`;
  const c = new Client({ connectionString: u.toString() });
  await c.connect();
  const cookies = new Map();
  const tokens = [];
  for (const id of ids) {
    const token = crypto.randomBytes(24).toString("base64url");
    await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, id]);
    tokens.push(token);
    cookies.set(id, encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`));
  }
  return { cookies, done: async () => { await c.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]); await c.end(); } };
}

async function load(side, user, at, shot) {
  process.env.BASE = `http://localhost:${side.port}`;
  delete require.cache[require.resolve("./browser")];
  const { open } = require("./browser");
  const { page, close } = await open({ width: 390, height: 844 });
  try {
    await page.context().addCookies([{ name: "better-auth.session_token", value: side.cookies.get(user), url: process.env.BASE }, { name: "gys_tour", value: "off", url: process.env.BASE }]);
    const calls = [];
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
    page.on("requestfinished", (r) => { if (/\/api\//.test(r.url())) calls.push([new URL(r.url()).pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "<id>") + (r.url().includes("/api/screen") ? ` ×${new URL(r.url()).searchParams.getAll("p").length}` : ""), Math.round(r.timing().responseEnd)]); });
    let before = await far(side.db);
    let t0 = Date.now();
    await page.goto(`${process.env.BASE}${at}`, { waitUntil: "commit" });
    let last = "";
    let changed = t0;
    let first = null;
    let shown = null;
    let tapped = !TAP;
    for (;;) {
      const s = await page.evaluate(() => ({ text: (document.querySelector("main") || document.body)?.innerText || "", busy: [...document.querySelectorAll('[aria-busy="true"],[data-skeleton]')].some((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden"), tab: document.querySelector("[data-loaded] [data-tab]")?.getAttribute("data-tab") ?? null })).catch(() => ({ text: "", busy: true, tab: null }));
      const now = Date.now();
      // Clocks tick: digits don't count as a change.
      const words = s.text.replace(/\d+/g, "#");
      if (words !== last) { last = words; changed = now; }
      if (first === null && s.text.trim().length > 40) first = now - t0;
      if (shown === null && s.tab && (!TAP || (tapped && s.tab === TAP))) shown = now - t0;
      if (!s.busy && s.text.trim().length > 40 && now - changed > 1500) {
        if (tapped) break;
        await page.waitForTimeout(REST);
        before = await far(side.db);
        calls.length = 0;
        [tapped, first, last] = [true, null, ""];
        const link = page.locator(`a[href$="/${TAP}"]`).filter({ visible: true }).last();
        await link.waitFor({ timeout: 5000 });
        t0 = changed = Date.now();
        await link.click();
        continue;
      }
      if (now - t0 > 45000) { errors.push("never settled in 45 s"); break; }
      await page.waitForTimeout(40);
    }
    if (shot) { fs.mkdirSync(path.dirname(shot), { recursive: true }); await page.screenshot({ path: shot }); }
    await page.waitForTimeout(300);
    return { there: changed - t0, first, shown, calls, queries: (await far(side.db)) - before, errors, chars: last.length };
  } finally {
    await close();
  }
}

(async () => {
  for (const s of sides) Object.assign(s, await signIn(s.db, users));
  try {
    for (const at of paths) for (const [u, user] of users.entries()) {
      const got = sides.map(() => []);
      for (let i = 0; i < TIMES; i++) for (const k of i % 2 ? [1, 0] : [0, 1]) if (sides[k]) got[k].push(await load(sides[k], user, at, SHOTS && i === TIMES - 1 ? path.join(SHOTS, `${at.replace(/[^\w]+/g, "-").slice(-60)}-u${u}-${sides[k].port}.png`) : null));
      console.log(`\n${at}  person ${u + 1}`);
      for (const [k, s] of sides.entries()) {
        const warm = got[k].slice(1);
        const l = got[k][got[k].length - 1];
        console.log(`  :${s.port}  cold ${got[k][0].there} ms, ${got[k][0].queries} queries · warm ${median(warm.map((x) => x.there))} ms (words from ${median(warm.map((x) => x.first ?? 0))}${l.shown != null ? `, on screen ${median(warm.map((x) => x.shown ?? 0))}` : ""}), ${median(warm.map((x) => x.queries))} queries, ${l.calls.length} calls · ${l.chars} characters`);
        console.log(`         slowest: ${l.calls.slice().sort((x, y) => y[1] - x[1]).slice(0, 4).map(([p, ms]) => `${p} ${ms}`).join(" · ")}`);
        const e = [...new Set(got[k].flatMap((x) => x.errors))];
        if (e.length) console.log(`         ERRORS: ${e.join(" | ")}`);
      }
    }
  } finally {
    for (const s of sides) await s.done();
  }
})().catch((e) => { console.error(e); process.exit(1); });
