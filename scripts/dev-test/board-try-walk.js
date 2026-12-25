// Dev-only: the board round's page to tap through (board-lab.js try), tapped through as a thumb would: every game opened, every part of every game opened and shut, a few things changed and
// looked for on the block after. Says what throws, what a tap didn't change, and what's cut off. Needs .ui-atlas/board/try/. A browser: through .session-loop/turn.sh.
//
//   node scripts/dev-test/board-try-walk.js [--w=412 --h=760] [--out=.ui-atlas/board/walk]
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const http = require("http");
const path = require("path");
const HERE = path.join(__dirname, "..", "..");
const TRY = path.join(HERE, ".ui-atlas", "board", "try");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const out = path.resolve(arg("out", path.join(HERE, ".ui-atlas", "board", "walk")));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg" };
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const server = http.createServer((q, r) => {
    const f = path.join(TRY, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/^\/$/, "/index.html"));
    return fs.existsSync(f) ? (r.writeHead(200, { "content-type": TYPES[path.extname(f)] ?? "application/octet-stream" }), void fs.createReadStream(f).pipe(r)) : r.writeHead(404).end();
  });
  await new Promise((ok) => server.listen(3193, "127.0.0.1", ok));
  process.env.BASE = "http://127.0.0.1:3193";
  const { open } = require("./browser");
  const { page, close } = await open({ width: Number(arg("w", "412")), height: Number(arg("h", "760")) });
  let bad = 0;
  const say = (ok, what) => (ok || bad++, console.log(`${ok ? "ok  " : "FAIL"} ${what}`));
  page.on("pageerror", (e) => (bad++, console.log("  threw:", String(e.message ?? e).slice(0, 200))));
  page.on("requestfailed", (r) => /127\.0\.0\.1/.test(r.url()) && console.log("  not there:", r.url().slice(0, 120)));
  page.on("response", (r) => r.status() === 404 && console.log("  404:", r.url().slice(0, 120)));
  const cell = (id) => page.locator(`[data-cell="${id}"]`).first();
  const shut = async () => { await page.locator('[role="dialog"] [aria-label="Close"]').first().click(); await page.waitForTimeout(80); };
  try {
    await page.goto(`${process.env.BASE}/#game-league`, { waitUntil: "load" });
    await page.waitForSelector("[data-board]");
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(out, "1-first.png") });
    // Four of five play: said on the sheet and on the block behind it.
    await cell("team").click();
    await page.locator('[role="dialog"] [data-step="1"]').first().click();
    await shut();
    say(/4\s*play each episode/.test(await cell("team").innerText()), `one more plays: "${(await cell("team").innerText()).replace(/\s+/g, " ")}"`);
    await cell("win").click();
    await page.locator('[role="dialog"] button', { hasText: "Most weeks won" }).first().click();
    await shut();
    say(/Most weeks won/.test((await cell("win").innerText()).replace(/[\s\u00a0\u2060]+/g, " ")), "won by weeks");
    await page.locator("button", { hasText: "Double finale" }).first().click();
    await page.waitForTimeout(100);
    await page.screenshot({ path: path.join(out, "2-changed.png") });
    // Every game, every part of it.
    const games = await page.$$eval("select option", (o) => o.map((x) => x.value).filter((v) => /^(set-|is-|big_)/.test(v)));
    let parts = 0;
    let taps = 0;
    for (const g of games) {
      await page.selectOption("select", g);
      await page.waitForSelector("[data-board]");
      for (const id of await page.$$eval("[data-cell]", (c) => c.map((x) => x.dataset.cell))) {
        if (id === "points") continue;
        // (Something stepped down to none takes its own part off the block: the game's dealt again.)
        if (!(await cell(id).count())) {
          await page.selectOption("select", g === games[0] ? games[1] : games[0]);
          await page.selectOption("select", g);
          await page.waitForSelector("[data-board]");
        }
        await cell(id).click();
        const d = page.locator('[role="dialog"]');
        const there = await d.count();
        const words = there ? (await d.innerText()).trim() : "";
        // Every step it offers, taken to its end and back, and every choice: the block has to go on standing.
        for (const dir of [1, -1]) for (const b of there ? await d.locator(`[data-step="${dir}"]`).all() : []) for (let i = 0; i < 15 && (await b.count()) && !(await b.isDisabled()); i++) (await b.click(), taps++);
        if (!there || words.split("\n").filter(Boolean).length < 2) say(false, `${g} ${id}: ${there ? `nothing in it ("${words.replace(/\s+/g, " ")}")` : "didn't open"}`);
        parts++;
        if (there) await shut();
      }
    }
    say(true, `${games.length} games, ${parts} parts opened, ${taps} steps taken`);
    // Advanced: every row of every kind of game opened in place, one at a time, a few changed, and put back.
    let rows = 0;
    for (const g of games.filter((x) => x.startsWith("set-"))) {
      await page.selectOption("select", g);
      await page.waitForSelector("[data-advanced-line]");
      await page.locator("[data-advanced-line]").click();
      const ids = await page.$$eval("[data-row]:not([data-settled])", (x) => x.map((e) => e.dataset.row));
      for (const id of ids) {
        const row = page.locator(`[data-row="${id}"]`);
        const sw = row.locator('[role="switch"], button[aria-checked]');
        if (await row.locator("button[aria-expanded]").count()) {
          await row.locator("button[aria-expanded]").click();
          if ((await page.locator('[data-row] button[aria-expanded="true"]').count()) !== 1) say(false, `${g} ${id}: more than one open`);
          const c = row.locator("button:not([aria-expanded]):not([disabled])");
          if (!(await c.count())) say(false, `${g} ${id}: nothing to set`);
          else await c.last().click();
        } else if (await sw.count()) await sw.first().click();
        rows++;
      }
      const said = await page.locator("[data-changed]").count();
      if (!said) say(false, `${g}: nothing says what's been changed`);
      else await page.locator("[data-reset]").click();
      if (await page.locator("[data-changed]").count()) say(false, `${g}: Reset left something`);
      const wide = await page.evaluate(() => { const p = document.querySelector("[data-try]"); return p.scrollWidth - p.clientWidth; });
      if (wide > 1) say(false, `${g}: ${wide}px wider than the phone`);
    }
    say(rows > 120, `${rows} rows of Advanced opened and set`);
    // Start a game: every kind there is, for as long as each can run, opened from the wall with its parts; Back is where you were; and once it's started, the same block says what was set.
    let kinds = 0;
    for (const on of ["show", "sport"]) {
      await page.goto("about:blank");
      await page.goto(`${process.env.BASE}/#start${on === "sport" ? "-nfl" : ""}`, { waitUntil: "load" });
      await page.waitForSelector("[data-kind]");
      for (const len of await page.$$eval("[data-length]", (x) => x.map((e) => e.dataset.length))) {
        await page.locator(`[data-length="${len}"]`).click();
        await page.screenshot({ path: path.join(out, `3-${on}-${len}.png`) });
        for (const k of await page.$$eval("[data-kind]", (x) => x.map((e) => e.dataset.kind))) {
          await page.locator(`[data-kind="${k}"]`).click();
          const there = await page.waitForSelector("[data-board]", { timeout: 4000 }).then(() => true, () => false);
          if (!there) { say(false, `${on} ${len} ${k}: nothing opened`); continue; }
          kinds++;
          const said = (await page.locator("h1").first().innerText()).trim();
          if (!said) say(false, `${on} ${len} ${k}: no name`);
          for (const id of (await page.$$eval("[data-cell]", (c) => c.map((x) => x.dataset.cell))).slice(0, 3)) {
            await cell(id).click();
            const d = page.locator('[role="dialog"]');
            if (!(await d.count())) { if (id !== "points") say(false, `${on} ${len} ${k} ${id}: didn't open`); continue; }
            await shut();
          }
          const wide = await page.evaluate(() => { const p = document.querySelector("[data-try]"); return p.scrollWidth - p.clientWidth; });
          if (wide > 1) say(false, `${on} ${len} ${k}: ${wide}px wider than the phone`);
          await page.locator("[data-back]").click();
          if ((await page.locator('[data-length][aria-pressed="true"]').getAttribute("data-length")) !== len) say(false, `${on} ${len} ${k}: Back went elsewhere`);
        }
      }
    }
    say(kinds > 60, `${kinds} kinds opened from the wall`);
    await page.goto("about:blank");
    await page.goto(`${process.env.BASE}/#start`, { waitUntil: "load" });
    await page.locator('[data-kind="fantasy"]').click();
    await cell("team").click();
    await page.locator('[role="dialog"] [data-step="1"]').first().click();
    await shut();
    const before = (await cell("team").innerText()).replace(/\s+/g, " ");
    await page.screenshot({ path: path.join(out, "4-one.png") });
    await page.locator("[data-go]").first().click();
    await page.waitForSelector("h1:text-is('Settings'), h1:has-text('Settings')");
    say((await cell("team").innerText()).replace(/\s+/g, " ") === before, `started, its settings say the same: "${before}"`);
    await page.screenshot({ path: path.join(out, "5-started.png") });
    await page.locator("[data-out]").click();
    await page.locator("input").fill("draft");
    say((await page.locator("[data-kind]").count()) >= 2 && (await page.locator("[data-own]").count()) === 1, "typed: what it finds, and your own under it");
    await page.locator("input").fill("pick two people, lose one a week");
    say((await page.locator("[data-kind]").count()) === 0 && (await page.locator("[data-own]").count()) === 1, "nothing like it: your own");
    await page.locator('[data-tab="watch"]').click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, "6-watch.png") });
    await page.locator('[role="dialog"] button', { hasText: "Draft" }).first().click();
    await page.locator("[data-go]").first().click();
    say((await page.locator("h2", { hasText: "Pick a game" }).count()) === 1, "at a watch along, Add it goes back");
  } finally {
    await close();
    server.closeAllConnections();
    server.close();
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exitCode = bad ? 1 : 0;
})();
