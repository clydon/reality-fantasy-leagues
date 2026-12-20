// Dev-only: a person's face in Your profile at phone size (BACKLOG 600, everyone gets a face): Settings' me card, the profile sheet,
// its face picker, a face tried on (the foot: as the couch will see it, Keep mine or Wear it) and a face someone else on the couch
// wears tapped (taken: whose it is). For a design round's before and after; the same run shoots today's sheet on an older commit
// (the views it can't find are said and skipped).
//
//   BASE=http://localhost:3027 node scripts/dev-test/faces-shots.js --label=before|after [--who=alex] [--taken=riley:peep-3]
//        [--views=settings,profile,picker,try,taken] [--out=.ui-atlas/stories/faces] [--width=390]
//
// Needs a world with the zt_nd couch up (game-types-world.js or redesign-map-world.js) and the app at BASE. --taken gives that zt
// person one of the bunch first (user_settings.face; their old choice is put back at the end), so the picker shows it taken. Never
// taps Wear it: nothing of the signed-in person is saved. zt people only; the frames are private (.ui-atlas is ignored).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const LABEL = opt("label", "after");
const WHO = opt("who", "alex");
const TAKEN = opt("taken", "riley:peep-3");
const VIEWS = opt("views", "settings,profile,picker,try,taken").split(",");
const OUT = path.resolve(opt("out", ".ui-atlas/stories/faces"), LABEL, WHO);
const WIDTH = Number(opt("width", "390"));

(async () => {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("faces-shots writes to a local database only");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  fs.mkdirSync(OUT, { recursive: true });
  // Someone else on the couch wears one of the bunch, so the picker has a taken face to show.
  let put = null;
  if (TAKEN) {
    const [who, seed] = TAKEN.split(":");
    const { rows } = await pool.query(`SELECT u.id, s.face FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.username = $1`, [`zt_nd_${who}`]);
    if (rows[0]) {
      put = { id: rows[0].id, was: rows[0].face ?? null };
      await pool.query("INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING", [put.id]);
      await pool.query("UPDATE user_settings SET face = $2 WHERE user_id = $1", [put.id, `openPeeps:${seed}`]);
    }
  }
  const { page, close } = await open({ user: `zt_nd_${WHO}`, pass: "zt-pass-12345", width: WIDTH, height: 844, motion: "off" });
  const shot = async (view) => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, `${view}.png`) });
    console.log(`  ${view}`);
  };
  try {
    await page.goto(`${process.env.BASE || "http://localhost:3000"}/settings`, { waitUntil: "networkidle" });
    await page.locator("[data-me-card]").waitFor({ timeout: 30000 });
    if (VIEWS.includes("settings")) await shot("settings");
    await page.locator("[data-me-card]").click();
    await page.locator("[data-profile-sheet]").waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
    if (VIEWS.includes("profile")) await shot("profile");
    const picker = page.locator("[data-face-picker]");
    if (!(await picker.count())) console.log("  (no face picker here: today's sheet)");
    else {
      if (VIEWS.includes("picker")) {
        await picker.scrollIntoViewIfNeeded();
        await shot("picker");
      }
      if (VIEWS.includes("try")) {
        await page.locator('[data-face-choice^="openPeeps:"]:not([data-taken])').nth(4).click();
        await page.locator("[data-face-foot]").waitFor({ timeout: 5000 });
        await shot("try");
        await page.locator("[data-face-keep]").click();
      }
      if (VIEWS.includes("taken")) {
        const taken = page.locator("[data-face-choice][data-taken]").first();
        if (await taken.count()) {
          await taken.scrollIntoViewIfNeeded();
          // aria-disabled (a tap only says whose it is): Playwright won't tap it unforced.
          await taken.click({ force: true });
          await shot("taken");
        } else console.log("  (no taken face on this page of the bunch)");
      }
    }
  } finally {
    await close();
    if (put) await pool.query("UPDATE user_settings SET face = $2 WHERE user_id = $1", [put.id, put.was]);
    await pool.end();
  }
  console.log(`Frames in ${OUT}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
