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
    await page.locator('[data-tab="pick"]').click();
    for (const show of [false, true]) {
      if (show) await page.locator("[data-sport]").click();
      for (const id of ["a", "b", "c"]) {
        await page.locator(`[data-picker="${id}"]`).click();
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(out, `3-${id}${show ? "s" : ""}.png`) });
      }
    }
    await page.locator("[data-sport]").click();
    await page.locator('[data-picker="b"]').click();
    await page.locator('[role="dialog"] button', { hasText: "Draft" }).first().click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, "4-card.png") });
    await page.locator("[data-go]").first().click();
    say((await page.locator("h2", { hasText: "Pick a game" }).count()) === 1, "Add it goes back");
  } finally {
    await close();
    server.closeAllConnections();
    server.close();
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exitCode = bad ? 1 : 0;
})();
