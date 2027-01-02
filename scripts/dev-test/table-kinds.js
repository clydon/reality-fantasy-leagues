// Dev-only: the table (src/new/sports/midgame/table.tsx) with every kind of question on it, side by side: no server, no database, no room (lab-static.js bundles src/new/dev/table-lab).
//   node scripts/dev-test/table-kinds.js [--only=win,off,four] [--width=412] [--tight] [--out=.ui-atlas/table-lab/kinds.png]
//   --sides="you,4,1;two,2,3;none,3,0;you,7,5;you,55,44" --only=players: one question with that many on each side of it, shut, a row a width (--widths=390,360), and what stands on a player's picture or runs
//     past its own side. [--bots=3] [--bare] (src/new/dev/table-lab/lab.tsx says what each is)
//   --slow=6: no pictures; the processor slowed that much, and what a frame took while each was being told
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
  const only = arg("only", "win,lose,off,teams,players,four,trivia,friend,crowd,out").split(",");
  const slow = Number(arg("slow", "0"));
  if (slow) {
    const cdp = await page.context().newCDPSession(page);
    for (const i of only) {
      await page.goto(`${s.url}?i=${i}&p=closed${tight}`, { waitUntil: "networkidle" });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
      // Told where it stands, as the page does it: the same table, drawn once more.
      const x = await page.evaluate(() => new Promise((ok) => {
        const all = [];
        let l = performance.now();
        const from = l;
        window.__long = [];
        window.__tell();
        const f = (t) => (all.push(t - l), t - l > 50 && window.__long.push(`${Math.round(t - l)} at ${Math.round(l - from)}`), (l = t), t - from < 4_500 ? requestAnimationFrame(f) : ok(all.slice(1).sort((a, b) => a - b)));
        requestAnimationFrame(f);
      }));
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      console.log(`${i}, being told, slowed ${slow} times: ${x.length} frames; 95 in 100 under ${x[Math.floor(x.length * 0.95)].toFixed(1)} ms, 99 under ${x[Math.floor(x.length * 0.99)].toFixed(1)}, longest ${x.at(-1).toFixed(0)} (ms, and when: ${(await page.evaluate(() => window.__long)).join(", ")})`);
    }
    process.exit(0);
  }
  const sides = arg("sides", "");
  if (sides) {
    const widths = arg("widths", "390,360").split(",").map(Number);
    const more = `${arg("bots", "") && `&bots=${arg("bots", "")}`}${args.includes("--bare") ? "&bare=1" : ""}`;
    let wrong = 0;
    const tiles = [];
    for (const [y, w] of widths.entries()) for (const [x, on] of sides.split(";").entries()) {
      await page.setViewportSize({ width: w, height: 420 });
      await page.goto(`${s.url}?i=${only[0]}&p=${arg("p", "closed")}&on=${on}${more}${w < 375 && !args.includes("--roomy") ? "&tight=1" : tight}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(700);
      const bad = await page.evaluate(() => {
        const out = [];
        for (const side of document.querySelectorAll("[data-table-side]")) {
          const photo = side.querySelector("button img, [data-shirt]")?.getBoundingClientRect();
          const end = side.getBoundingClientRect();
          const all = [...side.querySelectorAll("[data-chip-of], [data-chip-you], [data-side-count], [data-side-who]")].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width);
          for (const [e, r] of all) {
            const what = `${side.dataset.tableSide}: ${e.dataset.chipOf ? `${e.dataset.chipOf}'s chip` : e.hasAttribute("data-chip-you") ? "yours" : `"${e.textContent}"`}`;
            if (photo && r.right > photo.left + 0.5) out.push(`${what} is ${Math.round(r.right - photo.left)} px over the picture`);
            if (r.right > end.right + 0.5 || r.left < end.left - 0.5) out.push(`${what} is past its side`);
          }
          const [who, mine] = [side.querySelector("[data-side-who]"), side.querySelector("[data-chip-you]")].map((e) => e?.getBoundingClientRect());
          if (who && mine && who.bottom > mine.top && who.right > mine.left + 0.5) out.push(`${side.dataset.tableSide}: the words are ${Math.round(who.right - mine.left)} px under yours`);
        }
        return out;
      });
      wrong += bad.length;
      console.log(`${w}, ${on}: ${bad.length ? bad.join("; ") : "nothing on the picture, nothing past its side"}`);
      tiles.push({ input: await page.screenshot(), left: Math.round(x * (Math.max(...widths) + 8) * 1.5), top: Math.round(y * 428 * 1.5) });
    }
    const out = path.resolve(arg("out", path.join(lab.base, "sides.png")));
    await sharp({ create: { width: Math.round(sides.split(";").length * (Math.max(...widths) + 8) * 1.5), height: Math.round(widths.length * 428 * 1.5), channels: 3, background: "#5a6478" } }).composite(tiles).png().toFile(out);
    console.log(out);
    await browser.close();
    await s.close();
    process.exit(wrong ? 1 : 0);
  }
  const rows = [];
  for (const i of only) {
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
