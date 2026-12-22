/* eslint-disable @typescript-eslint/no-require-imports */
// Dev-only: the picture in each game's card on a show's Games tab (src/new/show/card-picture.tsx; docs/design-round/card-picture-shape.md)
// at 390, and the step it plays once after a reveal, for a world that's up: hub-round-world.js's (a couch with a game or three), or
// game-types-world.js's (every kind of game at once: `--pairwise --pools --predict`), whichever wrote --world.
//
//   BASE=http://localhost:3033 node scripts/dev-test/card-picture-shots.js [--world=.ui-atlas/ti/world.json] [--season=survivor] [--who=alex]
//        [--open] [--step] [--check] [--light] [--width=390] [--all] [--only=W1,W4+W5,W6] [--out=.ui-atlas/play/cards]
//
//   (none)    the tab whole, as it stands, and each card alone
//   --open    each card again, opened
//   --step    each card that has a picture: before the step, the step at each beat, and its end; it asserts the step plays once, that a
//             second visit shows the end, and that a tap on an opened card's picture ends it
//   --check   the asserts of --step without its frames
//   --all     the folded games too
//   --only=W1,W4+W5,W6 the couch with only those of game-types-world's games, a run for each set (two or three are few enough that
//             each card has its whole picture); every one again after
// It taps nothing that writes. zt people only; frames show real pictures, so they stay in .ui-atlas.
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const has = (k) => args.includes(`--${k}`);
const { open, BASE } = require("./browser");
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = arg("out", path.join(".ui-atlas", "play", "cards"));
const world = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "ti", "world.json")), "utf8"));
const seasonId = world.seasonId ?? world.seasons?.[arg("season", "survivor")];
const CLOCK = path.join(".ui-atlas", "ti", "clock.json");
let bad = 0;
const ok = (yes, what) => (console.log(`${yes ? "ok  " : "FAIL"} ${what}`), yes || bad++);

const main = async (OUT) => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page, errors, close } = await open({ user: `zt_nd_${arg("who", "alex")}`, pass: "zt-pass-12345", width: Number(arg("width", 390)), height: 844, motion: "on", keep: true });
  if (world.at && fs.existsSync(CLOCK)) {
    const at = Date.parse(JSON.parse(fs.readFileSync(CLOCK, "utf8")).at);
    await page.addInitScript((off) => {
      const Real = Date;
      const D = function (...a) {
        return new.target ? Reflect.construct(Real, a.length ? a : [Real.now() + off], new.target) : new Real(Real.now() + off).toString();
      };
      D.prototype = Real.prototype;
      Object.assign(D, { now: () => Real.now() + off, parse: Real.parse, UTC: Real.UTC });
      window.Date = D;
    }, at + 5000 - Date.now());
  }
  // Every card's beats and steps as they pass, from its first frame: one in the first view has played before a script can ask.
  await page.addInitScript(() => {
    window.__beats = {};
    const look = () => {
      for (const el of document.querySelectorAll("[data-game-card] [data-step-picture]")) {
        const xs = (window.__beats[el.closest("[data-game-card]").dataset.gameCard] ??= []);
        const now = `${el.querySelector("[data-picture]")?.dataset.step} ${el.dataset.stepPicture}`;
        if (xs[xs.length - 1] !== now) xs.push(now);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  // The page the server draws reads the cookie, so it's there before the first load.
  if (has("light")) await page.context().addCookies([{ name: "gys_theme", value: "studio", url: BASE }]);
  const url = `${BASE}/show/${seasonId}/games`;
  const settle = async () => {
    await page.locator("[data-game-card]").first().waitFor({ timeout: 180_000 });
    if (has("all")) await page.locator("[data-games-fold], [data-games-couch-fold]").first().click().catch(() => {});
    await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {});
    await page.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => ((i.onload = i.onerror = r), setTimeout(r, 6000))))));
    await page.waitForTimeout(500);
  };
  const go = async (id) => {
    await page.goto(url, { waitUntil: "load" });
    await page.locator("[data-game-card]").first().waitFor({ timeout: 180_000 });
    if (has("all")) await page.locator("[data-games-fold], [data-games-couch-fold]").first().click().catch(() => {});
    await page.locator(`[data-game-card="${id}"] [data-picture]`).first().waitFor({ timeout: 60_000 });
  };
  const still = async (on) => page.emulateMedia({ reducedMotion: on ? "reduce" : "no-preference" });
  const name = (s) => s.replace(/[^\w]+/g, "-").slice(0, 32);
  try {
    await still(true);
    await page.goto(url, { waitUntil: "load", timeout: 240_000 });
    await settle();
    const cards = await page.locator("[data-game-card]").evaluateAll((els) => els.map((e) => ({ id: e.dataset.gameCard, name: e.querySelector("[data-launch-name]")?.textContent ?? "", picture: e.querySelector("[data-picture]")?.dataset.picture ?? null, h: Math.round(e.getBoundingClientRect().height), old: !!e.querySelector("[data-archived]") }))).then((xs) => xs.filter((x) => !x.old));
    for (const c of cards) console.log(`${c.name.padEnd(24)} ${String(c.h).padStart(4)}px  ${c.picture ?? "-"}`);
    const tag = has("light") ? "-light" : "";
    await page.screenshot({ path: path.join(OUT, `tab${tag}.png`), fullPage: true });
    await page.screenshot({ path: path.join(OUT, `first${tag}.png`) });
    const card = (id) => page.locator(`[data-game-card="${id}"]`);
    if (!has("step") && !has("check")) for (const c of cards) await card(c.id).screenshot({ path: path.join(OUT, `${name(c.name)}${tag}.png`) });
    if (has("open"))
      for (const c of cards) {
        const t = card(c.id).locator("[data-board-toggle]");
        if (!(await t.count())) continue;
        await t.click();
        await page.waitForTimeout(900);
        await card(c.id).screenshot({ path: path.join(OUT, `${name(c.name)}-open${tag}.png`) });
        await t.click();
      }
    if (has("step") || has("check")) {
      const beat = (id) => card(id).locator("[data-step-picture]").first().getAttribute("data-step-picture");
      const step = (id) => card(id).locator("[data-picture]").first().getAttribute("data-step").then(Number);
      await still(false);
      for (const c of cards.filter((x) => x.picture)) {
        await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("gys-night:")).forEach((k) => localStorage.removeItem(k)));
        await go(c.id);
        const shoot = async (k) => has("step") && (await card(c.id).screenshot({ path: path.join(OUT, `${name(c.name)}-step${k}.png`), animations: "allow" }));
        await card(c.id).locator("[data-step-picture]").first().scrollIntoViewIfNeeded();
        await shoot(0);
        for (let k = 1; k <= 12 && (await beat(c.id)) !== "done"; k++) {
          await page.waitForTimeout(130);
          await shoot(k);
        }
        await page.waitForTimeout(600);
        await shoot("-end");
        const ran = await page.evaluate((id) => window.__beats[id], c.id);
        const s1 = await step(c.id);
        ok(ran[0] === `${s1 - 1} before` && ran[ran.length - 1] === `${s1} done`, `${c.name}: plays one step (${ran.join(", ")})`);
        await go(c.id);
        ok((await beat(c.id)) === "done" && (await step(c.id)) === s1, `${c.name}: once`);
      }
    }
    ok(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), "nothing wider than the phone");
    if (errors?.length) console.log("errors:", [...new Set(errors.map((e) => String(e).slice(0, 200)))].slice(0, 4).join("\n"));
  } finally {
    await close();
  }
};
(async () => {
  const sets = arg("only", "").split("+").filter(Boolean).map((x) => x.split(","));
  if (!sets.length) await main(OUT);
  else {
    require("dotenv").config({ path: ".env.local", quiet: true });
    const GT = require("./game-types-world");
    const pool = new (require("pg").Pool)({ connectionString: process.env.AUTH_DATABASE_URL });
    try {
      for (const set of sets) {
        await GT.only(pool, world, set);
        await main(path.join(OUT, set.join("-")));
      }
    } finally {
      await GT.only(pool, world, null);
      await pool.end();
    }
  }
  if (bad) process.exit(1);
})().catch((e) => (console.error(e), process.exit(1)));
