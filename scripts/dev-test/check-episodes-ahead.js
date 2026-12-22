// Dev-only: what Tonight asks ahead for the Episodes tab (src/new/show/record/ahead.ts; docs/PLAN-speed.md), and that a tap on the tab is as
// quick as it was, on one build or two in turns. A phone at 390, --latency ms from the server, as one person on one season:
//
//   empty      a phone that keeps nothing opens Tonight: the record, the episode's shapes and the fixes asked ahead, then the tap
//   returning  the same phone opens Tonight again (a new page, its store there): none of them asked, and the tap as quick
//   moved      their mark moved on in the database since what it keeps: asked ahead again (--moves: the first two an episode back)
//
//   node scripts/dev-test/check-episodes-ahead.js --ports=<port,port> --db=<db> --user=<id> --season=<show_seasons id>
//        [--rounds=5] [--latency=60] [--moves] [--expect=<port that asks only when it must>]
//
// Prints each build's asks and the median from the finger down to the episode's own page drawn. Exit 1 when the --expect build asks for what the
// phone has, or doesn't for what it hasn't. A local database only; its session goes when it ends.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Client } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("local databases only");
url.pathname = `/${arg("db", "")}`;
const { open } = require("./browser");
const PORTS = arg("ports", "3134").split(",");
const SEASON = arg("season", "");
const USER = arg("user", "");
const EXPECT = arg("expect", "");
const rest = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const AHEAD = /\/(record|fixes)(\/\d+)?(\?|$)/;

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const token = crypto.randomBytes(24).toString("base64url");
  await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, USER]);
  const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
  const seat = "SELECT m.league_id, m.results_seen_through AS n FROM league_memberships m JOIN leagues l ON l.id = m.league_id JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE ss.id = $2 AND m.user_id = $1";
  const marks = { follow: (await c.query("SELECT seen_through AS n FROM show_follows WHERE user_id = $1 AND season_id = $2", [USER, SEASON])).rows[0]?.n ?? null, seats: (await c.query(seat, [USER, SEASON])).rows };
  const mark = async (by) => {
    await c.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [USER, SEASON, marks.follow == null ? null : marks.follow + by]);
    for (const s of marks.seats) await c.query("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = $2", [USER, s.league_id, s.n == null ? null : s.n + by]);
  };
  const took = {};
  let bad = 0;
  const round = async (port, r) => {
    const base = `http://localhost:${port}`;
    const { page: first, close } = await open({ width: 390, height: 844, motion: "reduce" });
    const ctx = first.context();
    try {
      await ctx.addCookies([{ name: "better-auth.session_token", value, url: base }]);
      const visit = async (name) => {
        const page = await ctx.newPage();
        await page.bringToFront();
        const cdp = await ctx.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: Number(arg("latency", "60")), downloadThroughput: 1.5e6, uploadThroughput: 7e5 });
        const asked = [];
        // Reads in the air, and since when there have been none.
        const out = new Set();
        let quiet = Date.now();
        const done = (q) => out.delete(q) && (quiet = Date.now());
        page.on("requestfinished", done);
        page.on("requestfailed", done);
        page.on("request", (q) => {
          const u = new URL(q.url());
          if (!u.pathname.startsWith("/api/") || q.method() !== "GET") return;
          out.add(q);
          asked.push(...(u.pathname === "/api/screen" ? u.searchParams.getAll("p") : [u.pathname + u.search]).filter((p) => AHEAD.test(p)));
        });
        await page.goto(`${base}/show/${SEASON}/tonight`);
        await page.waitForFunction(() => document.querySelector("[data-tab]")?.closest("[data-loaded]"), null, { timeout: 60_000, polling: 200 });
        // Long past the page's own reads and its quiet second: nothing asked for four.
        for (const t0 = Date.now(); Date.now() - t0 < 60_000 && (out.size || Date.now() - quiet < 4000); ) await rest(100);
        const ahead = [...new Set(asked.map((p) => p.split("?")[0].split("/").slice(4).join("/")))].sort();
        const tab = page.locator("nav[aria-label='Show'] a:visible").nth(1);
        const b = await tab.boundingBox();
        const drawn = page.evaluate(
          () =>
            new Promise((ok) => {
              window.addEventListener(
                "pointerdown",
                () => {
                  const t0 = performance.now();
                  const look = () => {
                    const at = location.pathname.includes("/episodes") && document.querySelector("[data-tab]")?.closest("[data-loaded]") && !document.querySelector("[data-tab] [aria-busy=true]") && document.querySelector("main")?.innerText.trim().length > 60;
                    if (at) requestAnimationFrame(() => ok(performance.now() - t0));
                    else if (performance.now() - t0 > 15_000) ok(-1);
                    else setTimeout(look, 4);
                  };
                  look();
                },
                { once: true, capture: true }
              );
            })
        );
        await rest(50);
        const touch = (type) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
        await touch("touchStart");
        await rest(90);
        await touch("touchEnd");
        const ms = Math.round(await drawn);
        ((took[name] ??= {})[port] ??= []).push(ms);
        // What it read is written to the store once the phone is idle.
        await rest(4500);
        await page.close();
        const want = name === "returning" ? 0 : 3;
        const ok = port !== EXPECT || (want ? ahead.length === 3 || (name === "moved" && ahead.length >= 2) : !ahead.length);
        if (!ok) bad++;
        if (!r || !ok) console.log(`${ok ? "  ok  " : "  FAIL"} :${port} ${name}: asked ahead ${ahead.join(", ") || "nothing"}; the tap ${ms} ms`);
      };
      if (process.argv.includes("--moves")) await mark(-1);
      await visit("empty");
      await visit("returning");
      if (process.argv.includes("--moves")) {
        await mark(0);
        await visit("moved"); // (from the episode before to where they are)
      }
    } finally {
      await close();
    }
  };
  try {
    for (let r = 0; r < Number(arg("rounds", "5")); r++) for (const port of PORTS) await round(port, r);
  } finally {
    await mark(0);
    await c.query("DELETE FROM session WHERE token = $1", [token]);
    await c.end();
  }
  console.log("finger down to the episode drawn, ms".padEnd(38) + PORTS.map((p) => `:${p}`.padStart(38)).join(""));
  for (const [k, v] of Object.entries(took)) console.log(k.padEnd(38) + PORTS.map((p) => `${median(v[p])} (${v[p].join(" ")})`.padStart(38)).join(""));
  process.exitCode = bad ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
