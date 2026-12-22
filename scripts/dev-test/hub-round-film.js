/* eslint-disable @typescript-eslint/no-require-imports */
// Dev-only: the hub lab's round 3 in motion (docs/design-round/hub-r3-*.md; src/new/dev/home-lab/r3/), filmed off the page's own frames
// (Chrome's screencast at 2x, each frame at its real time) for a world hub-round-world.js brought up (r3a, r3g). Clips:
//   open   the page opening with something changed since last time    done   the due act tapped, the next thing taking its place
//   ask    a friend's move, asked about in two taps                   into   into a show and back (the tune-in's art, the same place)
//   live   my team's game, a recorded play a second (r3g)             scroll the page from top to foot
//
//   BASE=http://localhost:3033 node scripts/dev-test/hub-round-film.js --views=premiere,lit,lineup --clips=open,ask [--who=alex]
//        [--out=.ui-atlas/hub-r3/film]
//   python scripts/dev-test/hub-round-film.py .ui-atlas/hub-r3/film [--width=390] [--fps=24]     the frames into looping .webp files
//
// Each clip is a folder of jpegs and times.json. It taps only the lab's own stand-ins, which write nothing. zt people only; the clips
// show real show pictures, so they stay in .ui-atlas (ignored) and are never committed.
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;

const OUT = arg("out", path.join(".ui-atlas", "hub-r3", "film"));
const CLOCK = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));

(async () => {
  const { page, close } = await open({ user: `zt_nd_${arg("who", "alex")}`, pass: "zt-pass-12345", motion: "on", keep: true });
  // The page's date moved to the world's, and only that: Playwright's fixed clock also stops the browser's own animations (opacity).
  await page.addInitScript((off) => {
    const Real = Date;
    const D = function (...a) {
      return new.target ? Reflect.construct(Real, a.length ? a : [Real.now() + off], new.target) : new Real(Real.now() + off).toString();
    };
    D.prototype = Real.prototype;
    Object.assign(D, { now: () => Real.now() + off, parse: Real.parse, UTC: Real.UTC });
    window.Date = D;
  }, Date.parse(CLOCK.at) + 5000 - Date.now());
  const cdp = await page.context().newCDPSession(page);
  let frames = null;
  // When the page itself is up, for a clip that starts before it (an opening): the loop starts there.
  let began = null;
  cdp.on("Page.screencastFrame", (f) => {
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
    if (frames) frames.push({ t: f.metadata.timestamp, data: f.data });
  });
  const roll = async (name, act) => {
    const dir = path.join(OUT, name);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    frames = [];
    began = null;
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
    await act();
    await cdp.send("Page.stopScreencast");
    const got = frames;
    frames = null;
    got.forEach((f, i) => fs.writeFileSync(path.join(dir, `${String(i).padStart(4, "0")}.jpg`), Buffer.from(f.data, "base64")));
    fs.writeFileSync(path.join(dir, "times.json"), JSON.stringify({ start: began, times: got.map((f) => f.t) }));
    console.log(`[film] ${name}: ${got.length} frames, ${(got.at(-1)?.t - got[0]?.t || 0).toFixed(1)} s`);
  };
  const load = async (v, q = "") => {
    await page.goto(`${BASE}/home/lab?d=${v}${q}`, { waitUntil: "load", timeout: 120000 });
    await page.waitForFunction(() => document.documentElement.dataset.labReady === "yes", null, { timeout: 90000 });
  };
  const stage = "[data-r3]";
  try {
    for (const v of arg("views", "premiere,lit,lineup").split(",")) {
      for (const c of arg("clips", "open").split(",")) {
        const name = `${v}-${c}`;
        if (c === "open") {
          // Warm the reads and pictures once, then open it as a phone that has them would.
          await load(v);
          await page.waitForTimeout(1500);
          await page.goto("about:blank");
          await roll(name, async () => {
            await page.goto(`${BASE}/home/lab?d=${v}&news=1`, { waitUntil: "commit" });
            await page.waitForFunction(() => document.querySelector("[data-r3]"), null, { polling: "raf", timeout: 60000 });
            began = Date.now() / 1000 - 0.12;
            await page.waitForTimeout(3400);
          });
        } else {
          await load(v, c === "live" ? "&every=1500" : "");
          await page.locator(stage).waitFor();
          await page.waitForTimeout(1600);
          if (c === "done") await roll(name, async () => (await page.waitForTimeout(500), await page.locator("[data-r3-act]").first().click(), await page.waitForTimeout(2600)));
          if (c === "live") await roll(name, () => page.waitForTimeout(12000));
          if (c === "ask") {
            const life = page.locator("[data-r3-life]").first();
            await life.scrollIntoViewIfNeeded();
            await page.evaluate(() => scrollBy(0, 160));
            await page.waitForTimeout(400);
            await roll(name, async () => {
              await page.waitForTimeout(700);
              await page.locator("[data-r3-ask]").first().click();
              await page.waitForTimeout(1300);
              await page.locator("[data-r3-send]").first().click();
              await page.waitForTimeout(1500);
            });
          }
          if (c === "scroll")
            await roll(name, async () => {
              await page.waitForTimeout(500);
              await page.evaluate(async () => {
                const end = document.documentElement.scrollHeight - innerHeight, t0 = performance.now(), ms = 4200;
                await new Promise((done) => {
                  const step = (t) => {
                    const p = Math.min(1, (t - t0) / ms);
                    scrollTo(0, end * (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2));
                    if (p < 1) requestAnimationFrame(step);
                    else done();
                  };
                  requestAnimationFrame(step);
                });
              });
              await page.waitForTimeout(500);
            });
          if (c === "into")
            await roll(name, async () => {
              await page.waitForTimeout(500);
              await page.locator("[data-r3] a[href*='/show/']").first().click();
              await page.waitForTimeout(5200);
              await page.goBack();
              await page.waitForTimeout(2600);
            });
        }
      }
    }
  } finally {
    await close();
  }
})().catch((e) => (console.error(e), process.exit(1)));
