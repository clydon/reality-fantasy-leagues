// Dev-only check for BACKLOG 66: Your moves' "Episode N comes first" (its I've seen it) on a game's own page (/show/<season>/game/<league>, the
// moves drawn in place: dock.tsx MovesInPlace) opens the reveal. It opened it in place, which only the show's tabs mount, so the
// address changed and nothing showed; now its ask's Yes goes to paths.reveal (every Reveal asks first, BACKLOG 524: the ask itself is
// check-reveal-asks.js's), as the started gate's does. On new-fixture.js: sam is behind (seen 3, results through 5), so his Weekly
// Lineup and Survival Pool wait on revealing Episode 4 (the pool's Ep 4 pick held open past its airing, as an episode on now is: since
// the pick ahead, BACKLOG 448, it read Locked and this never showed).
//   - the pool's page shows Episode 4 comes first, and tapping its I've seen it, then Yes, lands on /show/<season>/tonight?page=reveal&ep=4 with
//     the reveal showing ("Last time on"), at --width;
//   - the lineup's page (its Episode 4 lineup locked, so nothing comes first) has the page's own I've seen it, beside Watch Episode 5,
//     which opens the next reveal (Episode 5, once the pool's tap has revealed 4);
//   - no page errors (but the calls lane's /watch/<n>/calls 409s for an episode you're behind on: that lane's, noticed 2026-12-04).
// Screenshots to <outDir>. Brings new-fixture.js up and takes it down (--keep leaves it); touches zt-nd rows only.
//
//   node scripts/dev-test/check-reveal-first-link.js <outDir> [--width=390] [--keep]   (the dev server on BASE)
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-reveal-first-link runs against a local database only");
const out = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-reveal-first-link.js <outDir> [--width=390] [--keep]");
const width = Number((process.argv.find((a) => a.startsWith("--width=")) || "--width=390").split("=")[1]);
const keep = process.argv.includes("--keep");
fs.mkdirSync(out, { recursive: true });
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `  ${detail}`}`);
  if (!ok) failures++;
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  let s = null;
  try {
    const fx = await fixture.up(pool);
    const sid = fx.seasonId;
    const { rows: ps } = await pool.query("SELECT state FROM leagues WHERE id = $1", [fx.leagues.pool]);
    Object.assign(ps[0].state.episodes.find((e) => e.number === 4), { openPastAir: true, lineupsLocked: false });
    await pool.query("UPDATE leagues SET state = $1, updated_at = now() WHERE id = $2", [JSON.stringify(ps[0].state), fx.leagues.pool]);
    s = await open({ user: fixture.username("sam"), pass: fixture.PASSWORD, width, height: 844 });
    for (const [key, sel, what] of [
      ["pool", '[data-reveal-first="4"]', "Episode 4 comes first, with I've seen it"],
      ["lineup", "[data-behind-alert] [data-week-reveal]", "Watch Episode 5, with I've seen it"],
    ]) {
      await s.page.goto(`${BASE}/show/${sid}/game/${fx.leagues[key]}`, { waitUntil: "networkidle" });
      const btn = s.page.locator(sel);
      const shown = await btn.waitFor({ timeout: 30000 }).then(() => true, () => false);
      check(shown, `${key}: the game's page says ${what}`);
      if (!shown) {
        await s.page.screenshot({ path: path.join(out, `${key}-no-reveal-first-${width}.png`), fullPage: true });
        continue;
      }
      await btn.scrollIntoViewIfNeeded();
      await s.page.screenshot({ path: path.join(out, `${key}-reveal-first-${width}.png`) });
      const n = key === "pool" ? 4 : Number(await s.page.locator("[data-behind-alert] [data-watch-next]").getAttribute("data-watch-next"));
      if (key === "lineup") check(n === 5, "lineup: it's about Ep 5 (the pool's tap revealed 4)", n);
      await btn.click();
      // It asks first (BACKLOG 524): Yes, show me.
      await s.page.locator("[data-watched-yes]").first().click({ timeout: 15000 });
      const landed = await s.page.waitForURL((u) => u.pathname.endsWith("/tonight") && u.searchParams.get("page") === "reveal" && u.searchParams.get("ep") === String(n), { timeout: 20000 }).then(() => true, () => false);
      const reveal = await s.page.getByText(/last time on/i).first().waitFor({ timeout: 30000 }).then(() => true, () => false);
      await s.page.waitForTimeout(600);
      await s.page.screenshot({ path: path.join(out, `${key}-reveal-${width}.png`) });
      check(landed && reveal, `${key}: tapping it opens Episode ${n}'s reveal`, s.page.url());
    }
    const errs = s.errors.filter((e) => !/^Failed to load resource: the server responded with a status of 404/.test(e) && !/status of 409 .*\/watch\/\d+\/calls/.test(e));
    check(errs.length === 0, "no page errors", errs.join(" | "));
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    if (s) await s.close().catch(() => {});
    if (!keep) await fixture.down(pool).catch((e) => console.error("down:", e.message));
    await pool.end();
    console.log(failures ? `\n${failures} failed` : "\nall passed");
    process.exit(failures ? 1 : 0);
  }
})();
