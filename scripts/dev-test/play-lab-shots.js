/* eslint-disable @typescript-eslint/no-require-imports */
// Dev-only: Play's lab at 390 (docs/design-round/play-shape.md; src/new/dev/play-lab/): stills and films of its first view and of what-ifs,
// for a world hub-round-world.js brought up and the runs what-if.js and what-if-sport.js wrote.
//
//   BASE=http://localhost:3033 node scripts/dev-test/play-lab-shots.js --views=first,traitors-guillotine,survivor-market,nba-s-cats
//        [--film] [--mid] [--who=alex] [--short] [--out=.ui-atlas/play/shots]
//        [--season=survivor] [--kinds=fantasy,pot|all] [--low] (with --views=wall: each kind on its own, at its season's end)
//   python scripts/dev-test/hub-round-film.py .ui-atlas/play/shots/film [--width=390] [--fps=24]     the films into .webp files
//
// --film: a folder of frames per view (film/<view>), from the season's start to a little after its end; --mid: a still at each beat of
// the run (<view>-<n>.png). It taps nothing that writes. zt people only; frames show real show pictures, so they stay in .ui-atlas.
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = arg("out", path.join(".ui-atlas", "play", "shots"));
const CLOCK = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page, errors, close } = await open({ user: `zt_nd_${arg("who", "alex")}`, pass: "zt-pass-12345", width: 390, height: 844, motion: "on", keep: true });
  // Only the date is moved: Playwright's fixed clock stops the browser's own animations too.
  await page.addInitScript((off) => {
    const Real = Date;
    const D = function (...a) {
      return new.target ? Reflect.construct(Real, a.length ? a : [Real.now() + off], new.target) : new Real(Real.now() + off).toString();
    };
    D.prototype = Real.prototype;
    Object.assign(D, { now: () => Real.now() + off, parse: Real.parse, UTC: Real.UTC });
    window.Date = D;
  }, Date.parse(CLOCK.at) + 5000 - Date.now());
  const url = (v, q = "") => `${BASE}/home/play${v === "first" ? "?a=1" : v === "wall" ? `?wall=${arg("season", "survivor")}${args.includes("--low") ? "&low=1" : ""}` : `?w=${v}`}${q}`;
  const at = "[data-what-if], [data-play-first], [data-wall]";
  const ready = async () => {
    await page.waitForFunction(() => document.documentElement.dataset.labReady === "yes", null, { timeout: 240_000 });
    await page.locator(at).first().waitFor({ timeout: 180_000 });
    await page.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => ((i.onload = i.onerror = r), setTimeout(r, 6000))))));
  };
  const cdp = await page.context().newCDPSession(page);
  let frames = null;
  cdp.on("Page.screencastFrame", (f) => {
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
    if (frames) frames.push({ t: f.metadata.timestamp, data: f.data });
  });
  try {
    for (const v of arg("views", "first").split(",")) {
      await page.setViewportSize({ width: 390, height: 844 });
      // Stills are the end of each, as reduced motion has it.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(url(v), { waitUntil: "load", timeout: 180_000 });
      await ready();
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(OUT, `${v}.png`) });
      await page.screenshot({ path: path.join(OUT, `${v}-whole.png`), fullPage: true });
      if (v === "wall" && arg("kinds", "")) {
        const want = arg("kinds", "").split(",");
        for (const s of await page.locator("[data-kind]").all()) {
          const id = await s.getAttribute("data-kind");
          if (want[0] !== "all" && !want.includes(id)) continue;
          await s.scrollIntoViewIfNeeded();
          await page.evaluate((k) => Promise.all([...document.querySelectorAll(`[data-kind="${k}"] img`)].filter((i) => !i.complete).map((i) => new Promise((r) => ((i.onload = i.onerror = r), setTimeout(r, 6000))))), id);
          await page.waitForTimeout(350);
          await s.screenshot({ path: path.join(OUT, `${arg("season", "survivor")}-${id}.png`) });
        }
      }
      if (args.includes("--short")) {
        await page.setViewportSize({ width: 390, height: 667 });
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(OUT, `${v}-667.png`) });
        await page.setViewportSize({ width: 390, height: 844 });
      }
      await page.emulateMedia({ reducedMotion: "no-preference" });
      if (args.includes("--mid")) {
        await page.goto(url(v), { waitUntil: "commit" });
        await page.locator(at).first().waitFor({ timeout: 180_000 });
        for (let n = 1; n <= 8; n++) {
          const more = await page.waitForFunction((k) => { const d = document.querySelector("[data-what-if]")?.dataset; return !d || d.done !== undefined ? "end" : Number(d.at) >= k; }, n, { polling: "raf", timeout: 60_000 }).then((h) => h.jsonValue());
          if (more === "end") break;
          await page.waitForTimeout(240);
          await page.screenshot({ path: path.join(OUT, `${v}-${n}.png`) });
        }
      }
      if (args.includes("--film")) {
        const dir = path.join(OUT, "film", v);
        fs.rmSync(dir, { recursive: true, force: true });
        fs.mkdirSync(dir, { recursive: true });
        await page.goto("about:blank");
        frames = [];
        await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
        await page.goto(url(v), { waitUntil: "commit" });
        await page.waitForFunction((s) => document.querySelector(s), at, { polling: "raf", timeout: 180_000 });
        const began = Date.now() / 1000 + 0.15;
        // Games: down to the first what-if, let it play, then the next one swiped in. The wall: down it.
        const glide = (sel, prop, to, ms) =>
          page.evaluate(
            ([sel, prop, to, ms]) =>
              new Promise((done) => {
                const el = sel ? document.querySelector(sel) : document.scrollingElement, from = el[prop], t0 = performance.now();
                if (sel) el.style.scrollSnapType = "none";
                const step = (t) => {
                  const p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
                  el[prop] = from + (to - from) * e;
                  if (p < 1) requestAnimationFrame(step);
                  else {
                    if (sel) el.style.scrollSnapType = "";
                    done();
                  }
                };
                requestAnimationFrame(step);
              }),
            [sel, prop, to, ms]
          );
        if (v === "first") {
          await page.waitForTimeout(1300);
          await glide(null, "scrollTop", 376, 900);
          await page.waitForTimeout(6600);
          await glide("[data-reel]", "scrollLeft", 364, 600);
          await page.waitForTimeout(5600);
          await glide(null, "scrollTop", 1900, 2600);
          await page.waitForTimeout(900);
        } else if (v === "wall") {
          await page.waitForTimeout(700);
          await glide(null, "scrollTop", 6200, 9000);
        } else await page.waitForTimeout(Number(arg("secs", 9)) * 1000);
        await cdp.send("Page.stopScreencast");
        const got = frames;
        frames = null;
        got.forEach((f, i) => fs.writeFileSync(path.join(dir, `${String(i).padStart(4, "0")}.jpg`), Buffer.from(f.data, "base64")));
        fs.writeFileSync(path.join(dir, "times.json"), JSON.stringify({ start: began, times: got.map((f) => f.t) }));
        console.log(`[film] ${v}: ${got.length} frames`);
      }
      console.log(`[play] ${v}: ${await page.evaluate(() => document.documentElement.scrollHeight)}px${(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) ? ", wider than the phone" : ""}`);
    }
    if (errors?.length) console.log("[play] errors:", [...new Set(errors.map((e) => String(e).slice(0, 200)))].slice(0, 4).join("\n"));
  } finally {
    await close();
  }
})().catch((e) => (console.error(e), process.exit(1)));
