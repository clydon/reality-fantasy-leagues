/* eslint-disable @typescript-eslint/no-require-imports */
// Dev-only: the hub lab's slow filmstrip (docs/DESIGN-PROCESS.md, "A slow filmstrip"): the page opened on a phone that kept nothing, the
// home read answered at once and every other read held (--hold=15000 ms), shot at 0.5, 1, 4 and 10 s and once it's all in. Nothing in an
// earlier frame may go or change its meaning later.
//   BASE=http://localhost:3033 node scripts/dev-test/hub-round-slow.js [--d=4] [--who=alex] [--hold=15000] [--home=0]
// --home: how long the home read itself is held (production's is under a second). Needs hub-round-world.js up. Reads only.
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
(async () => {
  const CLOCK = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
  const out = path.join(".ui-atlas", "hub-r2", "shots", "slow");
  fs.mkdirSync(out, { recursive: true });
  const { page, close } = await open({ user: `zt_nd_${arg("who", "alex")}`, pass: "zt-pass-12345", motion: "off", keep: true });
  await page.clock.setFixedTime(Date.parse(CLOCK.at) + 5000);
  const hold = Number(arg("hold", "15000"));
  const homeHold = Number(arg("home", "0"));
  await page.goto(`${BASE}/home/lab?d=${arg("d", "4")}`, { waitUntil: "load" });
  await page.waitForTimeout(3000);
  await page.evaluate(() => localStorage.clear());
  await page.route(/\/api\/(seasons|couches|screen|sports|listings|me)/, async (route) => {
    await new Promise((r) => setTimeout(r, /\/api\/me\/home/.test(route.request().url()) ? homeHold : hold));
    await route.continue().catch(() => {});
  });
  await page.reload({ waitUntil: "commit" });
  await page.waitForSelector("[data-lab]", { timeout: 60000 });
  const t0 = Date.now();
  for (const t of [500, 1000, 4000, 10000]) {
    await page.waitForTimeout(Math.max(0, t0 + t - Date.now()));
    await page.screenshot({ path: path.join(out, `${t}.png`) });
  }
  await page.waitForFunction(() => document.documentElement.dataset.labReady === "yes", null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(out, "in.png") });
  await close();
  console.log(`[hub-slow] ${out}`);
})().catch((e) => (console.error(e), process.exit(1)));
