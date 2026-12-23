/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Two things about the front page's scroll, both the user's (2026-12-23). No swipe does nothing: it's walked a thumb's nudge at a time (120 px), and one that
// changes nothing as it's made is a place where somebody would think they'd come to the end. And nothing stays between two states: stopped every 60 px and
// left half a second, no mark or card is cut by the screen's side, no two tags or names are up at once, and no show's ground is half over another's.
//
//   node scripts/front/swipes.js [--size=390x844] [--step=120] [--least=0.3]        (the page built: scripts/front/build.js yours; it's served here)
//
// `least`: how different two have to be, the mean of every pixel's difference out of 255. Exits 1 with each place that isn't, by part and how far into it.
const { spawn } = require("child_process");
const path = require("path");
const sharp = require("sharp");
const { open } = require("../dev-test/browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [width, height] = arg("size", "390x844").split("x").map(Number);
const [STEP, LEAST] = [Number(arg("step", 120)), Number(arg("least", 0.3))];

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, "build.js"), "none", "--serve=3033"], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((r) => srv.stdout.once("data", r));
  const { page, close, errors } = await open({ width, height });
  const [dull, halfway] = [[], []];
  try {
    await page.goto("http://localhost:3033/yours/");
    await page.waitForTimeout(3500);
    await page.addStyleTag({ content: ".y-steps,.y-next,.y-bar,.k-top{visibility:hidden!important}.y-lane>div,.lift{animation:none!important}" });
    if (errors.length) throw new Error(`the page has an error of its own: ${errors[0]}`);
    const parts = await page.evaluate(() => [...document.querySelectorAll("[data-part]")].filter((e) => !e.hidden).map((e) => [e.dataset.part, e.getBoundingClientRect().top + scrollY, e.offsetHeight]));
    const cdp = await page.context().newCDPSession(page);
    const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const look = async () => sharp(Buffer.from((await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 80, clip: { x: 0, y: await page.evaluate(() => scrollY), width, height, scale: 0.4 } })).data, "base64")).greyscale().raw().toBuffer();
    const where = (y) => {
      const [name, top, h] = [...parts].reverse().find((p) => y >= p[1] - height * 0.5) ?? parts[0];
      return `${name}: ${Math.round(y - top)} px in, of ${h - height}`;
    };
    for (let y = height; y < end; y += 60) {
      await page.evaluate((y) => scrollTo(0, y), y);
      await page.waitForTimeout(620);
      const said = await page.evaluate(() => {
        const up = (e) => {
          const [b, s] = [e.getBoundingClientRect(), getComputedStyle(e)];
          return b.width && b.bottom > 80 && b.top < innerHeight - 90 && s.visibility !== "hidden" && Number(s.opacity) > 0.06 ? b : null;
        };
        const all = (q) => [...document.querySelectorAll(q)].filter((e) => !e.closest(".far")).map((e) => [e, up(e)]).filter(([, b]) => b);
        // A match that another's come in over isn't seen.
        const fields = [...document.querySelectorAll(".m-field")];
        const under = (e) => {
          const f = fields.indexOf(e.closest(".m-field"));
          return f >= 0 && fields.slice(f + 1).some((x) => Math.abs(x.querySelector(".m-half").getBoundingClientRect().left) < 20);
        };
        const out = [];
        for (const [e, b] of all(".m-mark, .y-scores li, .c-now > div, .g-pet")) if (b.right > 6 && b.left < innerWidth - 6 && (b.left < -3 || b.right > innerWidth + 14) && !under(e)) out.push(`${e.className || e.tagName} is cut`);
        for (const [q, what] of [[".m-tag", "tags"], [".y-kinds > div", "games' names"], [".c-now > div", "shows' names"]]) if (all(q).length > 1) out.push(`${all(q).length} ${what}`);
        if ([...document.querySelectorAll(".world")].some((w) => w.style.clipPath && w.style.display !== "none")) out.push(`a ground half over another`);
        return out;
      });
      if (said.length) halfway.push(`${where(y)}: ${said.join(", ")}`);
    }
    for (let y = height; y < end; y += STEP) {
      await page.evaluate((y) => scrollTo(0, y), y);
      await page.waitForTimeout(520);
      const was = await look();
      // As it's made: before it's come to rest again.
      await page.evaluate((y) => scrollTo(0, y), y + STEP);
      await page.waitForTimeout(60);
      const now = await look();
      let d = 0;
      for (let i = 0; i < now.length; i++) d += Math.abs(now[i] - was[i]);
      d /= now.length;
      if (d < LEAST) dull.push(`${where(y)} (${d.toFixed(2)})`);
    }
    console.log(`${width}x${height}: stopped every 60 px, ${halfway.length} left halfway${halfway.length ? `\n  ${halfway.join("\n  ")}` : ""}`);
    console.log(`${width}x${height}: ${Math.ceil((end - height) / STEP)} nudges of ${STEP} px, ${dull.length} that did next to nothing${dull.length ? `\n  ${dull.join("\n  ")}` : ""}`);
  } finally {
    await close();
    srv.kill();
  }
  process.exit(dull.length || halfway.length ? 1 : 0);
})();
