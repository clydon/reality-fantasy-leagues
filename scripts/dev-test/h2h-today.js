/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: what a head to head league's screens show today, at 390, for the "before" half of the drawing (docs/design-round/h2h-spec.md). Needs the league
// that `h2h-world.js up` makes and a server on that database:
//
//   BASE=http://localhost:<port> node scripts/dev-test/h2h-today.js [--out=<dir>] [--width=390] [--height=844] [--only=games,tonight,page,matchup,standings,person] [--reveal]
//
// Each screen's first view as <name>.png and the whole of it as <name>-whole.png. --reveal goes on to say the next episode's been seen: the reveal, slide by slide
// (reveal-01.png on), then the page and its tab after. That moves the fixture's own mark, so `down` and `up` again before a second --reveal.
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const KEPT = path.join(__dirname, "..", "..", ".ui-atlas", "h2h-lab");
const w = JSON.parse(fs.readFileSync(path.join(KEPT, "world.json"), "utf8"));
const OUT = arg("out", path.join(KEPT, "today"));
const only = arg("only").split(",").filter(Boolean);
const top = '[role="dialog"]:not([aria-hidden="true"])';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page, quiet, errors, close } = await open({ width: Number(arg("width", "390")), height: Number(arg("height", "844")) });
  try {
    const [name, value] = [w.cookie.slice(0, w.cookie.indexOf("=")), w.cookie.slice(w.cookie.indexOf("=") + 1)];
    await page.context().addCookies([{ name, value, url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
    const show = `/show/${w.seasonId}`;
    const game = `${show}/game/${w.league}`;
    const shot = async (n) => {
      await page.screenshot({ path: path.join(OUT, `${n}.png`) });
      await page.screenshot({ path: path.join(OUT, `${n}-whole.png`), fullPage: true });
      console.log(`${n}: ${(await page.evaluate(() => ([...document.querySelectorAll('[role="dialog"]')].map((d) => d.innerText).filter((t) => t.trim()).at(-1) ?? document.body.innerText))).replace(/\s+/g, " ").slice(0, 700)}`);
    };
    const at = async (n, url) => {
      if (only.length && !only.includes(n)) return;
      await page.goto(`${BASE}${url}`, { waitUntil: "load", timeout: 180000 });
      await quiet(900, 40000);
      // (Past the first paint's grey: the page's own words.)
      await page.waitForFunction(() => /Episode 6|Fantasy league/i.test(document.body.innerText), null, { timeout: 60000 }).catch(() => console.log(`${n}: nothing came`));
      await page.waitForTimeout(3000);
      await shot(n);
    };
    await at("games", `${show}/games`);
    await at("tonight", `${show}/tonight`);
    await at("page", game);
    await at("matchup", `${game}?tab=matchup`);
    await at("standings", `${game}?tab=standings`);
    if (!only.length || only.includes("person")) {
      await page.goto(`${BASE}${game}?tab=standings`, { waitUntil: "load", timeout: 180000 });
      await quiet(900, 40000);
      await page.locator('[role="tabpanel"] button').filter({ hasText: "Kim" }).first().click();
      await page.waitForTimeout(2500);
      await shot("person");
    }
    if (process.argv.includes("--reveal")) {
      await page.goto(`${BASE}${game}`, { waitUntil: "load", timeout: 180000 });
      await page.getByText("I’ve seen it").first().waitFor({ timeout: 60000 });
      await page.waitForTimeout(1500);
      await page.getByText("I’ve seen it").first().click();
      await page.waitForTimeout(1500);
      const tap = async (...sels) => {
        for (const s of sels) {
          const l = page.locator(s).first();
          if ((await l.count()) && (await l.isVisible())) return await l.click(), await page.waitForTimeout(900), s;
        }
        return null;
      };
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
      only.length = 0;
      await at("page-after", game);
      await at("matchup-after", `${game}?tab=matchup`);
      await at("standings-after", `${game}?tab=standings`);
    }
    if (errors.length) console.log("page errors:", [...new Set(errors)].slice(0, 5).join(" / ").slice(0, 600));
  } finally {
    await close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
