/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: what a salary cap game's screens show today, for the "before" half of the drawing (docs/design-round/salary-cap-spec.md). Needs the league
// `cap-world.js up` makes. --here draws this checkout's own source (page-here.js: no build, no dev server) on that copy; without it, BASE:
//
//   node scripts/dev-test/cap-today.js --here --db=restore_<name> [--port=3179] ...
//   BASE=http://localhost:<port> node scripts/dev-test/cap-today.js [--out=<dir>] [--width=390] [--height=844] [--only=games,page,mine,standings,castaway,start,reveal]
//
// Each screen's first view as <name>.png and the whole of it as <name>-whole.png. `reveal` says the next episode's been seen, and moves the fixture's own mark:
// `down` and `up` again before a second one.
const fs = require("fs");
const path = require("path");
const HERE = process.argv.includes("--here");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
if (HERE) require("dotenv").config({ path: ".env.local", quiet: true });
if (HERE) process.env.BASE = `http://127.0.0.1:${arg("port", "3179")}`;
const { open, BASE } = require("./browser");
const KEPT = path.join(__dirname, "..", "..", ".ui-atlas", "money-lab");
const w = JSON.parse(fs.readFileSync(path.join(KEPT, "up.json"), "utf8"));
const OUT = arg("out", path.join(KEPT, "today"));
const only = arg("only").split(",").filter(Boolean);
const top = '[role="dialog"]:not([aria-hidden="true"])';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const here = HERE ? await require("./page-here").serve({ port: Number(arg("port", "3179")), db: arg("db") }) : null;
  const { page, quiet, errors, close } = await open({ width: Number(arg("width", "390")), height: Number(arg("height", "844")) });
  const show = `/show/${w.seasonId}`;
  const game = `${show}/game/${w.league}`;
  const shot = async (n) => {
    await page.screenshot({ path: path.join(OUT, `${n}.png`) });
    await page.screenshot({ path: path.join(OUT, `${n}-whole.png`), fullPage: true });
    console.log(`${n}: ${(await page.evaluate(() => (([...document.querySelectorAll('[role="dialog"]')].at(-1)) ?? document.body).innerText)).replace(/\s+/g, " ").slice(0, 600)}`);
  };
  const go = async (url) => {
    await page.goto(`${BASE}${url}`, { waitUntil: "load", timeout: 180000 });
    await quiet(900, 40000);
    await page.waitForTimeout(1500);
  };
  /** The first of them that's there and can be seen, tapped. */
  const tap = async (...sels) => {
    for (const s of sels) {
      const l = page.locator(s).first();
      if ((await l.count()) && (await l.isVisible())) return await l.click(), await page.waitForTimeout(1500), s;
    }
    return null;
  };
  const SHOTS = {
    games: () => go(`${show}/games`).then(() => shot("games")),
    page: () => go(game).then(() => shot("page")),
    mine: () => go(`${game}?tab=team`).then(() => shot("mine")),
    standings: () => go(`${game}?tab=standings`).then(() => shot("standings")),
    castaway: () => go(`${game}?tab=cast`).then(() => shot("castaway")),
    start: async () => {
      await go(`${show}/games`);
      console.log("start by", await tap("[data-start-game]", "[data-games-start]", "button:has-text('Start a game')", "a:has-text('Start a game')"));
      await shot("start-wall");
      console.log("budget by", await tap("[data-kind='cap']", "button:has-text('On a budget')", "a:has-text('On a budget')", "button:has-text('Salary cap')"));
      await shot("start-cap");
    },
    reveal: async () => {
      await go(`${show}/tonight`);
      console.log("in by", await tap("[data-start-seen]", "[data-ask-yes]", "[data-seen-it-yes]", "[data-progress-pace]", "[data-progress-reveal]", "[data-start-alt]"));
      await shot("reveal-00");
      console.log("then", await tap("[data-pace-reveal-anyway]", "[data-step-guard-yes]", "[data-watched-yes]", "[data-reveal-yes]"));
      await page.locator(`${top} [data-beat]`).first().waitFor({ timeout: 90000 }).catch(() => console.log("no reveal came up"));
      let was = "";
      for (let k = 1; k < 30; k++) {
        await page.waitForTimeout(1800);
        const words = await page.locator(top).last().innerText({ timeout: 800 }).catch(() => "");
        if (!words || words === was) break;
        was = words;
        await shot(`reveal-${String(k).padStart(2, "0")}`);
        const box = await page.locator(`${top} [data-stage]`).first().boundingBox().catch(() => null);
        if (!box) break;
        await page.mouse.click(box.x + box.width * 0.7, box.y + 8);
      }
    },
  };
  try {
    const at = w.cookie.indexOf("=");
    await page.context().addCookies([{ name: w.cookie.slice(0, at), value: w.cookie.slice(at + 1), url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
    for (const [n, f] of Object.entries(SHOTS)) if (!only.length || only.includes(n)) await f().catch((e) => console.log(`${n} FAILED ${String(e.message).slice(0, 300)}`));
    if (errors.length) console.log("page errors:", [...new Set(errors)].slice(0, 5).join(" / ").slice(0, 600));
  } finally {
    await close();
    await here?.close?.();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
