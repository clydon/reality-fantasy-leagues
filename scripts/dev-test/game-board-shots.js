// Dev-only: a game's settings page (src/new/manage/settings-page.tsx) shot on real games, as somebody in them, at any size: the page, and each part of it opened. Says what throws, what a part
// has nothing in, and what a look would miss (look-faults.js). The lab's frames of the same page are board-lab.js's; pairs of the two are put side by side with contact-sheet.py.
//
//   BASE=http://localhost:3045 node scripts/dev-test/game-board-shots.js --world=<world.json> [--who=alex] [--games=W1,W3] [--w=412 --h=844] [--parts=all|team,win,out|none] [--whole] [--asked] [--out=<dir>]
//
// `--world`: what a world's `up` wrote: game-types-world.js's (a show's: zt_nd_<who>, its games W1, W3, ...) or sports-cats-world.js's (a sport's: its own people, its games season, roto, h2h).
// `--parts=none`: the page alone. `--whole`: the whole page in one picture, not only the first screen. `--asked`: each part again with its question mark tapped. Reads only: nothing on the page is changed. A browser goes through .session-loop/turn.sh.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const { faults } = require("./look-faults");
const { settingsUrl, settled } = require("./board-page");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const BASE = process.env.BASE || "http://localhost:3000";
const PASS = "zt-pass-12345";

/** A world's games, whichever script made it: { id, seasonId, leagueId, user }. */
function gamesOf(w, who) {
  if (w.leagues) return Object.entries(w.leagues).map(([id, leagueId]) => ({ id, seasonId: w.seasonId, leagueId, user: `zt_nd_${who}` }));
  return Object.entries(w.games).map(([id, g]) => ({ id, seasonId: g.seasonId, leagueId: g.leagueId, user: g.users[who] ?? Object.values(g.users)[0] }));
}

async function main() {
  const world = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/board/world-mid.json"), "utf8"));
  const who = arg("who", world.leagues ? "alex" : "ann");
  const only = arg("games", "").split(",").filter(Boolean);
  const parts = arg("parts", "all");
  const out = path.resolve(arg("out", ".ui-atlas/board/real"));
  fs.mkdirSync(out, { recursive: true });
  const games = gamesOf(world, who).filter((g) => !only.length || only.includes(g.id));
  let bad = 0;
  const wrong = (t) => (bad++, console.log(`  FAIL ${t}`));
  for (const user of [...new Set(games.map((g) => g.user))]) {
    const { page, close } = await open({ user, pass: PASS, width: Number(arg("w", "412")), height: Number(arg("h", "844")) });
    page.on("pageerror", (e) => wrong(`threw: ${String(e.message ?? e).slice(0, 200)}`));
    page.on("console", (m) => m.type() === "error" && !/favicon|404|net::|Failed to load/.test(m.text()) && wrong(`said: ${m.text().slice(0, 240)}`));
    try {
      for (const g of games.filter((x) => x.user === user)) {
        const shot = async (name) => {
          const seen = (await page.evaluate(faults)).filter((f) => !/^off the side/.test(f) || !/^set|page$/.test(name));
          await page.screenshot({ path: path.join(out, `${name}.png`) });
          console.log(`${name}${seen.length ? `: ${seen.slice(0, 5).join(" | ")}` : ""}`);
        };
        await page.goto(BASE + settingsUrl(g), { waitUntil: "load", timeout: 90000 });
        await settled(page);
        await shot(`${g.id}-page`);
        if (process.argv.includes("--whole")) {
          // The page scrolls inside itself: made as tall as it is for one picture, and put back.
          const tall = await page.evaluate(() => document.querySelector("[data-game-settings]").closest('[role="dialog"]').scrollHeight);
          await page.setViewportSize({ width: Number(arg("w", "412")), height: Math.min(4000, tall) });
          await page.waitForTimeout(400);
          await page.screenshot({ path: path.join(out, `${g.id}-whole.png`) });
          await page.setViewportSize({ width: Number(arg("w", "412")), height: Number(arg("h", "844")) });
          await page.waitForTimeout(300);
        }
        // Advanced, open, whole; and each row in it that opens.
        const line = page.locator("[data-game-settings] [data-advanced-line]");
        if (parts === "all" && (await line.count())) {
          await line.click();
          const tall = await page.evaluate(() => document.querySelector("[data-game-settings]").closest('[role="dialog"]').scrollHeight);
          await page.setViewportSize({ width: Number(arg("w", "412")), height: Math.min(4000, tall) });
          for (const row of await page.locator("[data-advanced-row] > button[aria-expanded]").all()) {
            await row.click();
            await page.waitForTimeout(260);
            if (!(await page.locator("[data-advanced-control]").innerText()).trim()) wrong(`${g.id}: a row of Advanced opens on nothing`);
          }
          await page.waitForTimeout(300);
          const seen = (await page.evaluate(faults)).filter((f) => !/^off the side/.test(f));
          await page.locator("[data-advanced]").screenshot({ path: path.join(out, `${g.id}-advanced.png`) });
          console.log(`${g.id}-advanced${seen.length ? `: ${seen.slice(0, 5).join(" | ")}` : ""}`);
          await page.setViewportSize({ width: Number(arg("w", "412")), height: Number(arg("h", "844")) });
          await line.click();
          await page.waitForTimeout(300);
        }
        if (parts === "none") continue;
        const ids = await page.$$eval("[data-game-settings] [data-cell]", (c) => c.map((x) => x.dataset.cell));
        for (const id of ids.filter((x) => parts === "all" || parts.split(",").includes(x))) {
          await page.locator(`[data-game-settings] [data-cell="${id}"]`).first().click();
          const sheet = page.locator("[data-board-sheet]");
          await sheet.waitFor({ timeout: 30000 }).catch(() => wrong(`${g.id} ${id}: didn't open`));
          await page.waitForTimeout(520);
          if (!(await sheet.count())) continue;
          // Something in it: a picture, a control, a name.
          if (!(await sheet.innerText()).trim() && !(await sheet.locator("img, svg").count())) wrong(`${g.id} ${id}: nothing in it`);
          await shot(`${g.id}-${id}`);
          if (process.argv.includes("--asked")) {
            const why = page.locator("[role=dialog] [data-why]").last();
            if (!(await why.count())) wrong(`${g.id} ${id}: no question mark`);
            else {
              await why.click();
              await page.waitForTimeout(300);
              if (!(await sheet.locator("[data-said]").count())) wrong(`${g.id} ${id}: its question mark says nothing`);
              await shot(`${g.id}-${id}-asked`);
            }
          }
          await page.locator("[data-sheet-done]").last().click();
          await sheet.waitFor({ state: "detached", timeout: 8000 }).catch(() => wrong(`${g.id} ${id}: didn't shut`));
        }
      }
    } finally {
      await close();
    }
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exitCode = bad ? 1 : 0;
}

module.exports = { gamesOf };
if (require.main === module) main().catch((e) => (console.error(e), process.exit(1)));
