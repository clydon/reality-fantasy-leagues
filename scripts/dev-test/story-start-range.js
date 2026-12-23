// Start a game's range (docs/design-round/start-range-shape.md): every kind there is, a game's facts on its card and what it could become, shot at a phone's
// size as one person walks them, on a show partway through and on a sport's game still to come. A step for drive.js (the browser it keeps open), so a look
// again after a change takes a minute:
//
//   BASE=http://localhost:<port> START_FRONT=1 node scripts/dev-test/drive.js serve --db=restore_<name> --shots=<dir> [--height=667]      (left running)
//   node scripts/dev-test/story-start-range.js --who=<username> --show=<season id> [--sport=basketball/nba/<espn game id>] [--ways=a,b,c] [--at=3947] [--tag=-667]
//
// It makes no game: it opens, looks and changes the one on the card. Files: <shots>/<way>-<frame><tag>.png. Prints words cut, small targets and page errors.
"use strict";
const { spawnSync } = require("child_process");
const path = require("path");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const TAG = arg("tag");
let HEIGHT = "";
const step = (js) => {
  const r = spawnSync(process.execPath, [path.join(__dirname, "drive.js"), "do", `--at=${arg("at", "3947")}`], { input: js, encoding: "utf8" });
  const out = r.stdout
    .split("\n")
    .filter((l) => l.trim() && !/image\.tmdb\.org|ERR_FAILED/.test(l))
    .join("\n");
  if (out) console.log(out);
  if (r.status) process.exitCode = 1;
};
const HELP = `
const scroll = async (sel, by = 0) => { await page.evaluate(([s, by]) => { const f = document.querySelector("[data-range-front]"), r = f.closest(".overflow-y-auto"), e = s ? document.querySelector(s) : null; r.scrollTop = e ? r.scrollTop + e.getBoundingClientRect().top - r.getBoundingClientRect().top + by : by; }, [sel, by]); await page.waitForTimeout(450); };
const press = async (sel) => { await page.locator(sel).first().click(); await page.waitForTimeout(850); };
const cut = () => page.evaluate(() => [...document.querySelectorAll("[data-range-front] b, [data-range-front] span, [data-range-front] p, [data-range-front] h3")].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => "cut: " + e.innerText));
const open = async (way) => {
  await page.evaluate((w) => localStorage.setItem("gys_range", w), way);
  for (let i = 0; i < 6 && !(await page.locator("[data-gallery]").count()); i++) { await page.locator("button").filter({ hasText: /^Start a game/ }).first().click().catch(() => {}); await page.waitForTimeout(2500); }
  await page.waitForSelector("[data-range-front]", { timeout: 60000 }); await page.waitForTimeout(1300);
};
const tag = ${JSON.stringify(TAG)};
`;
if (arg("height")) HEIGHT = `await page.setViewportSize({ width: 390, height: ${Number(arg("height"))} });`;
step(`return await as(${JSON.stringify(arg("who"))})`);
for (const w of arg("ways", "a,b,c").split(",")) {
  const show = {
    a: `await shot("a-first" + tag); out.push(...await cut());
        await press('[data-range-group="team"]'); await press('[data-range-kind="fantasy"]'); await shot("a-team" + tag);
        await press('[data-range-fact="compete"]'); await press('[data-range-choice="matchups"]'); await scroll("[data-range-facts]", -190); await shot("a-open" + tag);
        await press('[data-range-fact="compete"]'); await scroll("[data-range-turns]", -260); await press('[data-range-turn="captain"]'); await page.waitForTimeout(${9000}); await shot("a-turn" + tag);`,
    b: `await shot("b-first" + tag); out.push(...await cut()); await scroll('[aria-labelledby="range-each"]'); await shot("b-more" + tag);
        await press('[data-range-kind="guillotine"]'); await page.waitForTimeout(600); await shot("b-kind" + tag);`,
    c: `await shot("c-first" + tag); out.push(...await cut()); await press('[data-range-word="compete"]'); await shot("c-open" + tag); await press('[data-range-word="compete"]');
        await press('[data-range-group="team"]'); await press('[data-range-kind="cap"]'); await scroll(null, 0); await shot("c-team" + tag);`,
  }[w];
  step(`${HELP}${HEIGHT} const out = []; await go("/show/${arg("show")}/games", 1500); await open("${w}"); ${show} return out.join("\\n");`);
  if (arg("sport")) {
    const [s, l, e] = arg("sport").split("/");
    step(`${HELP}${HEIGHT} const out = []; await go("/league/${s}/${l}/game/${e}", 3500);
      await page.evaluate((w) => localStorage.setItem("gys_range", w), "${w}");
      await page.getByRole("button", { name: /more ways to play/i }).first().click(); await page.waitForTimeout(1200);
      await page.getByRole("button", { name: /start a game on this one/i }).first().click();
      await page.waitForSelector('[data-ready="sport-winner"]', { timeout: 90000 }); await page.waitForTimeout(3500); await shot("${w}-sport" + tag); out.push(...await cut()); return out.join("\\n");`);
  }
}
