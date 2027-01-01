/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: what the reveal and the betting sheet show today, for the "before" half of the drawing (docs/design-round/reveal-and-bets-spec.md). Needs the ten
// games `reveal-world.js up` leaves, and a server on that database:
//
//   BASE=http://localhost:<port> node scripts/dev-test/reveal-today.js --out=<dir, outside the repo> [--width=390] [--height=844] [--only=reveal,bets] [--pick=Devin]
//
// The reveal, a picture a slide (reveal-01.png on, each said in words), and its end (reveal-end.png). A pick it asks for is left for later, or is --pick's, which
// makes that move (so `up` again after one). Then the next episode's bets: the page, and somebody picked with the bet ready to place. It isn't placed.
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const KEPT = path.join(__dirname, "..", "..", ".ui-atlas", "reveal-lab");
const w = JSON.parse(fs.readFileSync(path.join(KEPT, "up.json"), "utf8"));
const OUT = arg("out", path.join(KEPT, "today"));
const only = arg("only", "reveal,bets").split(",");
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page, quiet, errors, close } = await open({ width: Number(arg("width", "390")), height: Number(arg("height", "844")) });
  const words = (sel) => page.locator(sel).last().innerText({ timeout: 3000 }).then((t) => t.replace(/\s+/g, " ").slice(0, 420)).catch(() => "");
  const shot = async (n, sel = "body") => {
    await page.screenshot({ path: path.join(OUT, `${n}.png`) });
    console.log(`${n}: ${await words(sel)}`);
  };
  try {
    const at = w.cookie.indexOf("=");
    await page.context().addCookies([{ name: w.cookie.slice(0, at), value: w.cookie.slice(at + 1), url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
    if (only.includes("reveal")) {
      await page.goto(`${BASE}/show/${w.seasonId}/tonight?page=reveal&ep=${w.through}`, { waitUntil: "load", timeout: 180000 });
      await page.locator("[data-beat]").first().waitFor({ timeout: 120000 });
      await quiet(900, 40000);
      let was = "";
      for (let k = 1; k < 40; k++) {
        await page.waitForTimeout(1900);
        const now = await words("[data-stage]");
        if (!now || now === was) {
          const later = page.locator("[data-pick-later]").filter({ visible: true }).first();
          if (!(await later.count())) break;
          if (arg("pick")) {
            await page.locator(`[data-pick-beat] button:has-text("${arg("pick")}")`).first().click();
            await page.waitForTimeout(2500);
            await page.locator('button:text-is("Done")').filter({ visible: true }).first().click({ timeout: 5000 });
          } else await later.click();
          continue;
        }
        was = now;
        await shot(`reveal-${String(k).padStart(2, "0")}`, "[data-stage]");
        const box = await page.locator("[data-stage]").first().boundingBox();
        if (!box) break;
        await page.mouse.click(box.x + box.width * 0.7, box.y + 8);
      }
    }
    if (only.includes("reveal")) await shot("reveal-end");
    if (only.includes("bets")) {
      await page.goto(`${BASE}/show/${w.seasonId}/game/${w.games.bank}`, { waitUntil: "load", timeout: 180000 });
      await quiet(900, 40000);
      await page.waitForTimeout(2500);
      await shot("bets-page");
      const tap = async (...sels) => {
        for (const s of sels) {
          const l = page.locator(s).filter({ visible: true }).first();
          if (await l.count()) return await l.click(), await page.waitForTimeout(1300), s;
        }
        return console.log("none of", sels.join(" | ")), null;
      };
      await tap('button:has-text("Place your bets")');
      await shot("bets-1");
      await tap('button[aria-pressed]:has-text("Mike")', 'button:has-text("Mike")');
      await shot("bets-2");
    }
    if (errors.length) console.log("page errors:", [...new Set(errors)].slice(0, 5).join(" / ").slice(0, 600));
  } finally {
    await close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
