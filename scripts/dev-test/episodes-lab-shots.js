// Dev-only: phone shots of a show's Episodes tab as it is and of its design lab (the Episodes round, 2026-12-21:
// docs/design-round/episodes-*.md, src/new/dev/episodes-lab/), for a world brought up by episodes-lab-world.js. A shot is an address and
// the taps that lead to it, in SHOTS; each is <name>.png (the phone's first view, or what a sheet shows) and, with `whole`, the page
// scrolled through (<name>-whole.png).
//
//   BASE=http://localhost:3032 node scripts/dev-test/episodes-lab-shots.js --set=before [--only=a-ep6,b-ep6] [--who=alex]
//        [--world=.ui-atlas/ti/world.json] [--out=.ui-atlas/episodes/shots] [--height=844]
//
// The browser's clock is the world's (.ui-atlas/ti/clock.json, fake-clock.cjs). Needs the world up and the app at BASE. Reads only: the
// lab's fixes are kept in the page, never sent. zt people only (zt_nd_<who>); the frames show real show pictures, so they stay in
// .ui-atlas (ignored).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "ti", "world.json")), "utf8"));
const H = Number(arg("height", "844"));
const SETS = require("./episodes-lab-sets");
const SHOTS = SETS[arg("set", "before")];
const only = arg("only", null)?.split(",");
const OUT = path.join(arg("out", path.join(".ui-atlas", "episodes", "shots")), WORLD.stage + (H === 844 ? "" : `-${H}`) + (arg("who", null) ? `-${arg("who")}` : ""));
const settle = (p, ms = 900) => p.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {}).then(() => p.waitForTimeout(ms));

(async () => {
  if (!SHOTS) throw new Error(`--set is one of ${Object.keys(SETS).join(", ")}`);
  fs.mkdirSync(OUT, { recursive: true });
  const { page, close } = await open({ user: `zt_nd_${arg("who", "alex")}`, pass: "zt-pass-12345", width: 390, height: H, motion: "reduce", keep: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const clock = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
  await page.clock.setFixedTime(Date.parse(clock.at) + (Date.now() - clock.set));
  try {
    for (const s of SHOTS) {
      if (only && !only.includes(s.name)) continue;
      if (s.stage && ![].concat(s.stage).includes(WORLD.stage)) continue;
      try {
        await page.setViewportSize({ width: 390, height: H });
        await page.goto(BASE + s.at(`/show/${WORLD.seasonId}`), { waitUntil: "load" });
        await settle(page, 1800);
        for (const step of s.steps ?? []) {
          if (typeof step === "function") await step(page);
          else if (step.type != null) await page.locator(step.in).first().fill(step.type);
          else await page.locator(step).first().click({ timeout: 6000 });
          await page.waitForTimeout(700);
        }
        await settle(page, 300);
        if (s.scrollTo) await page.locator(s.scrollTo).first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 60));
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(OUT, `${s.name}.png`) });
        if (s.whole) {
          await page.addStyleTag({ content: ".nd-tabbar{display:none!important}" });
          const h = await page.evaluate((sel) => (sel ? document.querySelector(sel).scrollHeight + 60 : document.documentElement.scrollHeight), s.whole === true ? null : s.whole);
          await page.setViewportSize({ width: 390, height: Math.min(h, 6000) });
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
