/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The front page's scroll for whoever goes through it by distance: a wheel, a trackpad, a scrollbar, whatever takes it to a place by itself. (A thumb goes a
// beat at a time instead: walk.js, gestures.js.) The user's two rules (2026-12-23). No nudge does nothing: it's walked a wheel's notch at a time (120 px), and
// one that changes nothing as it's made is a place where somebody would think they'd come to the end. And nothing stays between two states: stopped every 60 px
// and left half a second, no mark or card is cut by the screen's side, no two games or shows are named at once, and no show's ground is half over another's;
// and the page is still where it was put.
//
//   node scripts/front/swipes.js [--size=1280x800] [--step=120] [--least=0.3]        (the page built: scripts/front/build.js yours; it's served here)
//        on a phone's size, a stop is the nearest beat's, and there's no nudge to try: only whether each stands whole
//
// `least`: how different two have to be, the mean of every pixel's difference out of 255. Exits 1 with each place that isn't, by part and how far into it.
const { spawn } = require("child_process");
const path = require("path");
const sharp = require("sharp");
const { open } = require("../dev-test/browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [width, height] = arg("size", "1280x800").split("x").map(Number);
const [STEP, LEAST] = [Number(arg("step", 120)), Number(arg("least", 0.3))];

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, "build.js"), "none", "--serve=3033"], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((r) => srv.stdout.once("data", r));
  const { page, close, errors } = await open({ width, height });
  const [dull, halfway, moved] = [[], [], []];
  try {
    await page.goto("http://localhost:3033/yours/");
    await page.waitForTimeout(3500);
    await page.addStyleTag({ content: ".y-steps,.y-bar,.k-top{visibility:hidden!important}.y-lane>div,.g-lanes>div>div,.lift{animation:none!important}" });
    if (errors.length) throw new Error(`the page has an error of its own: ${errors[0]}`);
    const parts = await page.evaluate(() => [...document.querySelectorAll("[data-part]")].filter((e) => !e.hidden).map((e) => [e.dataset.part, e.getBoundingClientRect().top + scrollY, e.offsetHeight]));
    const cdp = await page.context().newCDPSession(page);
    const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const thumb = await page.evaluate(() => document.documentElement.classList.contains("thumb"));
    const look = async () => sharp(Buffer.from((await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 80, clip: { x: 0, y: await page.evaluate(() => scrollY), width, height, scale: 0.4 } })).data, "base64")).greyscale().raw().toBuffer();
    const where = (y) => {
      const [name, top, h] = [...parts].reverse().find((p) => y >= p[1] - height * 0.5) ?? parts[0];
      return `${name}: ${Math.round(y - top)} px in, of ${h - height}`;
    };
    const see = () => page.evaluate(() => {
      const up = (e) => {
        const [b, s] = [e.getBoundingClientRect(), getComputedStyle(e)];
        return b.width && b.bottom > 80 && b.top < innerHeight - 90 && s.visibility !== "hidden" && Number(s.opacity) > 0.06 ? b : null;
      };
      const all = (q) => [...document.querySelectorAll(q)].filter((e) => !e.closest(".far")).map((e) => [e, up(e)]).filter(([, b]) => b);
      const out = [];
      for (const [e, b] of all(".m-mark, .a-lists li, .c-now > div, .p-pet")) if (b.right > 6 && b.left < innerWidth - 6 && (b.left < -3 || b.right > innerWidth + 14)) out.push(`${e.className || e.tagName} is cut`);
      for (const [q, what] of [[".g-game, .g-count", "games' names"], [".c-now > div", "shows' names"], [".a-lists > ol", "lists"]]) if (all(q).length > 1) out.push(`${all(q).length} ${what}`);
      if ([...document.querySelectorAll(".world")].some((w) => w.style.clipPath && w.style.display !== "none")) out.push(`a ground half over another`);
      return out;
    });
    for (let y = height; y < end; y += 60) {
      await page.evaluate((y) => scrollTo(0, y), y);
      await page.waitForTimeout(620);
      let said = await see();
      // (Shows go by on their own in two of the parts: one caught on its way in is in by the next look.)
      if (said.length) {
        await page.waitForTimeout(700);
        said = await see();
      }
      if (said.length) halfway.push(`${where(y)}: ${said.join(", ")}`);
      const at = await page.evaluate(() => scrollY);
      if (!thumb && Math.abs(at - y) > 1.5) moved.push(`${where(y)}: put at ${y}, and it's at ${Math.round(at)}`);
    }
    for (let y = height; y < end && !thumb; y += STEP) {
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
    const say = (l) => (l.length ? `\n  ${l.join("\n  ")}` : "");
    console.log(`${width}x${height}: stopped every 60 px, ${halfway.length} left halfway${say(halfway)}`);
    if (thumb) return halfway.length;
    console.log(`${width}x${height}: ${moved.length} it wouldn't stay at${say(moved)}`);
    console.log(`${width}x${height}: ${Math.ceil((end - height) / STEP)} nudges of ${STEP} px, ${dull.length} that did next to nothing${say(dull)}`);
    return halfway.length + moved.length + dull.length;
  } finally {
    await close();
    srv.kill();
  }
})()
  .then((wrong) => process.exit(wrong ? 1 : 0))
  .catch((e) => (console.error(e), process.exit(1)));
