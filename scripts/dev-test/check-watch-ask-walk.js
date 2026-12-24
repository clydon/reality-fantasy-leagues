/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: "What do you watch?" from both phones (src/new/hub/channels/below.tsx AskThem, src/new/hub/watch-ask.tsx; the server's half:
// check-watch-ask.js). On hub-i-world.js's Q5 (nobody but alex has a show the others haven't): alex asks; riley's Home, the older one, puts it to
// them, they pick a show off the posters and are back on Home with it; it isn't put to them again; casey says Not now, and isn't asked again either.
//   BASE=http://127.0.0.1:3142 node scripts/dev-test/check-watch-ask-walk.js [--shots=<dir>]
// Needs the world up at Q5, the app at BASE on its clock, and a local database: it turns the switch on (app_settings 'watch_ask') and puts it back.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");
const read = (f) => JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", f), "utf8"));
const [WORLD, clock] = [read("world.json"), read("clock.json")];
if (WORLD.stage !== "Q5") throw new Error("needs hub-i-world.js up --stage=Q5");
const SHOTS = (process.argv.find((a) => a.startsWith("--shots=")) ?? "").slice(8);

const pool = new Pool({ connectionString: url });
let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got)})`}`);
  if (!ok) failed++;
};
const phone = async (who) => {
  const b = await open({ user: `zt_hi_${who}`, pass: "zt-pass-12345", width: 390, height: 844, motion: "on", keep: true });
  b.page.on("pageerror", (e) => check(false, "no page error", String(e).slice(0, 200)));
  b.home = async () => {
    await b.page.clock.setFixedTime(Date.parse(clock.at) + (Date.now() - clock.set));
    await b.page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 120000 });
    await b.page.locator("[data-hub]").first().waitFor({ timeout: 60000 });
    await b.page.waitForLoadState("networkidle", { timeout: 12000 }).catch(() => {});
    await b.page.waitForTimeout(900);
  };
  b.shot = async (name) => SHOTS && (fs.mkdirSync(SHOTS, { recursive: true }), await b.page.screenshot({ path: path.join(SHOTS, `${name}.png`) }));
  return b;
};

(async () => {
  const was = (await pool.query("SELECT value FROM app_settings WHERE key = 'watch_ask'")).rows[0];
  const ids = Object.values(WORLD.users);
  const open_ = [];
  const as = async (who) => (open_.push(await phone(who)), open_.at(-1));
  try {
    await pool.query("INSERT INTO app_settings (key, value, updated_at) VALUES ('watch_ask', 'true', now()) ON CONFLICT (key) DO UPDATE SET value = 'true'");
    await pool.query("UPDATE user_settings SET watch_ask_at = NULL, watch_ask_by = NULL, watch_ask_done_at = NULL, hub = CASE WHEN user_id = $2 THEN 'channels' END WHERE user_id = ANY($1::text[])", [ids, WORLD.users.alex]);
    const alex = await as("alex");
    await alex.home();
    const ask = alex.page.locator("[data-below-ask]");
    await ask.scrollIntoViewIfNeeded();
    await alex.shot("ask");
    await ask.locator("button").click();
    await alex.page.waitForFunction(() => /Asked/.test(document.querySelector("[data-below-ask]")?.innerText ?? ""), null, { timeout: 10000 });
    await alex.shot("asked");
    check((await ask.locator("button").count()) === 0, "alex asks, once: it says so, and there's nothing left to tap");
    await alex.home();
    check((await ask.count()) === 0, "back on Home, there's nobody left to ask");

    const riley = await as("riley");
    await riley.home();
    const put = riley.page.locator("[data-watch-ask]");
    await put.waitFor({ timeout: 15000 });
    await riley.shot("riley-home");
    check(/Alex wants to know/.test(await riley.page.locator("[role=dialog][data-open]").innerText()), "riley's own Home asks, and says who did");
    await put.locator("[data-watch-ask-go]").click();
    await riley.page.waitForURL(/\/start\/1/, { timeout: 30000 });
    await riley.page.locator("[data-show-wall] [data-season]").first().waitFor({ timeout: 30000 });
    await riley.page.waitForTimeout(700);
    await riley.shot("riley-posters");
    const wall = await riley.page.locator("[data-show-wall] [data-season]").evaluateAll((es) => es.map((e) => e.dataset.season));
    check(!wall.includes(WORLD.seasons.survivor.seasonId), "a wall of posters, without what's theirs already", wall.length);
    await riley.page.locator("[data-show-wall] [data-season]").first().click();
    await riley.page.locator('[data-far="none"]').click();
    await riley.page.waitForTimeout(400);
    await riley.shot("riley-picked");
    await riley.page.locator("[data-next]").click();
    await riley.page.waitForURL(/\/home/, { timeout: 30000 });
    const has = (await pool.query("SELECT count(*)::int AS n FROM show_follows WHERE user_id = $1 AND season_id = $2 AND following", [WORLD.users.riley, wall[0]])).rows[0].n;
    check(has === 1, "it's on their list, and they're back on Home", riley.page.url());
    await riley.page.waitForTimeout(2500);
    check((await put.count()) === 0, "and it isn't put to them again, there and then");
    await riley.home();
    check((await put.count()) === 0, "nor the next time");

    const casey = await as("casey");
    await casey.home();
    await casey.page.locator("[data-watch-ask-no]").click();
    await casey.page.waitForTimeout(900);
    await casey.home();
    check((await casey.page.locator("[data-watch-ask]").count()) === 0, "casey said Not now: never again");
  } finally {
    for (const b of open_) await b.close();
    if (was) await pool.query("UPDATE app_settings SET value = $1::jsonb WHERE key = 'watch_ask'", [JSON.stringify(was.value)]);
    else await pool.query("DELETE FROM app_settings WHERE key = 'watch_ask'");
    await pool.end();
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
