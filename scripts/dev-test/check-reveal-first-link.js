// Dev-only check for BACKLOG 66: Your moves' "Reveal Episode N first" on a game's own page (/show/<season>/game/<league>, the
// moves drawn in place: dock.tsx MovesInPlace) opens the reveal. It opened it in place, which only the show's tabs mount, so the
// address changed and nothing showed; now it's a link to paths.reveal, as the started gate's Yes is. On new-fixture.js: sam is
// behind (seen 3, results through 5), so his Weekly Lineup and Survival Pool wait on revealing Episode 4.
//   - the pool's page shows Reveal Episode 4 first, its button a link to /show/<season>/tonight?page=reveal&ep=4, and tapping it
//     lands there with the reveal showing ("Last time on"), at --width;
//   - the lineup's page (its Episode 4 lineup locked, so no Reveal first) has the page's own "Ep 4 and 5 are out · Reveal Ep 4",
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
    s = await open({ user: fixture.username("sam"), pass: fixture.PASSWORD, width, height: 844 });
    for (const [key, sel, what] of [
      ["pool", '[data-reveal-first="4"]', "Reveal Episode 4 first"],
      ["lineup", "[data-behind-alert] [data-week-reveal]", "Ep 5 is out · Reveal Ep 5"],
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
      if (key === "pool") check((await btn.getAttribute("href")) === `/show/${sid}/tonight?page=reveal&ep=4`, `${key}: its button is a link to the reveal`, await btn.getAttribute("href"));
      const n = key === "pool" ? 4 : Number(((await btn.innerText()).match(/Ep (\d+)/) || [])[1]);
      if (key === "lineup") check(n === 5, "lineup: its button reveals Ep 5 (the pool's tap revealed 4)", await btn.innerText());
      await btn.click();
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
