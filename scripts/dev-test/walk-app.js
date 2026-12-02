// Dev-only: walks the real app as a person would (docs/HUMAN-WALKTHROUGH-DESIGN.md, step 2 "walk it as it is today"), on any local
// database a dev server is serving: a restored copy of production (scripts/restore-leagues.js --into=restore_<name>) with one real
// person's seat lent to a throwaway account for the run, or a test world signed in as its own zt_ account (a playtest replay kept
// with --keep, a fixture). Each scenario opens a page and plays its steps, the expectation written in the walk file before the
// step is played; a table a scenario in <out>/walk.md (You do | You'd expect | What the screen says | Verdict | Shot), a full-size
// shot a step, and walk.json. Not pass/fail: it writes down surprises and carries on (a step that can't be done ends its scenario).
//
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/<file>.js --base=http://localhost:3016
//        [--lend=<username> --db=restore_<name>]     a restored copy: <username>'s seat lent to zt_tester for the run, put back after
//        [--user=zt_pt_tinkerer --pass=zt-pass-12345] a test world's own account instead
//        [--out=<dir>] [--only=<scenario ids>] [--width=390] [--height=844] [--settle=2500: ms after a scenario's page opens]
//
// A walk file exports [{ id, title, why, path, couch?, steps: [{ you, expect, do: async (p, ctx) => {}, check?: async (p, ctx) => bool,
// wait?: ms, optional?: true, full?: true }] }] or a function (ctx) => that list; ctx carries { base, width, vars } (vars: --var=k:v,
// repeatable). `full` adds a shot of the page's whole length beside the step's (what's below the first phone view).
//
// Lending (--lend): only on a database named restore_* (refused otherwise), the copy restore-leagues.js makes; the person's rows in
// every table that names a user_id are pointed at zt_tester (made with db/seed-dev-admin.js SEED_ADMIN_USERNAME=zt_tester ...), and
// put back in a `finally`. The real account is never signed in as, and nothing outside the copy is touched. Screenshots of a copy
// hold real people's data: write them outside the repo (the default --out is the system temp folder) and never commit them.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const WALK = path.resolve(opt("walk", ""));
const BASE = opt("base", process.env.BASE || "http://localhost:3000");
process.env.BASE = BASE; // browser.js reads it
const { open } = require("./browser");
const OUT = path.resolve(opt("out", path.join(os.tmpdir(), "walk-app")));
const ONLY = opt("only", "") ? opt("only", "").split(",") : null;
const W = Number(opt("width", 390));
const H = Number(opt("height", 844));
const SETTLE = Number(opt("settle", 2500));
const LEND = opt("lend", null);
const DBNAME = opt("db", null);
const ZT = "zt_tester";
const ZT_PASS = "zt-pass-12345";
const vars = Object.fromEntries(args.filter((a) => a.startsWith("--var=")).map((a) => a.slice(6).split(":")).map(([k, ...v]) => [k, v.join(":")]));
if (!fs.existsSync(WALK)) throw new Error(`no walk at ${WALK}`);

/** The copy's tables that name a person (user_id), the ones the seat is lent through. */
async function personTables(pool) {
  const { rows } = await pool.query("SELECT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'user_id' AND table_name NOT IN ('account', 'session', 'verification')");
  return rows.map((r) => r.table_name);
}

async function lend(pool, username) {
  const one = async (q, v) => (await pool.query(q, v)).rows[0] ?? null;
  const real = await one('SELECT id FROM "user" WHERE username = $1', [username]);
  if (!real) throw new Error(`no ${username} in this copy`);
  const zt = await one('SELECT id FROM "user" WHERE username = $1', [ZT]);
  if (!zt) throw new Error(`no ${ZT} in this copy: seed it (db/seed-dev-admin.js with SEED_ADMIN_USERNAME=${ZT})`);
  const tables = await personTables(pool);
  // The throwaway's own rows go first (a settings row from signing in), so the lent ones fit every unique key.
  for (const t of tables) await pool.query(`DELETE FROM ${t} WHERE user_id = $1`, [zt.id]);
  for (const t of tables) await pool.query(`UPDATE ${t} SET user_id = $2 WHERE user_id = $1`, [real.id, zt.id]);
  console.log(`lent ${username}'s seat to ${ZT} (${tables.length} tables)`);
  return async () => {
    for (const t of tables) await pool.query(`UPDATE ${t} SET user_id = $2 WHERE user_id = $1`, [zt.id, real.id]);
    console.log(`put ${username}'s seat back`);
  };
}

/** What the screen says: an open sheet's words, else the page's, cut short (the table's column; the shot is the evidence). */
async function says(p) {
  return p
    .evaluate(() => {
      const dialogs = [...document.querySelectorAll('[role="dialog"]')].filter((d) => d.getBoundingClientRect().height > 40);
      const el = dialogs[dialogs.length - 1] || document.body;
      return (el.innerText || "").replace(/\s+/g, " ").trim();
    })
    .catch(() => "");
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let back = null;
  let pool = null;
  if (LEND) {
    if (!DBNAME || !/^restore_/.test(DBNAME)) throw new Error("--lend works only on a restored copy: --db=restore_<name>");
    const u = new URL(process.env.AUTH_DATABASE_URL);
    if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)) throw new Error("a local database only");
    u.pathname = `/${DBNAME}`;
    pool = new Pool({ connectionString: u.toString() });
    back = await lend(pool, LEND);
  }
  const results = [];
  let b = null;
  try {
    b = await open({ user: LEND ? ZT : opt("user", ZT), pass: LEND ? ZT_PASS : opt("pass", ZT_PASS), width: W, height: H, motion: "reduce" });
    const p = b.page;
    const ctx = { base: BASE, width: W, vars };
    const loaded = require(WALK);
    const scenarios = (typeof loaded === "function" ? await loaded(ctx) : loaded).filter((s) => !ONLY || ONLY.includes(s.id));
    let shot = 0;
    for (const sc of scenarios) {
      console.log(`\n== ${sc.id}: ${sc.title}`);
      const r = { id: sc.id, title: sc.title, why: sc.why, steps: [] };
      results.push(r);
      // `couch`: the couch the scenario is on, picked as the hub's switcher picks one (the `gys.couch` key), before its page opens.
      if (sc.couch) {
        await p.goto(`${BASE}/home`, { waitUntil: "load", timeout: 90000 }).catch(() => {});
        await p.evaluate((id) => localStorage.setItem("gys.couch", id), sc.couch).catch(() => {});
      }
      if (sc.path) await p.goto(`${BASE}${sc.path}`, { waitUntil: "load", timeout: 90000 }).catch(() => {});
      await p.waitForTimeout(sc.settle ?? SETTLE);
      // Next's dev button (a dev server's own overlay) would sit over the shots' words.
      await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      let errs = b.errors.length;
      for (const st of sc.steps) {
        let verdict = "look";
        let err = null;
        try {
          await st.do(p, ctx);
          await p.waitForTimeout(st.wait ?? 1200);
        } catch (e) {
          err = String(e.message || e).split("\n")[0].slice(0, 160);
          verdict = "couldn't";
        }
        if (!err && st.check) {
          try {
            verdict = (await st.check(p, ctx)) ? "as expected" : "NOT as expected";
          } catch (e) {
            verdict = `couldn't check (${String(e.message).split("\n")[0].slice(0, 60)})`;
          }
        }
        const file = `${String(++shot).padStart(3, "0")}-${sc.id}.png`;
        await p.screenshot({ path: path.join(OUT, file) }).catch(() => {});
        // `full`: the page's whole length too (<n>-<id>-full.png), for what's below the first phone view.
        if (st.full) await p.screenshot({ path: path.join(OUT, file.replace(/\.png$/, "-full.png")), fullPage: true }).catch(() => {});
        const seen = (await says(p)).slice(0, 220);
        const pageErrors = b.errors.slice(errs);
        errs = b.errors.length;
        r.steps.push({ you: st.you, expect: st.expect, verdict, err, file, seen, url: p.url().replace(BASE, ""), pageErrors: pageErrors.slice(0, 3) });
        console.log(`  ${verdict.padEnd(16)} ${st.you}${err ? `  (${err})` : ""}${pageErrors.length ? `  [page errors: ${pageErrors.length}]` : ""}`);
        if (err && !st.optional) break;
      }
    }
  } finally {
    if (b) await b.close().catch(() => {});
    if (back) await back().catch((e) => console.error("PUTTING THE SEAT BACK FAILED:", e.message));
    if (pool) await pool.end().catch(() => {});
  }
  const cell = (s) => String(s ?? "").replace(/\|/g, "/").replace(/\n/g, " ");
  const md = [`# App walk at ${W} px (${new Date().toISOString().slice(0, 16).replace("T", " ")})`, "", `Server: ${BASE}${LEND ? ` · a restored copy (${DBNAME}), a seat lent` : ""}`];
  for (const r of results) {
    md.push("", `## ${r.id}: ${r.title}`, "", r.why ?? "", "", "| # | You do | You'd expect | What the screen says | Verdict | Shot |", "|---|---|---|---|---|---|");
    r.steps.forEach((s, i) => md.push(`| ${i + 1} | ${cell(s.you)} | ${cell(s.expect)} | ${cell(s.seen.slice(0, 140))} | ${cell(s.verdict)}${s.err ? `: ${cell(s.err)}` : ""} | ${s.file} |`));
  }
  fs.writeFileSync(path.join(OUT, "walk.md"), md.join("\n") + "\n");
  fs.writeFileSync(path.join(OUT, "walk.json"), JSON.stringify(results, null, 1));
  const n = results.flatMap((r) => r.steps);
  console.log(`\n${n.length} steps: ${n.filter((s) => s.verdict === "as expected").length} as expected, ${n.filter((s) => s.verdict === "NOT as expected").length} not, ${n.filter((s) => s.verdict.startsWith("couldn")).length} couldn't · ${path.join(OUT, "walk.md")}`);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
