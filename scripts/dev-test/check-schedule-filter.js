/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only check of the Schedule's filter funnel (the user, 2026-12-07: "Scores hidden and the filter pills take up a lot of vertical
// space"): the filter chips fold behind a funnel, at the end of the Scores · Standings · Playoffs row, whether scores are held or not (2026-12-26).
//   folded    that row carries the funnel; no chips until it's tapped; nothing wider than the screen
//   open      a tap opens the chips (aria-expanded); Your teams narrows the list; the funnel wears a dot while a filter's on
//   kept      folded again with Your teams on, the dot stays; the next week keeps the filter and the fold
//   tapped    a second tap folds them again
// Shots (--out, else the temp folder) at --width: folded, open, filtered, filtered-folded.
//
//   node scripts/dev-test/check-schedule-filter.js [--width=390] [--out=<dir>] [--keep]
//
// Needs the dev server (BASE) running this checkout; a local database. Rows: sport-week-world's (football/zt-week) and
// new-fixture's couch, brought up and taken down (--keep leaves them). Never run beside another check on new-fixture's couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const world = require("./sport-week-world");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "check-schedule-filter"));
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-schedule-filter runs against a local database only");

let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 300)})` : ""}`);
  if (!ok) failed++;
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  await world.cleanup(pool);
  await fixture.up(pool);
  const w = await world.up(pool, fixture);
  let b;
  try {
    const shoot = (p, name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, headers: w.headers });
    const p = b.page;
    await p.goto(`${BASE}/league/${world.FB}/schedule`, { waitUntil: "load" });
    await p.locator("[data-scores-day] [data-game-card], [data-scores-yours] [data-game-card]").first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1200);
    const toggle = p.locator("[data-filter-toggle]");
    const chips = p.locator("[data-schedule-filter]");
    const ids = () => p.locator("[data-scores-day] [data-game-card], [data-scores-yours] [data-game-card]").evaluateAll((els) => els.map((e) => e.getAttribute("data-game-card")));

    // folded
    check((await p.locator("[data-schedule-views] [data-filter-toggle]").count()) === 1, "folded: the funnel sits at the end of the views' row");
    check((await chips.count()) === 0, "folded: no chips until it's tapped");
    check((await toggle.getAttribute("aria-expanded")) === "false", "folded: aria-expanded false");
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, "folded: nothing wider than the screen", `${wide} px`);
    await shoot(p, "folded");

    // open
    const all = await ids();
    await toggle.click();
    await chips.waitFor({ timeout: 5000 });
    check((await toggle.getAttribute("aria-expanded")) === "true", "open: a tap opens the chips");
    await p.waitForTimeout(400);
    await shoot(p, "open");
    await p.locator('[data-filter="yours"]').click();
    await p.waitForTimeout(400);
    const yours = await ids();
    check(yours.length > 0 && yours.length < all.length, `open: Your teams narrows the list (${yours.length} of ${all.length})`);
    check((await toggle.getAttribute("data-filtered")) !== null, "open: the funnel wears its dot while a filter's on");
    await shoot(p, "filtered");

    // kept
    await toggle.click();
    await p.waitForTimeout(300);
    check((await chips.count()) === 0 && (await toggle.getAttribute("data-filtered")) !== null, "kept: folded with Your teams on, the dot stays");
    check((await ids()).join(",") === yours.join(","), "kept: folding changes no games");
    await shoot(p, "filtered-folded");
    const steps = p.locator("[data-step]");
    const at = await steps.evaluateAll((els) => els.findIndex((e) => e.getAttribute("aria-pressed") === "true"));
    if (at >= 0 && at + 1 < (await steps.count())) {
      await steps.nth(at + 1).click();
      await p.waitForTimeout(1500);
      const t = p.locator("[data-filter-toggle]");
      const still = (await t.count()) === 0 || ((await t.getAttribute("data-filtered")) !== null && (await t.getAttribute("aria-expanded")) === "false");
      check(still, "kept: the next week keeps the filter and the fold");
      await steps.nth(at).click();
      await p.waitForTimeout(1500);
    }

    // tapped
    await toggle.click();
    await chips.waitFor({ timeout: 5000 });
    await toggle.click();
    await p.waitForTimeout(300);
    check((await chips.count()) === 0, "tapped: a second tap folds them again");
    check(b.errors.length === 0, `no page errors${b.errors.length ? `: ${b.errors.slice(0, 3).join(" | ")}` : ""}`);
  } finally {
    if (b) await b.close().catch(() => {});
    await w.close();
    if (!args.includes("--keep")) {
      await world.cleanup(pool);
      await fixture.down(pool);
    }
    await pool.end();
  }
  console.log(`${failed ? `${failed} failed` : "all passed"} · shots in ${OUT}`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
