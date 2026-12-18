// Step 0.3 of docs/PLAN-settle-once.md, "a budget that fails": the measured phone visit, on a production build of this checkout, in a
// headless phone at 390, on a standard world. new-fixture.js's couch on short-games-fixture.js's busy Survivor season (about 60 games,
// alex plays them), and nfl-slate-fixture.js's NFL slate (a recorded season from the stand-in ESPN, never ESPN), which alex follows.
// The visit, as alex: open Home, open the show (Tonight), its Games tab, a game's page, the NFL slate, back to Home. For each step:
//   calls     our API, pages, their prefetches (RSC) and image resizes: what runs on the server (static files left out)
//   CPU       the server's own, through its inspector, from the step's first tap until nothing's been asked for 2.5 s and the
//             server's at rest (what it does after answering counts too)
//   to phone  what those calls sent, as sent (compressed)
//   from DB   what the database sent the server, through a counting proxy the server reaches it by
// each against its ceiling in visit-budget.json (beside this script); it exits 1 over any. One untimed pass goes first, so the
// numbers are a warm visit's, as production has after the first few (--cold measures the first); then --passes (3) measured ones,
// each step's number their median (a small step's CPU moves by a hundred milliseconds from pass to pass: Windows counts CPU in
// 15.6 ms steps, and the server's own background work lands where it lands).
//
//   node scripts/dev-test/cpu-cost.js visit [--port=3024] [--inspect=9331] [--db-port=5439] [--no-sports] [--cold] [--passes=3]
//                                           [--keep] [--out=<file.json>] [--urls=<file.json>] [--budget=write]
// It builds .next-prod first when the code changed since it was built (e2e-serve.js build, about 70 s), serves it itself (its own port,
// the AI keys blank, the database through the proxy, sports through the stand-in) and stops it at the end. The world goes down after;
// Its server reads cards (CARDS_HOME=on, CARDS_HUB=on, CARDS_SPORTS=on, CARDS_GAMES=on, CARDS_EPISODES=on and CARDS_PAGE=on, PLAN-settle-once
// step 3) unless the environment says one is off.
// --keep leaves it. --budget=write sets each ceiling to this run's number and a quarter more, never above the one it had (after a change meant to cost less: the
// plan's steps lower them). --urls writes each step's calls (method, path and query, the last pass's) for cpu-cost.js read and same
// to ask one at a time; with --keep the world they ask about stays. Local database only. Never run beside another check on
// new-fixture's couch (zt_nd_). VISIT_DEBUG=1 prints every request the phone makes, with its pass and step.
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const fs = require("fs");
const net = require("net");
const path = require("path");
const { spawn, spawnSync } = require("child_process");
const { Pool } = require("pg");

const ROOT = path.join(__dirname, "..", "..");
const DIST = ".next-prod";
const BUDGET = path.join(__dirname, "visit-budget.json");
const BLANK = { ANTHROPIC_API_KEY: "", LLM_BROWSER_API_URL: "", LLM_BROWSER_API_KEY: "" };
const QUIET_MS = 2500;
// The real date, read before nfl-slate-fixture.js installs its clock in this process (its moment is the recording's).
const REAL_NOW = new Date();
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const has = (k) => process.argv.includes(`--${k}`);

/** The database through a counting proxy: every byte it sends the server. */
function dbProxy(db, port) {
  let fromDb = 0;
  const server = net.createServer((client) => {
    const up = net.connect(Number(db.port || 5432), db.hostname);
    up.on("data", (d) => {
      fromDb += d.length;
    });
    client.pipe(up);
    up.pipe(client);
    const end = () => {
      client.destroy();
      up.destroy();
    };
    for (const s of [client, up]) {
      s.on("error", end);
      s.on("close", end);
    }
  });
  return new Promise((ok, no) => {
    server.once("error", no);
    server.listen(port, "127.0.0.1", () => ok({ read: () => fromDb, close: () => new Promise((r) => server.close(() => r())) }));
  });
}

/** Builds .next-prod when the code changed since its build (e2e-serve.js's own record of what it built). */
function built() {
  const { codeHash } = require("./e2e-serve");
  const record = path.join(ROOT, DIST, "e2e-serve.json");
  const was = fs.existsSync(record) ? JSON.parse(fs.readFileSync(record, "utf8")).builtFrom : null;
  if (was === codeHash()) return;
  console.log(`[visit] the build is ${was ? "older than the code" : "missing"}: building ${DIST}...`);
  const r = spawnSync(process.execPath, [path.join(__dirname, "e2e-serve.js"), "build"], { cwd: ROOT, stdio: "inherit" });
  if (r.status !== 0) throw new Error("the build failed");
}

/** Serves the build on `port` with its inspector open, the database through the proxy and sports through the stand-in. */
async function serve(port, inspect, env) {
  const log = fs.openSync(path.join(ROOT, DIST, `visit-${port}.log`), "w");
  const child = spawn(process.execPath, [`--inspect=127.0.0.1:${inspect}`, require.resolve("next/dist/bin/next", { paths: [ROOT] }), "start", "-p", String(port)], {
    cwd: ROOT,
    // Cards on (PLAN-settle-once step 3): the budget is the plan's, as each screen moves over. CARDS_HOME=off (or CARDS_HUB=off,
    // CARDS_SPORTS=off, CARDS_GAMES=off, CARDS_EPISODES=off, CARDS_PAGE=off) in the environment measures today's read of that screen instead.
    env: { ...process.env, ...BLANK, CARDS_HOME: process.env.CARDS_HOME ?? "on", CARDS_HUB: process.env.CARDS_HUB ?? "on", CARDS_SPORTS: process.env.CARDS_SPORTS ?? "on", CARDS_GAMES: process.env.CARDS_GAMES ?? "on", CARDS_EPISODES: process.env.CARDS_EPISODES ?? "on", CARDS_PAGE: process.env.CARDS_PAGE ?? "on", NEXT_DIST_DIR: DIST, BETTER_AUTH_URL: `http://localhost:${port}`, ...env },
    stdio: ["ignore", log, log],
  });
  for (const t = Date.now(); Date.now() - t < 90_000; await new Promise((r) => setTimeout(r, 500))) {
    if (child.exitCode !== null) throw new Error(`the server stopped (see ${DIST}/visit-${port}.log)`);
    const s = await fetch(`http://localhost:${port}/api/me`).then((r) => r.status, () => 0);
    if (s === 401) return child;
  }
  child.kill();
  throw new Error("the server didn't answer in 90 s");
}

async function visit() {
  const port = Number(opt("port", "3024"));
  const inspect = Number(opt("inspect", "9331"));
  const db = new URL(process.env.AUTH_DATABASE_URL);
  if (!/^(localhost|127\.0\.0\.1)$/.test(db.hostname)) throw new Error("the visit runs against a database on this machine only");
  process.env.BASE = `http://localhost:${port}`;
  const BASE = process.env.BASE;
  const { inspector } = require("./cpu-cost");
  const { open } = require("./browser");
  const fixture = require("./new-fixture");
  const shortGames = require("./short-games-fixture");

  built();
  const pool = new Pool({ connectionString: db.toString() });
  const stops = [];
  let failures = 0;
  try {
    // ---------- the world ----------
    const fx = await shortGames.up(pool, {});
    const sid = fx.seasonId;
    let slate = null;
    if (!has("no-sports")) {
      const nfl = require("./nfl-slate-fixture");
      const world = await nfl.up({});
      // Back to the real time here: the stand-in answers as of the moment it was set up at (serveAsOf), and the phones' page clocks
      // are set from this process's (Playwright reads it), so a month back here held every page timer a month (a batched read never went).
      nfl.clock.reset();
      stops.push(() => nfl.finish(world, { keep: has("keep") }));
      await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 0) ON CONFLICT DO NOTHING", [fx.users.alex, world.seasonId]);
      slate = { url: world.espn.url, path: `/league/${nfl.LEAGUE}` };
    }

    // ---------- the server: the database through the proxy, sports through the stand-in ----------
    const proxy = await dbProxy(db, Number(opt("db-port", "5439")));
    stops.push(() => proxy.close());
    const proxied = new URL(db.toString());
    proxied.hostname = "127.0.0.1";
    proxied.port = opt("db-port", "5439");
    const server = await serve(port, inspect, { AUTH_DATABASE_URL: proxied.toString(), ...(slate ? { SPORTS_TAPE_URL: slate.url } : {}) });
    stops.push(async () => {
      server.kill();
      await new Promise((r) => (server.exitCode !== null ? r() : server.once("exit", r)));
    });
    const at = await inspector(String(inspect));
    stops.push(() => at.close());

    // ---------- the phone ----------
    // A new phone each pass (nothing kept from the last: every screen asks for what it needs), its clock held at the pass's start
    // (clock.setFixedTime: the date stands still, timers run), so nothing it read in the pass goes stale part way and is asked for
    // again: a pass's numbers don't hang on how long its waits took. The real time, never this process's (the slate's clock).
    const realNow = () => new Date(performance.timeOrigin + performance.now());
    const calls = [];
    let step = null;
    let inflight = 0;
    let last = Date.now();
    let page = null;
    const kindOf = (req) => {
      const u = new URL(req.url());
      if (u.origin !== BASE) return null;
      if (u.pathname.startsWith("/api/")) return "api";
      if (u.pathname.startsWith("/_next/image")) return "image";
      if (u.searchParams.has("_rsc")) return "rsc";
      if (req.resourceType() === "document") return "page";
      return null;
    };
    const phone = async () => {
      const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: 390, height: 844, motion: "off" });
      const pg = b.page;
      if (pg.clock?.setFixedTime) await pg.clock.setFixedTime(realNow());
      pg.on("request", (req) => {
        if (process.env.VISIT_DEBUG) console.log(`[visit debug] ${step} ${req.method()} ${req.resourceType()} ${req.url().slice(0, 140)}`);
        const kind = kindOf(req);
        if (!kind) return;
        inflight++;
        last = Date.now();
        const u = new URL(req.url());
        calls.push({ req, step, kind, path: u.pathname, url: u.pathname + u.search, method: req.method(), bytes: 0 });
      });
      const finished = async (req) => {
        const c = calls.find((x) => x.req === req);
        if (!c) return;
        inflight = Math.max(0, inflight - 1);
        last = Date.now();
        c.bytes = await req.sizes().then((sz) => sz.responseBodySize + sz.responseHeadersSize, () => 0);
      };
      pg.on("requestfinished", finished);
      pg.on("requestfailed", finished);
      return b;
    };
    const quiet = async () => {
      await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => {});
      for (const t = Date.now(); Date.now() - t < 30_000; await new Promise((r) => setTimeout(r, 100))) if (inflight === 0 && Date.now() - last >= QUIET_MS) return;
    };
    // The server done too: work it does after answering (after(), a fill it started) counts to the step that caused it, and the next
    // step starts from a server at rest. Rest: under 10 ms of CPU in half a second, twice running (at most 20 s).
    const rest = async () => {
      let was = await at.cpu();
      let calm = 0;
      for (const t = Date.now(); Date.now() - t < 20_000 && calm < 2; ) {
        await new Promise((r) => setTimeout(r, 500));
        const now = await at.cpu();
        calm = now - was < 10 ? calm + 1 : 0;
        was = now;
      }
    };

    const steps = [
      ["open Home", () => page.goto(`${BASE}/home`)],
      ["open the show", () => page.goto(`${BASE}/show/${sid}/tonight`)],
      [
        "its Games tab",
        async () => {
          const a = page.locator(`a[href*="/show/${sid}/games"]`).first();
          if (await a.count()) await a.click();
          else await page.goto(`${BASE}/show/${sid}/games`);
        },
      ],
      [
        "a game",
        async () => {
          // The first game shown (a folded list keeps more out of sight), else the lineup league's page by its address.
          const a = page.locator(`a[href*="/show/${sid}/game/"]:visible`).first();
          const shown = await a.waitFor({ timeout: 5000 }).then(() => true, () => false);
          if (!shown || !(await a.click({ timeout: 5000 }).then(() => true, () => false))) await page.goto(`${BASE}/show/${sid}/game/${fx.leagues.lineup}`);
        },
      ],
      ...(slate ? [["the NFL slate", () => page.goto(`${BASE}${slate.path}`)]] : []),
      ["back to Home", () => page.goto(`${BASE}/home`)],
    ];
    const label = (c) => `${c.kind} ${c.path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id")}`;
    const errors = [];
    let pass = 0;
    const walk = async (counted) => {
      const out = [];
      pass++;
      const b = await phone();
      page = b.page;
      try {
        for (const [name, act] of steps) {
          // Each pass's calls apart: the same steps' names come round again.
          step = counted ? `${pass}|${name}` : null;
          await quiet();
          await rest();
          const cpu0 = await at.cpu();
          const db0 = proxy.read();
          await act();
          await quiet();
          await rest();
          const mine = calls.filter((c) => c.step === `${pass}|${name}`);
          out.push({
            step: name,
            calls: mine.length,
            cpuMs: Math.round((await at.cpu()) - cpu0),
            phoneKB: Math.round(mine.reduce((t, c) => t + c.bytes, 0) / 1024),
            dbKB: Math.round((proxy.read() - db0) / 1024),
            by: Object.entries(mine.reduce((m, c) => ((m[label(c)] = (m[label(c)] ?? 0) + 1), m), {})).sort((x, y) => y[1] - x[1]),
          });
        }
      } finally {
        step = null;
        errors.push(...b.errors);
        await b.close();
      }
      return out;
    };
    if (!has("cold")) await walk(false);
    const passes = [];
    for (let i = 0; i < Math.max(1, Number(opt("passes", "3"))); i++) passes.push(await walk(true));
    const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
    const result = passes[0].map((r, i) => ({ ...r, ...Object.fromEntries(["calls", "cpuMs", "phoneKB", "dbKB"].map((k) => [k, median(passes.map((p) => p[i][k]))])) }));

    // ---------- the budget ----------
    const sum = (k) => result.reduce((t, r) => t + r[k], 0);
    const total = { step: "the visit", calls: sum("calls"), cpuMs: sum("cpuMs"), phoneKB: sum("phoneKB"), dbKB: sum("dbKB") };
    const budget = fs.existsSync(BUDGET) ? JSON.parse(fs.readFileSync(BUDGET, "utf8")) : { steps: {} };
    const keys = ["calls", "cpuMs", "phoneKB", "dbKB"];
    console.log(`\n${"step".padEnd(16)}${keys.map((k) => k.padStart(9)).join("")}   (ceiling)`);
    for (const r of [...result, total]) {
      const ceil = budget.steps[r.step] ?? {};
      const over = keys.filter((k) => ceil[k] != null && r[k] > ceil[k]);
      console.log(`${r.step.padEnd(16)}${keys.map((k) => String(r[k]).padStart(9)).join("")}   ${keys.map((k) => ceil[k] ?? "-").join(" / ")}${over.length ? `   OVER: ${over.join(", ")}` : ""}`);
      if (over.length && opt("budget") !== "write") failures++;
    }
    for (const r of result) console.log(`  ${r.step}: ${r.by.map(([k, n]) => `${n}x ${k}`).join(", ")}`);
    if (opt("budget") === "write") {
      // Never raised by a rewrite: each the lower of the old ceiling and this run's (a step this change didn't touch keeps its own).
      const up = (v, k, step) => Math.min(budget.steps[step]?.[k] ?? Infinity, k === "calls" ? Math.max(v + 2, Math.ceil(v * 1.25)) : Math.ceil(Math.max(v * 1.25, v + (k === "cpuMs" ? 200 : 5))));
      const steps = Object.fromEntries([...result, total].map((r) => [r.step, Object.fromEntries(keys.map((k) => [k, up(r[k], k, r.step)]))]));
      fs.writeFileSync(BUDGET, `${JSON.stringify({ note: "cpu-visit.js's ceilings: this world's visit as last measured (each step's median of its passes), a quarter more, and at least 200 ms of CPU more; never raised by a rewrite (each the lower of the old and the new). Lower them as the plan's steps cost less (--budget=write).", written: REAL_NOW.toISOString().slice(0, 10), steps }, null, 2)}\n`);
      console.log(`\n[visit] ceilings written to ${path.relative(ROOT, BUDGET)}`);
    }
    if (opt("urls")) {
      const lastPass = (name) => calls.filter((c) => c.step === `${pass}|${name}`).map((c) => ({ kind: c.kind, method: c.method, url: c.url }));
      fs.writeFileSync(opt("urls"), JSON.stringify({ users: { alex: fx.users.alex }, seasonId: sid, couchId: fx.couchId, steps: Object.fromEntries(steps.map(([name]) => [name, lastPass(name)])) }, null, 2));
    }
    if (opt("out")) fs.writeFileSync(opt("out"), JSON.stringify({ at: REAL_NOW.toISOString(), warm: !has("cold"), sports: !!slate, passes: passes.length, steps: result, total }, null, 2));
    const errs = errors.filter((x) => !/favicon|409 \(Conflict\).*\/score-it/.test(x));
    if (errs.length) {
      console.log(`\n[visit] page errors: ${errs.slice(0, 3).join(" | ")}`);
      failures++;
    }
  } finally {
    for (const stop of stops.reverse()) await Promise.resolve().then(stop).catch((e) => console.log(`[visit] note: ${e.message}`));
    if (!has("keep")) await shortGames.down(pool).catch((e) => console.log(`[visit] note: down failed: ${e.message}`));
    await pool.end();
  }
  console.log(failures ? `\n[visit] ${failures} over budget` : "\n[visit] within budget");
  process.exitCode = failures ? 1 : 0;
}

module.exports = { visit, dbProxy };
if (require.main === module) visit().catch((e) => {
  console.error(e);
  process.exit(1);
});
