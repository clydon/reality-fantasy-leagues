// Dev-only: a game's settings page as it stands in each of its states, on one real game: frozen for the season, somebody asking to join, being fetched, couldn't be fetched, a tap that
// couldn't be saved with the sheet open and with it shut, its name being changed, a question mark tapped, Advanced with something changed, a scoring being tried. (Before it starts, over,
// and somebody else's are game-board-shots.js's, on a world in that state and as that person.)
//
//   BASE=http://localhost:3045 node scripts/dev-test/game-board-states.js [--world=<world.json>] [--game=W1] [--w=412 --h=844] [--only=frozen,asked] [--out=<dir>]
//
// Needs a dev server and game-types-world.js's world up (its zt_nd_ people: alex runs the game, casey only watches, so she asks). What it changes it puts back: a freeze, who can join, a
// request, a setting, each by its own Undo. zt- rows only; refuses a database that isn't local. A browser goes through .session-loop/turn.sh.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, open } = require("./browser");
const { settings } = require("./board-api");
const { faults } = require("./look-faults");
const S = require("./board-page");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("game-board-states runs against a local database only");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const PASS = "zt-pass-12345";
const BASE = process.env.BASE || "http://localhost:3000";
const [W, H] = [Number(arg("w", "412")), Number(arg("h", "844"))];

async function main() {
  const world = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/board/world-mid.json"), "utf8"));
  const id = arg("game", "W1");
  const g = { seasonId: world.seasonId, leagueId: world.leagues[id] };
  const only = arg("only", "").split(",").filter(Boolean);
  const out = path.resolve(arg("out", ".ui-atlas/board/states"));
  fs.mkdirSync(out, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const alex = (await api({ user: "zt_nd_alex", pass: PASS, keep: true })).call;
  const casey = (await api({ user: "zt_nd_casey", pass: PASS, keep: true })).call;
  const board = settings(alex, world);
  const ok = (r, what) => { if (r.status >= 300) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`); return r.body; };
  let bad = 0;
  /** One state in a browser of its own, so nothing of the last one's is left in it. */
  const look = async (name, fn) => {
    if (only.length && !only.some((x) => name === x || name.endsWith(`-${x}`))) return;
    const { page, close } = await open({ user: "zt_nd_alex", pass: PASS, width: W, height: H });
    page.on("pageerror", (e) => (bad++, console.log(`  FAIL ${name} threw: ${String(e.message ?? e).slice(0, 200)}`)));
    try {
      await fn(page);
      await page.waitForTimeout(400);
      const seen = (await page.evaluate(faults)).filter((f) => !/^off the side/.test(f));
      await page.screenshot({ path: path.join(out, `${id}-${name}.png`) });
      console.log(`${name}${seen.length ? `: ${seen.slice(0, 5).join(" | ")}` : ""}`);
    } catch (e) {
      bad++;
      console.log(`  FAIL ${name}: ${e.message.split("\n")[0]}`);
      await page.screenshot({ path: path.join(out, `${id}-${name}.png`) }).catch(() => {});
    } finally {
      await close();
    }
  };
  const up = (page) => S.open(page, { BASE, ...g });
  // Where the season's freeze is.
  const rules = async (page) => {
    await page.goto(`${BASE}/show/${g.seasonId}/backstage/rules`, { waitUntil: "load", timeout: 90000 });
    await page.locator('[data-rows="freeze"]').waitFor({ timeout: 45000 });
  };
  const mine = "**/backstage/game?**";
  const only_ = (method, then) => (r) => (r.request().method() === method ? then(r) : r.fallback());
  const no = (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" });
  try {
    if (!only.length || only.includes("frozen")) {
      const cold = ok(await board.freeze(true), "freeze");
      await look("frozen", up).then(() => look("rules-frozen", rules)).finally(() => board.undo(cold.batch));
    }
    await look("rules", rules);
    if (!only.length || only.includes("asked")) {
      const ask = ok(await board.save(g.leagueId, { joinMode: "ask" }), "ask first");
      const on = `/api/couches/${world.couchId}/games/${g.leagueId}`;
      try {
        ok(await casey("POST", on, { action: "ask" }), "casey asks");
        await look("asked", up);
      } finally {
        await pool.query("DELETE FROM game_join_requests WHERE league_id = $1 AND user_id IN (SELECT id FROM \"user\" WHERE username = 'zt_nd_casey')", [g.leagueId]);
        if (ask.batch) await board.undo(ask.batch);
      }
    }
    await look("fetching", async (page) => {
      await page.route(mine, only_("GET", async (r) => (await new Promise((then) => setTimeout(then, 9000)), r.fallback().catch(() => {}))));
      await page.goto(BASE + S.settingsUrl(g), { waitUntil: "load", timeout: 90000 });
      await page.locator("[data-board-waiting]").waitFor({ timeout: 45000 });
    });
    await look("cant-load", async (page) => {
      await page.route(mine, only_("GET", no));
      await page.goto(BASE + S.settingsUrl(g), { waitUntil: "load", timeout: 90000 });
      await page.locator("[data-game-settings] button").first().waitFor({ timeout: 60000 });
    });
    await look("not-saved", async (page) => {
      await up(page);
      await page.route(mine, only_("PATCH", no));
      await S.part(page, "team");
      await S.step(page, "size.n", -1);
      await page.locator("[role=dialog] [role=alert]").waitFor({ timeout: 15000 });
    });
    await look("not-saved-shut", async (page) => {
      await up(page);
      await page.route(mine, only_("PATCH", no));
      await S.part(page, "team");
      await S.step(page, "size.n", -1);
      await S.done(page, { saves: false });
      await page.getByText(/Didn.t save/).last().waitFor({ timeout: 15000 });
    });
    await look("saved", async (page) => {
      await up(page);
      await S.part(page, "people");
      await S.pick(page, "join.join", "locked");
      await S.done(page);
      await page.screenshot({ path: path.join(out, `${id}-saved.png`) });
      await S.undo(page);
    });
    await look("name", async (page) => {
      await up(page);
      await page.locator("[data-rename-open]").click();
      await page.locator("[data-rename] input").waitFor();
      await page.waitForTimeout(500);
    });
    await look("why", async (page) => {
      await up(page);
      await S.part(page, "team");
      await page.locator("[role=dialog] [data-why]").last().click();
    });
    await look("why-out", async (page) => {
      await up(page);
      await S.part(page, "out");
      await page.locator("[role=dialog] [data-why]").last().click();
    });
    await look("points-tried", async (page) => {
      await up(page);
      await S.part(page, "points");
      await page.locator('[data-point-sets] [data-set="nominus"]').click();
      await page.route("**/points**", no);
    });
  } finally {
    await pool.end();
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exitCode = bad ? 1 : 0;
}

main().catch((e) => (console.error(e), process.exit(1)));
