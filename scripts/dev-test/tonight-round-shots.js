// Dev-only: the Tonight round's frames (docs/design-round/tonight-r2-*.md) at phone size, for the world tonight-round-world.js brought
// up. Each view is shot as its first phone view (<view>.png) and whole (<view>-whole.png, the page scrolled through first so anything
// that waits to be seen has drawn), plus shots.json with each frame's first-view words and any words over words.
//   today     the show's Tonight as built today        games-today  the show's Games tab today
//   a b c d   the round's four directions (the mock: /show/<id>/tonight-round?d=)
//   games     the Games tab after the round (?d=games)
//   bd-*      the same views on the Below Deck season (bd-today, bd-a ...)
//
//   BASE=http://localhost:3027 node scripts/dev-test/tonight-round-shots.js --stage=mid [--who=alex,casey] [--views=today,a,b,c,d,games]
//        [--world=.ui-atlas/tonight-round/world.json] [--out=.ui-atlas/stories/tonight-round] [--width=390] [--height=844]
//
// Reads only (it scrolls and never taps). zt people only; the frames hold real show pictures and stay in .ui-atlas (never committed).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");

const arg = (k, d = null) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const WORLD = arg("world", ".ui-atlas/tonight-round/world.json");
const OUT = arg("out", ".ui-atlas/stories/tonight-round");
const W = Number(arg("width", 390));
const H = Number(arg("height", 844));
const world = JSON.parse(fs.readFileSync(WORLD, "utf8"));
const stage = arg("stage", world.stage ?? "mid");
const who = arg("who", "alex").split(",");
const views = arg("views", "today,games-today,a,b,c,d,games").split(",");

function urlOf(view) {
  const bd = view.startsWith("bd-");
  const v = bd ? view.slice(3) : view;
  const season = bd ? world.belowDeck.seasonId : world.seasonId;
  if (v === "today") return `/show/${season}/tonight`;
  if (v === "games-today") return `/show/${season}/games`;
  return `/show/${season}/tonight-round?d=${v}`;
}

/** Wait for the page to settle: no loading placeholder, the fonts in, pictures loaded. */
async function settle(page) {
  await page.waitForFunction(() => !document.querySelector("[data-round-loading],[aria-busy=true]"), null, { timeout: 30000 }).catch(() => {});
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
  await page.waitForTimeout(1200);
}

/** Scroll the whole page a screen at a time (what waits to be seen draws), then back to the top. */
async function scrollThrough(page) {
  await page.evaluate(async (h) => {
    const step = Math.floor(h * 0.8);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 220));
    }
    window.scrollTo(0, 0);
  }, H);
  await page.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; }))));
  await page.waitForTimeout(500);
}

(async () => {
  const log = {};
  for (const w of who) {
    const { page, close } = await open({ user: `zt_nd_${w}`, pass: "zt-pass-12345", width: W, height: H, motion: "off" });
    const dir = path.join(OUT, `${stage}-${w}`);
    fs.mkdirSync(dir, { recursive: true });
    for (const view of views) {
      const t0 = Date.now();
      try {
        await page.goto(process.env.BASE + urlOf(view), { waitUntil: "domcontentloaded" });
        await settle(page);
        await scrollThrough(page);
        await page.screenshot({ path: path.join(dir, `${view}.png`) });
        // The whole page without what's fixed to the screen (the tab bar would paint across its middle); the first view keeps it.
        await page.evaluate(() => document.querySelectorAll("body *").forEach((el) => getComputedStyle(el).position === "fixed" && el.setAttribute("data-shot-hidden", el.style.visibility || "-") && (el.style.visibility = "hidden")));
        await page.screenshot({ path: path.join(dir, `${view}-whole.png`), fullPage: true });
        await page.evaluate(() => document.querySelectorAll("[data-shot-hidden]").forEach((el) => { el.style.visibility = el.getAttribute("data-shot-hidden") === "-" ? "" : el.getAttribute("data-shot-hidden"); el.removeAttribute("data-shot-hidden"); }));
        const words = await page.evaluate((h) => [...document.querySelectorAll("body *")].filter((el) => el.children.length === 0 && el.textContent.trim() && el.getBoundingClientRect().top < h && el.getBoundingClientRect().bottom > 0).map((el) => el.textContent.trim()).join(" · "), H);
        log[`${w}/${view}`] = { words, over: await overlapsIn(page, H), ms: Date.now() - t0 };
      } catch (e) {
        log[`${w}/${view}`] = { error: String(e.message ?? e).slice(0, 300) };
      }
    }
    await close();
    console.log(`[tonight-round-shots] ${stage} ${w}: ${dir}`);
  }
  const file = path.join(OUT, `${stage}-shots.json`);
  const before = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  fs.writeFileSync(file, JSON.stringify({ ...before, ...log }, null, 2));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
