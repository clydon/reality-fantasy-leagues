// Dev-only check of the watch along's games line (src/new/ui/fold.tsx FoldGroup; the user, 2026-12-15: "the watch along should have a
// games expander so we don't have a ton of game cluttering the view"), at 390 against the dev server, on new-fixture.js's couch with
// games-with-bots.js's games on a finished season: ten games are one line, a tap opens them, it stays as left after a reload, folding
// it folds what was opened inside, a game that moves says so on the line and opens its card beneath for a while, two at once say how
// many, and three games are a line each as before. The moves are the read's own answer changed on its way (a result landing).
//   node scripts/lane.js dev      (or npm run dev)
//   node scripts/dev-test/check-watch-games-fold.js [outDir] [--season=<finished showSeasonId>] [--width=390] [--keep]
// zt rows only; a local database only. Shares new-fixture's zt_nd_ couch: never two such checks at once.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, open } = require("./browser");
const fixture = require("./new-fixture");
const fakeBot = require("./fake-bot");
const { plan, draftAs } = require("./games-with-bots");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-watch-games-fold runs against a local database only");
const args = process.argv.slice(2);
const flag = (n) => (args.find((a) => a.startsWith(`--${n}=`)) || "").split("=")[1];
const outDir = args.find((a) => !a.startsWith("--")) || path.join(process.env.TEMP || ".", "watch-games-fold");
const GAMES = ["outlast", "cap", "traitors", "pool", "sheet", "bank", "confidence", "bingo", "seasonpred", "h2h"];
let bad = 0;
const check = (ok, label, detail) => { if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${label}${ok || detail === undefined ? "" : ` (${JSON.stringify(detail).slice(0, 300)})`}`); };

(async () => {
  const pool = new Pool({ connectionString: DB });
  const season = flag("season") || (await pool.query("SELECT ss.id FROM show_seasons ss WHERE ss.status = 'completed' AND EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id AND d.status = 'accepted') ORDER BY ss.season_number DESC LIMIT 1")).rows[0]?.id;
  if (!season) throw new Error("no finished season with results here: --season=<id>");
  fs.mkdirSync(outDir, { recursive: true });
  const fx = await fixture.up(pool);
  const fb = await fakeBot.start({ answer: () => "{}" });
  const made = [];
  let b = null;
  try {
    const me = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: { "x-gys-bot": fb.url } });
    await me.call("PUT", `/api/me/follows/${season}`, { following: true, seenThrough: 1 });
    const o = await me.call("GET", `/api/seasons/${season}/start?wizard=1&couch=${fx.couchId}&start=2`);
    const { go } = plan(o.body, { only: GAMES });
    for (const g of go) {
      const r = await me.call("POST", `/api/seasons/${season}/start?couch=${fx.couchId}`, g.body);
      if (r.status !== 200) throw new Error(`${g.id}: ${JSON.stringify(r.body)}`);
      made.push(r.body.leagueId);
      await draftAs(me, r.body.leagueId, async () => (await pool.query("SELECT l.state, m.player_id FROM leagues l JOIN league_memberships m ON m.league_id = l.id WHERE l.id = $1 AND m.user_id = $2", [r.body.leagueId, fx.users.alex])).rows[0], season);
    }
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: Number(flag("width")) || 390, height: 844 });
    const p = b.page;
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    p.setDefaultTimeout(30_000);
    // What the read says, changed on its way: `move` by game name: { points }; `only`: the first few games.
    let move = {}, only = 0;
    await p.route(/\/api\/seasons\/[^/]+\/watch\/2(\?|$)/, async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      // The poll leaves the games out while nothing's changed (rv): asked for whole, so a move made here arrives.
      const r = await route.fetch({ url: route.request().url().replace(/([?&]rv=)[^&]*/, "$1none") });
      const j = await r.json().catch(() => null);
      if (!j || !j.games) return route.fulfill({ response: r });
      if (only) j.games.games = j.games.games.slice(0, only);
      for (const g of j.games.games) if (move[g.name]) g.rows = g.rows.map((x) => (x.you ? { ...x, total: x.total + move[g.name] } : { ...x, place: x.place + 1 }));
      return route.fulfill({ response: r, json: j });
    });
    const go2 = async () => {
      await p.goto(`${b.BASE}/show/${season}/tonight?page=watch&ep=2&couch=${fx.couchId}`, { waitUntil: "load", timeout: 180_000 });
      const start = p.locator("[data-watch-start] [data-start]").first();
      await Promise.race([start.waitFor(), p.locator("[data-live-stack]").waitFor()]);
      if (await start.isVisible().catch(() => false)) await start.click();
      await p.locator("[data-live-stack]").waitFor();
      await p.waitForTimeout(1200);
    };
    const shot = (n) => p.screenshot({ path: path.join(outDir, `${n}.png`) });
    const inView = () => p.locator('[data-fold-in="1"]').count();
    await go2();
    const line = p.locator("[data-fold-games] > [data-fold-line]");
    check((await line.count()) === 1 && /10 games/.test(await line.innerText()), "ten games are one line", await p.locator("[data-live-stack]").innerText());
    check((await inView()) === 0, "none of them shows until it's opened");
    const h = (await p.locator("[data-fold-games]").boundingBox()).height;
    check(h <= 60, `the line is one row tall (${Math.round(h)} px)`);
    await shot("1-folded");

    await line.click();
    await p.waitForTimeout(500);
    check((await inView()) === 10 && (await line.getAttribute("aria-expanded")) === "true", "a tap opens all ten");
    await shot("2-open");
    await p.locator("[data-game-line] [data-fold-line]").first().click();
    await p.waitForTimeout(500);
    check((await p.locator('[data-game-line][data-fold-open="1"]').count()) === 1, "a game in it opens to its card");
    await go2();
    check((await inView()) === 10, "it's as you left it after a reload");
    await line.click();
    await p.waitForTimeout(500);
    check((await inView()) === 0, "folding it folds the card opened inside too");

    move = { "Survival pool": 5 };
    const said = p.locator("[data-fold-games] > [data-fold-line] [data-fold-fact]");
    await p.waitForFunction(() => /Survival pool/.test(document.querySelector("[data-fold-games] > [data-fold-line] [data-fold-fact]")?.textContent ?? "") && !/Outlast/.test(document.querySelector("[data-fold-games] > [data-fold-line] [data-fold-fact]")?.textContent ?? ""), null, { timeout: 60_000 }).catch(() => {});
    check(/^Survival pool/.test(await said.innerText()), "a game that moves says so on the line", await said.innerText());
    await shot("3-moved");
    await p.locator('[data-fold-in="1"]').first().waitFor({ timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(600);
    check((await inView()) === 1, "its card opens beneath by itself", await inView());
    await shot("4-card");
    await p.waitForTimeout(9000);
    check((await inView()) === 0, "then goes");
    move = { "Survival pool": 5, "Outlast": 3, "Salary cap": 2 };
    await p.waitForFunction(() => /games moved/.test(document.querySelector("[data-fold-games] > [data-fold-line]")?.textContent ?? ""), null, { timeout: 60_000 }).catch(() => {});
    check(/games moved/.test(await said.innerText()), "several at once say how many", await said.innerText());
    await shot("5-several");

    only = 3;
    move = {};
    await go2();
    check((await p.locator("[data-fold-games]").count()) === 0 && (await p.locator("[data-game-line]").count()) === 3, "three games are a line each, as before");
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(wide <= 0, "nothing wider than the screen", wide);
    check(!errors.length, "no page errors", errors);
  } finally {
    if (b) await b.close();
    if (!args.includes("--keep")) {
      if (made.length) await pool.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [made]);
      await fixture.down(pool);
    }
    await fb.close();
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : `ALL PASS (shots in ${outDir})`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
