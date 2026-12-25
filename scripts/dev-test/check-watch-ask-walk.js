/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: "What do you watch?" from both phones (src/new/hub/channels/below.tsx AskThem, src/new/hub/watch-ask.tsx; the server's half:
// check-watch-ask.js). On hub-i-world.js's Q5 (nobody but alex has a show the others haven't): alex asks; riley's Home, the older one, puts it to
// them, they pick a show off the posters and are back on Home with it; it isn't put to them again. Casey's new Home puts it to them though they've
// never had the tour, not to an admin looking as them, and once: put away with the app and no answer, it isn't asked on any phone of theirs; one
// answered with no signal is told to the server the next time; a Home kept from before an answer doesn't ask; and Not now is an answer.
//   BASE=http://127.0.0.1:3142 node scripts/dev-test/check-watch-ask-walk.js [--shots=<dir>]
// Needs the world up at Q5, the app at BASE on its clock, and a local database: it turns the switch on (app_settings 'watch_ask') and puts it back.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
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
const phone = async (who, o = {}) => {
  const b = await open({ user: `zt_hi_${who}`, pass: "zt-pass-12345", width: 390, height: 844, motion: "on", keep: true, ...o });
  b.page.on("pageerror", (e) => check(false, "no page error", String(e).slice(0, 200)));
  /** `later`: so many minutes on. */
  b.go = async (to, later = 0) => {
    await b.page.clock.setFixedTime(Date.parse(clock.at) + (Date.now() - clock.set) + later * 60_000);
    await b.page.goto(`${BASE}${to}`, { waitUntil: "load", timeout: 120000 });
  };
  b.home = async (later) => {
    await b.go("/home", later);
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
  const as = async (who, o) => (open_.push(await phone(who, o)), open_.at(-1));
  try {
    await pool.query("INSERT INTO app_settings (key, value, updated_at) VALUES ('watch_ask', 'true', now()) ON CONFLICT (key) DO UPDATE SET value = 'true'");
    await pool.query("UPDATE user_settings SET watch_ask_at = NULL, watch_ask_by = NULL, watch_ask_done_at = NULL, hub = CASE WHEN user_id = $2 THEN 'today' END WHERE user_id = ANY($1::text[])", [ids, WORLD.users.riley]);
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

    const me = WORLD.users.casey;
    const waits = async () => (await pool.query("SELECT watch_ask_at IS NOT NULL AND watch_ask_done_at IS NULL AS w FROM user_settings WHERE user_id = $1", [me])).rows[0].w;
    const again = () => pool.query("UPDATE user_settings SET watch_ask_done_at = NULL WHERE user_id = $1", [me]);
    const theirs = (b) => b.page.locator("[data-watch-ask]");

    const token = crypto.randomBytes(24).toString("base64url");
    await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt", "impersonatedBy") VALUES ($1, $2, $3, now() + interval '400 days', now(), now(), $4)`, [crypto.randomUUID(), token, me, WORLD.users.alex]);
    const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
    const looking = await fetch(`${BASE}/api/me/home`, { headers: { cookie } }).then((r) => r.json());
    await pool.query("DELETE FROM session WHERE token = $1", [token]);
    check(looking.user?.id === me && !("watchAsk" in looking.user), "somebody looking as casey isn't told they were asked", looking.user ?? looking);

    // Never had the tour, which only comes to whoever asks for it.
    await pool.query("UPDATE user_settings SET tour_seen_at = NULL WHERE user_id = $1", [me]);
    const casey = await as("casey", { tour: true });
    await casey.home();
    check(await theirs(casey).waitFor({ timeout: 10000 }).then(() => true, () => false), "casey's new Home asks, though they've never had the tour");
    await casey.shot("casey-home");
    await casey.page.waitForTimeout(2200);
    check(!(await waits()), "a moment in front of them, and it's been asked");
    await casey.close();
    const other = await as("casey", { tour: true });
    // Whether it was ever on the page, however briefly.
    await other.page.addInitScript(() => new MutationObserver(() => document.querySelector("[data-watch-ask]") && (window.__asked = true)).observe(document, { childList: true, subtree: true }));
    const asked = () => other.page.evaluate(() => !!window.__asked);
    await other.home();
    check(!(await asked()), "the app put away with no answer: not again, on another phone");

    // (As if the answer had never reached the server: that phone knows it has asked, this one doesn't.)
    await again();
    await other.go("/settings", 3);
    await other.page.waitForLoadState("networkidle", { timeout: 12000 }).catch(() => {});
    await other.page.waitForTimeout(2500);
    await pool.query("UPDATE user_settings SET watch_ask_done_at = now() WHERE user_id = $1", [me]);
    await other.home(8);
    check(!(await asked()), "answered since this phone last heard: the Home it kept doesn't ask");
    await again();
    await other.home(12);
    await other.page.locator("[data-watch-ask-no]").click();
    await other.page.waitForTimeout(900);
    check(!(await waits()), "Not now is an answer");
    await again();
    await other.home(16);
    check(!(await asked()) && !(await waits()), "one the server never heard isn't asked again, and is told to it");
  } finally {
    for (const b of open_) await b.close();
    await pool.query("UPDATE user_settings SET tour_seen_at = COALESCE(tour_seen_at, now()), hub = NULL WHERE user_id = ANY($1::text[])", [ids]);
    if (was) await pool.query("UPDATE app_settings SET value = $1::jsonb WHERE key = 'watch_ask'", [JSON.stringify(was.value)]);
    else await pool.query("DELETE FROM app_settings WHERE key = 'watch_ask'");
    await pool.end();
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
