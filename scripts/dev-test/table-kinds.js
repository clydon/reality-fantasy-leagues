// Dev-only: the table (src/new/sports/midgame/table.tsx) with every kind of question on it, side by side: no server, no database, no room (lab-static.js bundles src/new/dev/table-lab).
//   node scripts/dev-test/table-kinds.js [--only=win,off,four] [--width=412] [--tight] [--out=.ui-atlas/table-lab/kinds.png]
// A row a kind: asked, answered, shut, then told at 0.7, 1.15, 1.95, 2.3 and 4 seconds. Says what's cut off or on top of what.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;

(async () => {
  const lab = require("./lab-static")("table-lab");
  await lab.build({});
  const s = await lab.serve();
  const browser = await require("./browser").launch();
  const sharp = require("sharp");
  const width = Number(arg("width", "412")), tight = args.includes("--tight") ? "&tight=1" : "";
  const page = await (await browser.newContext({ viewport: { width, height: 620 }, deviceScaleFactor: 1.5 })).newPage();
  page.on("pageerror", (e) => console.log(String(e.message).slice(0, 300)));
  const rows = [];
  for (const i of arg("only", "win,lose,off,teams,players,four,trivia,friend,crowd,out").split(",")) {
    const row = [];
    for (const p of ["ask", "mine", "closed"]) {
      await page.goto(`${s.url}?i=${i}&p=${p}${tight}`, { waitUntil: "networkidle" });
      await page.waitForSelector("[data-table]");
      await page.waitForTimeout(350);
      row.push(await page.screenshot());
      const cut = await page.evaluate(() => [...document.querySelectorAll("[data-answer-label]")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      if (cut.length) console.log(`${i} ${p}: cut off: ${cut.join(", ")}`);
    }
    await page.goto(`${s.url}?i=${i}&p=told${tight}`, { waitUntil: "commit" });
    await page.waitForSelector("[data-table]");
    const at = Date.now();
    for (const ms of [700, 1150, 1950, 2300, 4000]) {
      await page.waitForTimeout(Math.max(0, at + ms - Date.now()));
      row.push(await page.screenshot());
    }
    rows.push(row);
  }
  const [w, h] = [width * 1.5, 620 * 1.5].map((x) => Math.round(x));
  const out = path.resolve(arg("out", path.join(lab.base, "kinds.png")));
  await sharp({ create: { width: (w + 8) * 8, height: (h + 8) * rows.length, channels: 3, background: "#5a6478" } }).composite(rows.flatMap((r, y) => r.map((input, x) => ({ input, left: x * (w + 8), top: y * (h + 8) })))).png().toFile(out);
  console.log(out);
  await browser.close();
  await s.close();
  process.exit(0);
})().catch((e) => (console.error(e), process.exit(1)));
