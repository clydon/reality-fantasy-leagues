// Dev-only frames of a couch's faces where many show at once (release 1.3's animals: the user, 2026-12-21, "go with Fluent Flat animals.
// If there's only a set number of options make sure the UI doesn't repeat them"): Home, a matchup's couch picks, its watch along (the
// live view's people) and a Squares board, each at 390, signed in as alex. Every face is an animal, one each, a computer player the
// robot; the frames are for a person's eye (check-face-first-paint.js and tests/faces.test.js are the checks).
//
//   node scripts/dev-test/faces-couch-shots.js [--out=.ui-atlas/stories/faces-couch] [--views=home,matchup,live,squares] [--keep]
//
// Needs the app at BASE (from .env.local) and the local database: it puts up redesign-map-world.js (--squares --night --few: new-fixture's
// zt_nd couch and the stand-in football week, Eagles at Jets on now, Cowboys at Giants tomorrow), gives jordan their initial and riley
// the owl (everyone else their default animal), shoots, and takes the world down unless --keep. zt people only; .ui-atlas is ignored.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");

const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = path.resolve(opt("out", ".ui-atlas/stories/faces-couch"));
const VIEWS = opt("views", "home,matchup,live,squares").split(",");
const KEEP = process.argv.includes("--keep");
const DB = process.env.AUTH_DATABASE_URL || "";

async function main() {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("faces-couch-shots runs against a local database only");
  const pool = new Pool({ connectionString: DB });
  const map = require("./redesign-map-world");
  let w = null;
  try {
    w = await map.up(pool, { squares: true, night: true, few: true });
    const users = (await pool.query("SELECT id, username FROM \"user\" WHERE username = ANY($1)", [["zt_nd_jordan", "zt_nd_riley"]])).rows;
    for (const u of users)
      await pool.query("INSERT INTO user_settings (user_id, face) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET face = $2", [u.id, u.username === "zt_nd_jordan" ? "initial" : "animal:owl"]);
    fs.mkdirSync(OUT, { recursive: true });
    const { page: p, close } = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: 390, height: 844, motion: "off", headers: w.headers });
    try {
      const shot = async (name) => {
        await p.waitForTimeout(1800);
        await p.screenshot({ path: path.join(OUT, `${name}.png`) });
        console.log(`shot ${name}`);
      };
      if (VIEWS.includes("home")) {
        await p.goto(BASE + "/", { waitUntil: "load" });
        await shot("home");
        await p.mouse.wheel(0, 700);
        await shot("home-2");
      }
      if (VIEWS.includes("matchup")) {
        await p.goto(`${BASE}/league/${map.FB}/game/${map.EJ}`, { waitUntil: "load" });
        await p.locator("[data-matchup-hero]").first().waitFor({ timeout: 30000 }).catch(() => {});
        await shot("matchup");
        await p.mouse.wheel(0, 700);
        await shot("matchup-2");
      }
      if (VIEWS.includes("live")) {
        await p.goto(`${BASE}/?page=live&league=${encodeURIComponent(map.FB)}&event=${map.EJ}&go=live`, { waitUntil: "load" });
        await shot("live");
      }
      if (VIEWS.includes("squares") && w.games?.squaresCG) {
        const g = w.games.squaresCG;
        await p.goto(`${BASE}/show/${g.seasonId}/game/${g.leagueId}`, { waitUntil: "load" });
        await p.locator("[data-squares-grid]").first().waitFor({ timeout: 30000 }).catch(() => {});
        await p.locator("[data-squares-grid]").first().scrollIntoViewIfNeeded().catch(() => {});
        await shot("squares");
      }
    } finally {
      await close();
    }
  } finally {
    if (!KEEP && w?.down) await w.down().catch((e) => console.log(`(down: ${e.message})`));
    if (!KEEP) await require("./new-fixture").down(pool).catch(() => {});
    await pool.end();
  }
  console.log(`frames in ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
