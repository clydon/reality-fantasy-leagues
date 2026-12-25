// Dev-only: what the guests lab's busiest screens ask of a slow phone (docs/PLAN-guests.md, "What it costs"): frames a second and the longest gap between two,
// with this PC's processor held to a sixth, over the seconds a floor opens or the glasses turn. No database.
//   BASE=http://localhost:3024 node scripts/dev-test/guests-lab-draws.js [--slow=6] [--still]   --still: with less motion asked for, a picture of each instead
const path = require("path");
const { open } = require("./browser");
const slow = Number((process.argv.find((a) => a.startsWith("--slow=")) ?? "=6").split("=")[1]);
const still = process.argv.includes("--still");
const SCREENS = [
  ["trivia, 12 people", "f=quiz&n=12&play=1", 4500, 5000],
  ["trivia, 61 people", "f=quiz&n=61&play=1", 4500, 5000],
  ["trivia, 100 people", "f=quiz&n=100&play=1", 4500, 5000],
  ["the glasses turning over", "f=g-reel&n=4&play=1", 5200, 4000],
  ["the glasses, nothing happening", "f=g-mid&n=4", 1000, 3000],
];
(async () => {
  for (const [name, q, from, ms] of SCREENS) {
    const { page, BASE, close } = await open({});
    if (still) await page.emulateMedia({ reducedMotion: "reduce" });
    else await page.addInitScript(() => (window.__filmStep = 900));
    await page.goto(`${BASE}/welcome/guests-lab?${q}`);
    await page.waitForSelector("[data-ready]", { state: "attached" });
    await page.waitForTimeout(1500);
    await page.reload();
    await page.waitForSelector(/f=g-/.test(q) ? "[data-show-ready]" : "[data-ready]", { state: "attached" });
    if (still) {
      await page.waitForTimeout(from + 3200);
      await page.screenshot({ path: path.join(__dirname, "../../.ui-atlas/hourglass", `still-${name.replace(/\W+/g, "-")}.png`) });
      await close();
      continue;
    }
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
    await page.waitForTimeout(from);
    const got = await page.evaluate((ms) => new Promise((done) => { const t0 = performance.now(); let last = t0; const gaps = []; const f = (t) => { gaps.push(t - last); last = t; if (t - t0 < ms) requestAnimationFrame(f); else done(gaps.slice(1)); }; requestAnimationFrame(f); }), ms);
    got.sort((a, b) => a - b);
    console.log(`${name.padEnd(32)} ${Math.round((1000 * got.length) / got.reduce((a, b) => a + b, 0))} a second, longest gap ${Math.round(got.at(-1))} ms, one in twenty over ${Math.round(got[Math.floor(got.length * 0.95)])} ms`);
    await close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
