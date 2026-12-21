// Dev-only: phone shots of Tonight and its design lab (the Impeccable-only Tonight pass, 2026-12-21: src/new/dev/tonight-lab/), for a
// world brought up by game-types-world.js. Each frame is the first phone view (<name>.png) and the page scrolled through
// (<name>-whole.png). Views:
//   today      the show's Tonight as it is            games-today  the Games tab as it is
//   lab-A..D   a direction's Tonight (the lab route)  games-A..D   that direction's Games tab (the lab's ?tab=games)
//
//   BASE=http://localhost:3032 node scripts/dev-test/tonight-lab-shots.js --stage=pre --views=today,lab-A,lab-B
//        [--world=.ui-atlas/ti/world.json] [--who=alex] [--out=.ui-atlas/ti/shots] [--width=390]
//
// The browser's clock is the world's (.ui-atlas/ti/clock.json, fake-clock.cjs: the stage's real moment, running on from when it was
// set), and the session's cookies are kept without an expiry (browser.js keep), since the server signs them on its moved clock.
// Needs the world up and the app at BASE. Reads only: it never taps anything that writes. zt people only (zt_nd_<who>); the frames
// show real show pictures, so they stay in .ui-atlas (ignored) and are never committed.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "ti", "world.json")), "utf8"));
const STAGE = arg("stage", WORLD.state);
const WHO = arg("who", "alex");
const W = Number(arg("width", "390"));
const OUT = path.join(arg("out", path.join(".ui-atlas", "ti", "shots")), STAGE);
const VIEWS = arg("views", "today,games-today,lab-A,lab-B,lab-C,lab-D").split(",");
const show = `/show/${WORLD.seasonId}`;

const url = (v) => {
  if (v === "today") return show;
  if (v === "games-today") return `${show}/games`;
  const [kind, d] = v.split("-");
  return `${show}/tonight-lab?d=${d}${kind === "games" ? "&tab=games" : ""}`;
};

const settle = (p, ms = 1500) => p.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {}).then(() => p.waitForTimeout(ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page, close } = await open({ user: `zt_nd_${WHO}`, pass: "zt-pass-12345", width: W, height: 844, motion: "off", keep: true });
  const clock = (() => {
    try {
      return JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
    } catch {
      return null;
    }
  })();
  if (clock?.at) await page.clock.setFixedTime(Date.parse(clock.at) + (Date.now() - clock.set));
  const done = [];
  try {
    for (const v of VIEWS) {
      await page.goto(BASE + url(v), { waitUntil: "load" });
      await page.locator("main, [data-lab]").first().waitFor({ timeout: 15000 }).catch(() => {});
      await settle(page, 2500);
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `${v}.png`) });
      // The whole page without the fixed tab bar (a full-page shot draws it where the first view ended, over the page). The window
      // grows to the page's height and is shot as it is: a full-page capture re-lays the page out, and a sideways rail (the recap
      // pager) snaps back to another card on the way.
      await page.addStyleTag({ content: ".nd-tabbar{display:none!important}" });
      const rails = await page.evaluate(() => [...document.querySelectorAll("[data-recap-pager] > div")].map((el) => el.scrollLeft));
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: W, height: h });
      await page.waitForTimeout(400);
      await page.evaluate((xs) => [...document.querySelectorAll("[data-recap-pager] > div")].forEach((el, i) => (el.scrollLeft = xs[i] ?? el.scrollLeft)), rails);
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `${v}-whole.png`) });
      await page.setViewportSize({ width: W, height: 844 });
      done.push(`${v} (${h}px)`);
    }
  } finally {
    await close();
  }
  console.log(`[lab-shots] ${STAGE}: ${done.join(", ")} → ${OUT}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
