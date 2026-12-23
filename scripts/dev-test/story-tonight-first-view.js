// Dev-only: the settled frames of the Tonight first-view round (the Tonight critique of 2026-12-18; docs/DESIGN-PROCESS.md's screenshot
// story), at --width (390), for a world already up: pace-night-fixture.js's (casey, every game at their own pace; --world=pace) or
// night-fixture.js's (jordan, an airing show; --world=night: bring it up with `night-fixture.js up --phase=...` first). Writes to --out:
//   tonight.png         Tonight's first phone view, settled
//   tonight.full.png    the whole page
//   tap.png             the screen 1.5 s after the Reveal is tapped (the own-pace Reveal: [data-progress-pace]; the airing one:
//                       [data-progress-reveal], else the start card's or Seen it's): an ask, or the reveal itself
//   yes.png             with --yes, after the ask's yes ([data-watched-yes], [data-reveal-yes]): the reveal playing
//   calls.json          the reveal writes the tap made (POST /catchup and /reveal), each with its body and status
//   episodes.png        with --episodes, the first hidden episode's page on Episodes, then episodes-tap.png: its Reveal tapped (the ask)
// Writes through the real routes as the world's viewer when it taps (a reveal moves their mark: bring the world up again after).
//
//   node scripts/dev-test/story-tonight-first-view.js --world=pace --out=.ui-atlas/stories/tonight-first-view/after/pace [--yes] [--no-tap]
// Touches only the zt_nd_ couch's rows the fixtures made; never a real account.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const arg = (k) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || null;
const world = arg("world") || "pace";
const out = arg("out");
const width = Number(arg("width") || 390);
if (!out) throw new Error("--out=<dir> required");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("runs against a local database only");

(async () => {
  const pool = new Pool({ connectionString: DB });
  const viewer = world === "night" ? "jordan" : "casey";
  const { rows } = await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'zt-nd-survivor' LIMIT 1");
  await pool.end();
  if (!rows[0]) throw new Error("no zt-nd world up: bring up pace-night-fixture.js or night-fixture.js first");
  const S = `/show/${rows[0].id}`;
  fs.mkdirSync(out, { recursive: true });
  const b = await open({ user: fixture.username(viewer), pass: fixture.PASSWORD, width, motion: "off" });
  const calls = [];
  b.page.on("request", (r) => {
    if (r.method() === "POST" && /\/(catchup|reveal)(\?|$)/.test(new URL(r.url()).pathname)) calls.push({ url: new URL(r.url()).pathname, body: r.postData() });
  });
  b.page.on("response", (r) => {
    const c = calls.find((x) => !x.status && r.url().endsWith(x.url));
    if (c && r.request().method() === "POST") c.status = r.status();
  });
  try {
    await b.page.goto(b.BASE + `${S}/tonight`, { waitUntil: "load" });
    await b.page.waitForSelector("[data-progress]", { timeout: 60000 });
    await b.page.waitForTimeout(3500);
    await b.page.screenshot({ path: path.join(out, "tonight.png") });
    await b.page.screenshot({ path: path.join(out, "tonight.full.png"), fullPage: true });
    if (!args.includes("--no-tap")) {
      const tap = b.page.locator("[data-progress-pace], [data-progress-reveal], [data-seen-it-yes], [data-start-seen]").first();
      await tap.click();
      await b.page.waitForTimeout(1500);
      await b.page.screenshot({ path: path.join(out, "tap.png") });
      if (args.includes("--yes")) {
        await b.page.locator("[data-watched-yes], [data-reveal-yes]").first().click();
        await b.page.waitForTimeout(2500);
        await b.page.screenshot({ path: path.join(out, "yes.png") });
      }
    }
    if (args.includes("--episodes")) {
      await b.page.goto(b.BASE + `${S}/episodes`, { waitUntil: "load" });
      await b.page.locator('[data-strip-ep][aria-label*="not revealed"]').first().click({ timeout: 60000 });
      await b.page.waitForSelector('[data-not-seen="hidden"]', { timeout: 60000 });
      await b.page.waitForTimeout(2500);
      await b.page.screenshot({ path: path.join(out, "episodes.png") });
      await b.page.locator("[data-reveal-plate]").first().click();
      await b.page.waitForTimeout(1500);
      await b.page.screenshot({ path: path.join(out, "episodes-tap.png") });
    }
    fs.writeFileSync(path.join(out, "calls.json"), JSON.stringify(calls, null, 1));
    console.log(`${out}: ${calls.length} reveal write(s)`, calls.map((c) => `${c.url} ${c.status}`).join(", "));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
