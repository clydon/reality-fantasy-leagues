// Dev-only: one show's Tonight and Games as a release has them, for a story's "before" (docs/PLAN-tonight-a2.md part 5): the server at BASE
// running that release's src, the world up as for tonight-a2-film.js. First views at 390x844 and 390x667, then each whole page. Reads
// only; zt people; the frames carry real show pictures, so they stay in .ui-atlas.
//
//   BASE=http://localhost:3031 node scripts/dev-test/tonight-before-shots.js --name=after [--who=casey] [--games] --out=.ui-atlas/ti/before
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
(async () => {
  const W = JSON.parse(fs.readFileSync(".ui-atlas/ti/world.json", "utf8"));
  const C = JSON.parse(fs.readFileSync(".ui-atlas/ti/clock.json", "utf8"));
  const out = path.resolve(arg("out", ".ui-atlas/ti/before"));
  fs.mkdirSync(out, { recursive: true });
  const b = await open({ user: `zt_nd_${arg("who", "alex")}`, pass: "zt-pass-12345", keep: true, motion: "off" });
  await b.page.clock.setSystemTime(Date.parse(C.at) + (Date.now() - C.set));
  for (const tab of process.argv.includes("--games") ? ["tonight", "games"] : ["tonight"])
    for (const h of [667, 844]) {
      await b.page.setViewportSize({ width: 390, height: h });
      await b.page.goto(`${BASE}/show/${W.seasonId}/${tab}`, { waitUntil: "domcontentloaded" });
      await b.page.locator("main [data-loaded]").first().waitFor({ timeout: 60000 }).catch(() => {});
      await b.page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await b.page.waitForTimeout(2500);
      const name = `${arg("name", "x")}${tab === "games" ? "-games" : ""}`;
      await b.page.screenshot({ path: path.join(out, `${name}-first${h === 844 ? "" : "-667"}.png`) });
      if (h !== 844) continue;
      const full = await b.page.evaluate(() => {
        document.querySelectorAll("nav").forEach((n) => getComputedStyle(n).position === "fixed" && (n.style.display = "none"));
        const bar = document.querySelector(".nd-showbar");
        if (bar) bar.style.minHeight = `${bar.offsetHeight}px`;
        return document.documentElement.scrollHeight;
      });
      await b.page.setViewportSize({ width: 390, height: Math.min(full, 12000) });
      await b.page.waitForTimeout(900);
      await b.page.screenshot({ path: path.join(out, `${name}-whole.png`) });
    }
  await b.close();
  console.log(`[before] ${arg("name", "x")}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
