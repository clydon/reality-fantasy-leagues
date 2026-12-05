// Dev-only check for BACKLOG 234: Game settings' Recommended is the game's own base's, never one set of numbers for every game.
// On new-fixture.js's couch, alex starts games from Start a game's gallery through the real route (POST /api/seasons/<id>/start,
// { spec, made: { base } }, as the sheet sends them), then reads Game settings (GET .../backstage/settings):
//   - Salary cap (4 each, 2 playing): Recommended 2 starters and 2 on the bench, the game's own, so nothing reads Changed;
//   - Fantasy league (5, 3 playing): 3 and 2; Outlast: a team of 3;
//   - Reset to recommended on the Salary cap game after a change (3 starters) puts it back to 2, not Weekly Lineup's 3;
//   - the Salary cap game's Manage this game at --width: no Changed tag (a screenshot to <outDir>).
// Brings new-fixture.js up and takes it down (--keep leaves it); the games it starts are on the zt couch and go with it.
//
//   node scripts/dev-test/check-recommended.js <outDir> [--width=390] [--keep]     (the dev server on BASE)
process.chdir(require("path").join(__dirname, "..", ".."));
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const fixture = require("./new-fixture.js");
const { api, open, BASE } = require("./browser.js");
const C = require("../../src/lib/game/start-gallery/index.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-recommended runs against a local database only");
const out = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-recommended.js <outDir> [--width=390] [--keep]");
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
  let b = null;
  try {
    const fx = await fixture.up(pool);
    const sid = fx.seasonId;
    const q = `?couch=${fx.couchId}`;
    const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
    const o = (await alex.call("GET", `/api/seasons/${sid}/start${q}&wizard=1`)).body;
    const pg = C.pageFacts(o.wizard.page, { show: o.label });
    const started = {};
    for (const id of ["cap", "fantasy", "outlast"]) {
      const base = C.baseById(id);
      const span = { from: o.from, to: null };
      const r = await alex.call("POST", `/api/seasons/${sid}/start${q}`, { spec: { ...C.baseSpec(base, span, pg), span }, name: `ZT ${base.name}`, tell: false, made: { how: "gallery", base: id } });
      check(r.status === 200 && !!r.body.leagueId, `${base.name}: started from the gallery`, JSON.stringify(r.body).slice(0, 300));
      started[id] = r.body.leagueId;
    }
    const settings = async () => (await alex.call("GET", `/api/seasons/${sid}/backstage/settings${q}`)).body.games;
    const of = async (id) => (await settings()).find((g) => g.leagueId === started[id]);
    let cap = await of("cap");
    check(cap?.lineup?.starters === 2 && cap.lineup.rec.starters === 2 && cap.lineup.rec.bench === 2, "Salary cap: 2 playing, and Recommended is its own 2 and 2", JSON.stringify(cap?.lineup));
    const fantasy = await of("fantasy");
    check(fantasy?.lineup?.rec.starters === 3 && fantasy.lineup.rec.bench === 2, "Fantasy league: Recommended 3 and 2", JSON.stringify(fantasy?.lineup));
    const outlast = await of("outlast");
    check(outlast?.team?.rec === 3, "Outlast: Recommended a team of 3", JSON.stringify(outlast?.team));
    // A change, then Reset to recommended: back to the game's own.
    let r = await alex.call("PATCH", `/api/seasons/${sid}/backstage/settings${q}`, { leagueId: started.cap, set: { activeSlots: 3, benchSlots: 1 } });
    check(r.status === 200 && (await of("cap")).lineup.starters === 3, "Salary cap changed to 3 playing", JSON.stringify(r.body));
    r = await alex.call("PATCH", `/api/seasons/${sid}/backstage/settings${q}`, { leagueId: started.cap, reset: "lineup" });
    cap = await of("cap");
    check(r.status === 200 && cap.lineup.starters === 2 && cap.lineup.bench === 2, "Reset to recommended: back to its own 2 and 2, not Weekly Lineup's 3", JSON.stringify(cap.lineup));
    // The screen: the Salary cap game's Manage this game, no Changed tag.
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width, height: 844 });
    await b.page.goto(`${BASE}/show/${sid}/backstage?page=game-settings&game=${started.cap}&from=games`, { waitUntil: "networkidle" });
    const line = b.page.locator("[data-setting-line]").first();
    const shown = await line.waitFor({ timeout: 30000 }).then(() => true, () => false);
    await b.page.waitForTimeout(500);
    await b.page.screenshot({ path: path.join(out, `cap-settings-${width}.png`) });
    const text = shown ? await b.page.locator("main, body").first().innerText() : "";
    check(shown && !/\bChanged\b/.test(text), "Salary cap's Manage this game reads no Changed", text.slice(0, 400));
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    if (b) await b.close().catch(() => {});
    if (!keep) await fixture.down(pool).catch((e) => console.error("down:", e.message));
    await pool.end();
    console.log(failures ? `\n${failures} failed` : "\nall passed");
    process.exit(failures ? 1 : 0);
  }
})();
