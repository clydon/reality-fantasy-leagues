/* eslint-disable @typescript-eslint/no-require-imports */
// The wall's check, run before a release (docs/DEPLOY.md, "Before a release"; docs/PLAN-play.md slice 2): signs in as the site's admin,
// opens /desk/wall, has every kind of game played over a season, and opens each one's card. It fails if a kind that should play is
// blank or didn't play, if one that has a picture of its own has none, or if any has no line. Which can't play, and which have no
// picture, is src/lib/game/play-notes.ts: a kind in neither is held to both, and one that has come right since is named, to take off.
//
// Needs a dev server on a world with a season part played and what each show's research said, Survivor's by default:
//   node scripts/dev-test/hub-round-world.js up --scene=a --source=<a local copy of the show research> --fill=.ui-atlas/ti/s51-fill.json
//   GYS_CLOCK_FILE=.ui-atlas/ti/clock.json NODE_OPTIONS="--require $PWD/scripts/dev-test/fake-clock.cjs" npx next dev -p 3033
//   BASE=http://localhost:3033 node scripts/dev-test/check-wall.js [--season=survivor] [--who=alex] [--width=390] [--kept]
//        [--shots=<folder> [--kinds=fantasy,pot]]
//
// --kept: what's there already, not played again. --shots: the first view, and each kind's card in both its forms (all of them, or
// --kinds'), kept in .ui-atlas: they show real casts. THEME=studio for light. It makes `who` a site admin while it runs and puts them back. zt people only.
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { NOT_YET, NO_PICTURE } = jiti("../../src/lib/game/play-notes.ts");
const { BASES } = require("../../src/lib/game/start-gallery/index.js");

const args = process.argv.slice(2);
const has = (k) => args.includes(`--${k}`);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const SHOTS = arg("shots", "");
const width = Number(arg("width", 390));
let bad = 0;
const fail = (what) => (bad++, console.log(`FAIL ${what}`));

(async () => {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
  const world = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
  const seasonId = world.seasons[arg("season", "survivor")], who = arg("who", "alex");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const role = async (r) => pool.query(`UPDATE "user" SET role = $2 WHERE id = $1 AND username LIKE 'zt%'`, [world.users[who], r]);
  const { rows: [was] } = await pool.query(`SELECT role FROM "user" WHERE id = $1`, [world.users[who]]);
  let b = null;
  try {
    // Nobody but an admin, on the server too.
    await role("user");
    b = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", width, height: 844, motion: "reduce", keep: true });
    const { page } = b;
    await page.goto(`${BASE}/api/me`, { waitUntil: "commit", timeout: 180_000 });
    const read = (q = "", init) => page.evaluate(([u, i]) => fetch(u, i).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) })), [`${BASE}/api/desk/wall?season=${seasonId}${q}`, init]);
    if ((await read()).status !== 403) fail("someone who isn't an admin can read the wall");
    if ((await read("", { method: "POST", body: JSON.stringify({ season: seasonId }) })).status !== 403) fail("someone who isn't an admin can play it");
    await role("admin");
    const clock = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
    await page.addInitScript((off) => {
      const Real = Date;
      const D = function (...a) {
        return new.target ? Reflect.construct(Real, a.length ? a : [Real.now() + off], new.target) : new Real(Real.now() + off).toString();
      };
      D.prototype = Real.prototype;
      Object.assign(D, { now: () => Real.now() + off, parse: Real.parse, UTC: Real.UTC });
      window.Date = D;
    }, Date.parse(clock.at) + 5000 - Date.now());
    await page.goto(`${BASE}/desk/wall?season=${seasonId}`, { waitUntil: "load", timeout: 180_000 });
    await page.locator("[data-wall-play]").first().waitFor({ timeout: 180_000 });
    if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
    const shot = (name) => (SHOTS ? page.screenshot({ path: path.join(SHOTS, `${name}.png`) }) : null);

    let wall = (await read()).body;
    if (!has("kept")) {
      if (wall.state === "none") await shot("nothing-yet");
      const t0 = Date.now();
      await page.locator("[data-wall-play]").first().click();
      await page.locator('[data-wall-state="playing"]').waitFor({ timeout: 60_000 });
      await page.waitForTimeout(9000);
      await shot("playing");
      do {
        await page.waitForTimeout(2000);
        wall = (await read()).body;
      } while (wall.state === "playing" && Date.now() - t0 < 15 * 60_000);
      console.log(`played in ${Math.round((Date.now() - t0) / 1000)} s`);
    }
    if (wall.state !== "ready") fail(`the wall is "${wall.state}", not ready`);
    if (wall.games.length !== BASES.length) fail(`${wall.games.length} kinds, and the gallery has ${BASES.length}`);
    await page.locator('[data-wall-state="ready"]').waitFor({ timeout: 60_000 });

    for (const g of wall.games) {
      if (!g.line) fail(`${g.id}: no line`);
      if (NOT_YET[g.id]) {
        if (g.ok) fail(`${g.id} plays now: take it off NOT_YET (src/lib/game/play-notes.ts)`);
        continue;
      }
      if (!g.ok) fail(`${g.id} doesn't play: ${g.why}`);
      else if (NO_PICTURE[g.id] ? g.picture : !g.picture) fail(NO_PICTURE[g.id] ? `${g.id} has a picture now: take it off NO_PICTURE (src/lib/game/play-notes.ts)` : `${g.id} has no picture`);
    }

    // Each card as a person sees it: drawn, with its picture in it, no wider than the phone.
    const only = arg("kinds", "").split(",").filter(Boolean);
    const images = (s) => s.evaluate((el) => Promise.all([...el.querySelectorAll("img")].filter((i) => !i.complete).map((i) => new Promise((r) => ((i.onload = i.onerror = r), setTimeout(r, 6000))))));
    for (const form of ["few", "many"]) {
      await page.evaluate(() => window.scrollTo(0, 0));
      if (form === "few") {
        await page.locator('[data-kind="fantasy"] [data-run-card]').waitFor({ timeout: 120_000 });
        await images(page.locator('[data-kind="fantasy"]'));
        await page.waitForTimeout(600);
        await shot("first");
      }
      await page.locator(`[data-wall-form="${form}"]`).click();
      for (const g of wall.games.filter((x) => x.ok)) {
        const s = page.locator(`[data-kind="${g.id}"]`);
        await s.evaluate((el) => el.scrollIntoView());
        const card = s.locator("[data-game-card]");
        if (!(await card.waitFor({ timeout: 60_000 }).then(() => true, () => false))) {
          fail(`${g.id}: no card (${form} games)`);
          continue;
        }
        await images(s);
        const saw = await s.evaluate((el) => {
          const c = el.querySelector("[data-game-card]"), p = c.querySelector("[data-picture]");
          return { words: c.innerText.replace(/\s+/g, " ").trim(), picture: p && p.getBoundingClientRect().height > 8 ? p.dataset.picture : null, faces: c.querySelectorAll("img, svg").length, wide: [...c.querySelectorAll("img, b")].some((x) => x.getBoundingClientRect().right > c.getBoundingClientRect().right + 1) };
        });
        if (form === "few" && g.picture && !saw.picture) fail(`${g.id}: its card has no picture (it should be "${g.picture}")`);
        if (!saw.words || !saw.faces) fail(`${g.id}: its card is blank (${form} games)`);
        if (saw.wide) fail(`${g.id}: something in its card runs past its edge (${form} games)`);
        if (SHOTS && (!only.length || only.includes(g.id))) {
          await page.waitForTimeout(250);
          await s.screenshot({ path: path.join(SHOTS, `${g.id}-${form}.png`) });
        }
      }
    }
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) fail(`the page is wider than ${width}`);
    if (SHOTS) {
      await page.locator('[data-wall-filter="stuck"]').click();
      await page.waitForTimeout(300);
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot("stuck");
    }
    const errors = [...new Set((b.errors ?? []).map((e) => String(e).slice(0, 200)))].filter((e) => !/403/.test(e));
    if (errors.length) fail(`errors on the page: ${errors.slice(0, 4).join(" | ")}`);
    console.log(bad ? `${bad} to fix` : `ok: ${wall.games.filter((g) => g.ok).length} kinds play, ${wall.games.filter((g) => g.picture).length} with a picture of their own, ${wall.games.filter((g) => !g.ok).length} can't yet; every one has its line`);
  } finally {
    await role(was?.role ?? "user");
    await pool.end();
    await b?.close();
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
