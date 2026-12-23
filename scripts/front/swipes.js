/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// No swipe on the front page does nothing: it's walked a thumb's nudge at a time (120 px), and two pictures running that look alike are a place where
// somebody would think they'd come to the end. The strip that says where you are, the bar at the foot and what moves by itself are left out of the picture.
//
//   node scripts/front/swipes.js [--size=390x844] [--step=120] [--least=0.6]        (the page built: scripts/front/build.js yours; it's served here)
//
// `least`: how different two have to be, the mean of every pixel's difference out of 255. Exits 1 with each place that isn't, by part and how far into it.
const { spawn } = require("child_process");
const path = require("path");
const sharp = require("sharp");
const { open } = require("../dev-test/browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [width, height] = arg("size", "390x844").split("x").map(Number);
const [STEP, LEAST] = [Number(arg("step", 120)), Number(arg("least", 0.6))];

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, "build.js"), "none", "--serve=3033"], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((r) => srv.stdout.once("data", r));
  const { page, close } = await open({ width, height });
  const dull = [];
  try {
    await page.goto("http://localhost:3033/yours/");
    await page.waitForTimeout(3500);
    await page.addStyleTag({ content: ".y-steps,.y-next,.y-bar,.k-top{visibility:hidden!important}.y-lane>div,.lift{animation:none!important}" });
    const parts = await page.evaluate(() => [...document.querySelectorAll("[data-part]")].filter((e) => !e.hidden).map((e) => [e.dataset.part, e.getBoundingClientRect().top + scrollY, e.offsetHeight]));
    const cdp = await page.context().newCDPSession(page);
    const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    let was = null;
    for (let y = height; y < end; y += STEP) {
      await page.evaluate((y) => scrollTo(0, y), y);
      await page.waitForTimeout(380);
      const shot = Buffer.from((await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 80, clip: { x: 0, y, width, height, scale: 0.4 } })).data, "base64");
      const now = await sharp(shot).greyscale().raw().toBuffer();
      if (was) {
        let d = 0;
        for (let i = 0; i < now.length; i++) d += Math.abs(now[i] - was[i]);
        d /= now.length;
        const [name, top, h] = [...parts].reverse().find((p) => y >= p[1] - height * 0.5) ?? parts[0];
        if (d < LEAST) dull.push(`${name}: ${Math.round(y - top)} px in, of ${h - height} (${d.toFixed(2)})`);
      }
      was = now;
    }
    console.log(`${width}x${height}: ${Math.ceil((end - height) / STEP)} nudges of ${STEP} px, ${dull.length} that did next to nothing${dull.length ? `\n  ${dull.join("\n  ")}` : ""}`);
  } finally {
    await close();
    srv.kill();
  }
  process.exit(dull.length ? 1 : 0);
})();
