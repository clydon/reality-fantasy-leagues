// Dev-only: phone shots of a show's Episodes tab (episodes-tab-sets.js; docs/PLAN-episodes-tab.md) and of Castaways' Stats
// (every-stat-sets.js; docs/PLAN-every-stat.md), for a world brought up by episodes-lab-world.js. A shot is an address and the taps that
// lead to it, in SHOTS; each is <name>.png (the phone's first view, or what a sheet shows) and, with `whole`, the page scrolled through
// (<name>-whole.png). (The two were drawn in a lab first: src/new/dev/episodes-lab, in git until 2026-12-23.)
//
//   BASE=http://localhost:3032 node scripts/dev-test/episodes-lab-shots.js --set=pages|fix|fix-other|around|open|next|real|real-other|doors
//        [--only=ep6,ep8] [--who=alex] [--world=.ui-atlas/ti/world.json] [--out=.ui-atlas/episodes-tab] [--width=390] [--height=844] [--slow]
//        [--clock=.ui-atlas/ti/clock.json] [--as=zt_dr_] (whose people: a world written by draft-fixture.js --world=)
//
// Each frame's overlapping words are listed (overlaps.js). --slow: the slow filmstrip instead (docs/DESIGN-PROCESS.md): the set's first
// shot loaded with every read held 12 s, its screen at 1, 4 and 10 s and loaded (slow-<s>.png).
//
// The browser's clock is the world's (.ui-atlas/ti/clock.json, fake-clock.cjs). Needs the world up and the app at BASE. zt people only
// (zt_nd_<who>); the frames show real show pictures, so they stay in .ui-atlas (ignored).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const read = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "ti", "world.json")), "utf8"));
const WORLD = { stage: "world", ...read, ...read.live };
const H = Number(arg("height", "844"));
const W = Number(arg("width", "390"));
const SETS = { ...require("./episodes-tab-sets"), ...require("./every-stat-sets"), ...require("./looks-show-sets") };
const SHOTS = SETS[arg("set", "pages")];
const only = arg("only", null)?.split(",");
const OUT = path.join(arg("out", path.join(".ui-atlas", "episodes-tab")), WORLD.stage + (W === 390 ? "" : `-${W}`) + (H === 844 ? "" : `-${H}`) + (arg("who", null) ? `-${arg("who")}` : ""));
const settle = (p, ms = 900) => p.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {}).then(() => p.waitForTimeout(ms));

(async () => {
  if (!SHOTS) throw new Error(`--set is one of ${Object.keys(SETS).join(", ")}`);
  fs.mkdirSync(OUT, { recursive: true });
  const { page, close } = await open({ user: `${arg("as", "zt_nd_")}${arg("who", "alex")}`, pass: "zt-pass-12345", width: W, height: H, motion: "reduce", keep: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const clock = JSON.parse(fs.readFileSync(arg("clock", path.join(".ui-atlas", "ti", "clock.json")), "utf8"));
  // The date alone moved to the world's (Playwright's clock also holds the frames an animation steps by from the second page on, so the
  // lower third never came in and a fixed chip never left).
  await page.addInitScript((by) => {
    const D = Date;
    window.Date = class extends D {
      constructor(...a) {
        if (a.length) super(...a);
        else super(D.now() + by);
      }
      static now() {
        return D.now() + by;
      }
    };
  }, Date.parse(clock.at) - clock.set);
  try {
    if (args.includes("--slow")) {
      const s = SHOTS.find((x) => !only || only.includes(x.name));
      await page.route(/\/api\/seasons\//, async (r) => {
        await new Promise((ok) => setTimeout(ok, 12000));
        await r.continue().catch(() => {});
      });
      const t0 = Date.now();
      await page.goto(BASE + s.at(`/show/${WORLD.seasonId}`), { waitUntil: "commit" });
      for (const at of [1, 4, 10]) {
        await new Promise((ok) => setTimeout(ok, Math.max(0, t0 + at * 1000 - Date.now())));
        await page.screenshot({ path: path.join(OUT, `slow-${at}.png`) });
      }
      await page.locator("[data-ready], [data-record], [data-not-seen]").first().waitFor({ timeout: 90000 });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(OUT, "slow-loaded.png") });
      return void console.log(`[episodes-shots] slow filmstrip of ${s.name} → ${OUT}`);
    }
    for (const s of SHOTS) {
      if (only && !only.includes(s.name)) continue;
      if (s.stage && ![].concat(s.stage).includes(WORLD.stage)) continue;
      try {
        await page.setViewportSize({ width: W, height: H });
        await page.goto(BASE + s.at(`/show/${WORLD.seasonId}`, WORLD), { waitUntil: "load" });
        await settle(page, 1800);
        for (const step of s.steps ?? []) {
          if (typeof step === "function") await step(page);
          else if (step.type != null) await page.locator(step.in).first().fill(step.type);
          else await page.locator(step).first().click({ timeout: 6000 });
          await page.waitForTimeout(700);
        }
        await settle(page, 300);
        if (s.scrollTo) await page.locator(s.scrollTo).first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 90));
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(OUT, `${s.name}.png`) });
        const hits = await overlapsIn(page, H);
        if (hits.length) console.log(`OVERLAP ${s.name}: ${hits.map((h) => h.join(" × ")).join("; ")}`);
        if (s.whole) {
          await page.addStyleTag({ content: ".nd-tabbar{display:none!important}" });
          const h = await page.evaluate((sel) => (sel ? document.querySelector(sel).scrollHeight + 60 : document.documentElement.scrollHeight), s.whole === true ? null : s.whole);
          await page.setViewportSize({ width: W, height: Math.min(h, 6000) });
          await page.waitForTimeout(500);
          await page.screenshot({ path: path.join(OUT, `${s.name}-whole.png`) });
        }
        console.log(`[episodes-shots] ${s.name}`);
      } catch (e) {
        console.log(`[episodes-shots] ${s.name} FAILED: ${e.message.split("\n")[0]}`);
        await page.screenshot({ path: path.join(OUT, `${s.name}-failed.png`) }).catch(() => {});
      }
    }
  } finally {
    await close();
  }
  if (errors.length) console.log(`[episodes-shots] page errors: ${[...new Set(errors)].join(" | ")}`);
  console.log(`[episodes-shots] ${WORLD.stage} → ${OUT}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
