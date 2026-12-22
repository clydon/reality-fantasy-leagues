/* eslint-disable @typescript-eslint/no-require-imports */
// Dev-only: phone shots of the hub and its design lab (docs/design-round/hub-r2-*.md; src/new/dev/home-lab/), for a world brought up by
// hub-round-world.js. Each frame is the first phone view (<view>.png, and <view>-667.png on a short phone with --short) and the whole
// page (<view>-whole.png). Views:
//   today      Home as it is             d1, d2, d3   a direction (The week, Who's where, What happened)
//   premiere, lit, lineup   round 3's three stagings
//
//   BASE=http://localhost:3033 node scripts/dev-test/hub-round-shots.js --views=today,d1,d2,d3 [--who=alex] [--short]
//        [--tap=<css>:<name>]   after each view's frames, tap that and shoot what opens (<view>-<name>.png), then Back (<view>-<name>-back.png)
//        [--out=.ui-atlas/hub-r2/shots] [--words]   --words prints each view's text (a spoiler and copy read) and its overlaps
//
// The browser's clock is the world's (.ui-atlas/ti/clock.json). Frames go to <out>/<scene>-<who>/. Reads only: it never taps anything
// that writes. zt people only; frames show real show pictures, so they stay in .ui-atlas (ignored) and are never committed.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const CLOCK = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
const WHO = arg("who", "alex");
const OUT = path.join(arg("out", path.join(".ui-atlas", "hub-r2", "shots")), `${WORLD.scene}-${WHO}`);
const url = (v) => (v === "today" ? "/home" : `/home/lab?d=${/^d\d$/.test(v) ? v.slice(1) : v}`);

/** Words over words: leaf texts whose boxes cross, on screen and not one inside the other. */
const overlaps = () => {
  const xs = [...document.querySelectorAll("body *")]
    .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }))
    .map((e) => {
      const r = document.createRange();
      r.selectNodeContents(e);
      const b = r.getBoundingClientRect();
      return { e, t: e.textContent.trim().slice(0, 40), x: b.left, y: b.top, r: b.right, b: b.bottom };
    })
    .filter((x) => x.r - x.x > 2 && x.b - x.y > 2);
  const out = [];
  for (let i = 0; i < xs.length; i++)
    for (let j = i + 1; j < xs.length; j++) {
      const a = xs[i], c = xs[j];
      if (a.e.contains(c.e) || c.e.contains(a.e)) continue;
      if (Math.min(a.r, c.r) - Math.max(a.x, c.x) > 3 && Math.min(a.b, c.b) - Math.max(a.y, c.y) > 4) out.push(`${a.t} × ${c.t}`);
    }
  // Anything cut off, and anything past the phone's edge.
  const cut = [...document.querySelectorAll("body *")].filter((e) => e.childElementCount === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === "hidden" && e.clientWidth > 4).map((e) => `cut: ${e.textContent.trim().slice(0, 40)}`);
  if (document.documentElement.scrollWidth > innerWidth + 1) cut.push(`sideways: ${document.documentElement.scrollWidth}`);
  return [...out, ...cut];
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page, errors, close } = await open({ user: `zt_nd_${WHO}`, pass: "zt-pass-12345", width: 390, height: 844, motion: arg("motion", "on"), keep: true });
  // Only the date is moved: Playwright's fixed clock stops the browser's own opacity animations too.
  await page.addInitScript((off) => {
    const Real = Date;
    const D = function (...a) {
      return new.target ? Reflect.construct(Real, a.length ? a : [Real.now() + off], new.target) : new Real(Real.now() + off).toString();
    };
    D.prototype = Real.prototype;
    Object.assign(D, { now: () => Real.now() + off, parse: Real.parse, UTC: Real.UTC });
    window.Date = D;
  }, Date.parse(CLOCK.at) + 5_000 - Date.now());
  const ready = async (v) => {
    if (v !== "today") await page.waitForFunction(() => document.documentElement.dataset.labReady === "yes", null, { timeout: 90_000 });
    else await page.locator("[data-hub]").waitFor({ timeout: 90_000 });
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
    await page.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => ((i.onload = i.onerror = r), setTimeout(r, 6000))))));
    await page.waitForTimeout(v === "today" ? 5000 : 900);
  };
  try {
    for (const v of arg("views", "today,d1,d2,d3").split(",")) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(BASE + url(v), { waitUntil: "load", timeout: 180_000 });
      await ready(v);
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: path.join(OUT, `${v}.png`) });
      if (args.includes("--short")) {
        await page.setViewportSize({ width: 390, height: 667 });
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(OUT, `${v}-667.png`) });
      }
      for (const t of args.filter((a) => a.startsWith("--tap="))) {
        const [sel, name] = t.slice(6).split("::");
        await page.setViewportSize({ width: 390, height: 844 });
        const el = page.locator(sel).first();
        if (!(await el.count())) continue;
        await el.scrollIntoViewIfNeeded();
        await el.click();
        await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
        await page.waitForTimeout(3500);
        await page.screenshot({ path: path.join(OUT, `${v}-${name}.png`) });
        await page.goBack({ timeout: 20_000 }).catch(() => {});
        await page.waitForTimeout(2500);
        await page.screenshot({ path: path.join(OUT, `${v}-${name}-back.png`) });
        await page.goto(BASE + url(v), { waitUntil: "load" });
        await ready(v);
      }
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: 390, height: Math.min(h, 7000) });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, `${v}-whole.png`) });
      const found = await page.evaluate(overlaps);
      console.log(`[hub-shots] ${WORLD.scene} ${WHO} ${v}: ${h}px${found.length ? `; ${found.length} to look at: ${found.slice(0, 8).join(" | ")}` : ""}`);
      if (args.includes("--words")) console.log(await page.evaluate(() => (document.querySelector("[data-lab-direction], [data-hub]") ?? document.body).innerText.replace(/\n+/g, " / ")));
    }
    if (errors.length) console.log(`[hub-shots] errors: ${[...new Set(errors)].slice(0, 5).join(" || ").slice(0, 900)}`);
  } finally {
    await close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
