// Dev-only: a season's finale as each seat of a shadow couch sees it (shadow-leagues.js `up` on a restored copy of production),
// at 390 in a real browser, first view and whole page. Two moments:
//
//   eve     before the finale: Tonight (its strip and what's due), the strip's sheet (Your moves), each shadow game's page, and
//           any finale call the sheet lists, opened. Writes nothing.
//   night   the finale filed (finale-scenarios.js --order=… --keep, first) and each seat watched through it: the reveal's beats
//           (`?page=reveal&ep=N`, as the E3 driver shoots a seat's reveal), then Tonight and each game page after it. Each seat's
//           mark is moved to the finale for its look and put back after.
//
//   BASE=http://localhost:3105 node scripts/dev-test/finale-looks.js eve|night --db=restore_finale --season=<id> --ep=13
//        [--seats=1,2,3] [--out=.ui-atlas/finale/<moment>]
//
// Needs: a server on BASE reading the same restore_* database (its own port and build folder, the AI keys blank), the shadow couch
// up there (zt_shadow_<n>, password zt-pass-12345). Refuses any database but a local restore_*. Frames carry real first names from
// the copy: .ui-atlas only (gitignored), never commit them; a story from them is published private.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const fs = require("fs");
const { Pool } = require("pg");
const { open, BASE, tapStage } = require("./browser");

const moment = process.argv[2];
const arg = (k, d = null) => {
  const a = process.argv.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : d;
};
const dbName = arg("db");
if (!["eve", "night"].includes(moment)) throw new Error("eve or night");
if (!dbName || !/^restore_[a-z0-9_]+$/.test(dbName)) throw new Error("--db=restore_<name>: a restored copy only");
const base = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(base)) throw new Error("the local database server only");
const DB = base.replace(/\/[^/?]+(\?|$)/, `/${dbName}$1`);
const season = arg("season");
const ep = Number(arg("ep"));
if (!season || !Number.isInteger(ep)) throw new Error("--season=<id> --ep=<finale episode>");
const seats = String(arg("seats", "1,2,3")).split(",").map(Number);
const out = arg("out", path.join(".ui-atlas", "finale", moment));
fs.mkdirSync(out, { recursive: true });

const shot = async (p, name, full = false) => {
  await p.evaluate(() => document.fonts.ready).catch(() => {});
  await p.waitForTimeout(700);
  await p.screenshot({ path: path.join(out, `${name}.jpg`), type: "jpeg", quality: 82, fullPage: full });
};
const textOf = (p, sel) => p.locator(sel).first().innerText({ timeout: 1500 }).catch(() => "");

(async () => {
  const pool = new Pool({ connectionString: DB });
  const games = (await pool.query("SELECT id, name, state->'settings'->>'shadowOf' AS of FROM leagues WHERE slug LIKE 'zt-shadow-%' AND deleted_at IS NULL ORDER BY created_at")).rows;
  if (!games.length) throw new Error("no shadow games: shadow-leagues.js up first");
  const notes = [];
  for (const n of seats) {
    const user = `zt_shadow_${n}`;
    const { rows: u } = await pool.query(`SELECT id FROM "user" WHERE username=$1`, [user]);
    if (!u.length) continue;
    const uid = u[0].id;
    const { rows: f } = await pool.query("SELECT seen_through FROM show_follows WHERE user_id=$1 AND season_id=$2", [uid, season]);
    const was = f[0]?.seen_through ?? null;
    if (moment === "night") await pool.query("UPDATE show_follows SET seen_through=$3 WHERE user_id=$1 AND season_id=$2", [uid, season, ep]);
    const b = await open({ user, pass: "zt-pass-12345", width: 390, height: 844 });
    const p = b.page;
    const tag = `s${n}`;
    try {
      if (moment === "night") {
        await p.goto(`${BASE}/show/${season}/tonight?page=reveal&ep=${ep}`, { waitUntil: "domcontentloaded" });
        await p.locator("[data-beat]").first().waitFor({ timeout: 20000 }).catch(() => {});
        let prev = null;
        for (let i = 0; i < 24; i++) {
          await p.waitForFunction((pv) => document.querySelector("[data-beat]")?.getAttribute("data-beat") !== pv, prev, { timeout: 12000 }).catch(() => {});
          await p.waitForTimeout(900);
          const beat = await p.locator("[data-beat]").first().getAttribute("data-beat", { timeout: 1500 }).catch(() => null);
          if (!beat || beat === prev) break;
          await shot(p, `${tag}-reveal-${i + 1}-${beat.replace(/[^a-z0-9-]/gi, "").slice(0, 40)}`);
          if (/(: the last one|^Show every game)$/.test((await p.locator('[aria-label="The reveal"] [data-stage]').first().getAttribute("aria-label").catch(() => null)) ?? "")) break;
          prev = beat;
          await tapStage(p.locator('[aria-label="The reveal"] [data-stage]').first()).catch(() => {});
        }
      }
      await p.goto(`${BASE}/show/${season}/tonight`, { waitUntil: "domcontentloaded" });
      await p.locator("main").first().waitFor({ timeout: 20000 }).catch(() => {});
      await p.waitForTimeout(2500);
      await shot(p, `${tag}-tonight`);
      await shot(p, `${tag}-tonight-full`, true);
      notes.push(`${tag} tonight strip: ${(await textOf(p, "[data-strip]")).replace(/\s+/g, " ").slice(0, 200)}`);
      if (moment === "eve" && (await p.locator("[data-strip]").count())) {
        await p.locator("[data-strip]").first().click().catch(() => {});
        await p.waitForTimeout(1500);
        await shot(p, `${tag}-moves`);
        const rows = await p.locator("[data-moves-row]").allInnerTexts().catch(() => []);
        notes.push(`${tag} moves: ${rows.map((r) => r.replace(/\s+/g, " ").slice(0, 90)).join(" | ")}`);
        const call = p.locator("[data-moves-row]", { hasText: /who wins/i }).first();
        if (await call.count()) {
          await call.click().catch(() => {});
          await p.waitForTimeout(1500);
          await shot(p, `${tag}-call`);
        }
        await p.keyboard.press("Escape").catch(() => {});
      }
      for (const [i, g] of games.entries()) {
        await p.goto(`${BASE}/show/${season}/game/${g.id}`, { waitUntil: "domcontentloaded" });
        await p.locator("[data-your-line], main").first().waitFor({ timeout: 20000 }).catch(() => {});
        await p.waitForTimeout(2500);
        const name = `${tag}-game${i + 1}`;
        await shot(p, name);
        await shot(p, `${name}-full`, true);
        notes.push(`${name} ${g.name}: ${(await textOf(p, "[data-your-line]")).replace(/\s+/g, " ").slice(0, 160)}`);
      }
      if (b.errors?.length) notes.push(`${tag} page errors: ${b.errors.join(" | ").slice(0, 300)}`);
    } finally {
      await b.close();
      if (moment === "night") await pool.query("UPDATE show_follows SET seen_through=$3 WHERE user_id=$1 AND season_id=$2", [uid, season, was]);
    }
  }
  fs.writeFileSync(path.join(out, "notes.txt"), notes.join("\n") + "\n");
  console.log(notes.join("\n"));
  console.log(`frames in ${out}`);
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
