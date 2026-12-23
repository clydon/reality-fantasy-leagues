// Dev-only check of "Somebody's here" (docs/RELEASE-ARRIVALS.md): the alert a site admin's phone gets, and what a tap on it opens. On
// new-fixture.js (the "ZT Survivor 51" couch) with two site admins of its own, one in New York and one in Los Angeles; every push goes to
// fake-push.js, a stand-in push service on this machine, so nothing reaches a real phone.
//   1. The alert: back after three days; ten minutes away (nothing); two hours; two within a second (one alert that grows, quietly, under its
//      own tag); the admin themselves (nothing for them, the other admin hears); an admin acting as somebody (nothing, no page kept, their
//      last visit left alone); a zt- account that doesn't count; a new phone in the middle of a visit; a new account waiting to be let in; the
//      switch off, and that nobody but a site admin has one. Never in the bell.
//   2. What they've been doing: the pages somebody opened, a lineup saved, a message, a mark moved, each a plain line; and not a castaway, a
//      word they wrote or a result anywhere in the answer.
//   3. Who may read it: a player, somebody signed out, an admin viewing as a player and an admin acting as somebody are all refused.
//   4. The page past its thirty days is cleared.
//   5. Screens at 390 and 320 (<outDir>): the timeline from the push's own address, Back, People with Here now, their page's row, the switch in
//      Notifications, the sentence on /about and in Who sees what I watch. Nothing wider than the screen; no page errors.
//
//   ARRIVALS_COUNT=zt_nd_ ARRIVALS_TOUCH_MS=1 ARRIVALS_GROW_MS=4000 ARRIVALS_GATHER_MS=12000 npm run dev -- -p <port>    (another terminal)
//   BASE=http://localhost:<port> node scripts/dev-test/check-arrivals.js <outDir> [--keep] [--api]
//
// ARRIVALS_COUNT: whose zt- accounts count as people (visits.ts reads none of these four in production). Needs .env.local's VAPID keys. Brings
// the fixture up and takes it down, and zt_ar_ rows; refuses a database that isn't on this machine. About two minutes. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const fakePush = require("./fake-push");
const S = require("../../src/lib/game/state-logic.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-arrivals runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-arrivals.js <outDir> [--keep] [--api]");
fs.mkdirSync(out, { recursive: true });

const PASSWORD = fixture.PASSWORD;
const GATHER = 12_500;
const PHONE = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const WORDS = "zqx nobody reads this";

let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Somebody on a phone: signed in, each request saying which page it came from, as a browser's do. */
async function phone(username, ua = PHONE) {
  const res = await fetch(`${BASE}/api/auth/sign-in/username`, { method: "POST", headers: { "content-type": "application/json", origin: BASE, "user-agent": ua }, body: JSON.stringify({ username, password: PASSWORD }) });
  if (!res.ok) throw new Error(`sign-in as ${username}: ${res.status} ${await res.text()}`);
  const jar = new Map();
  const keep = (r) => r.headers.getSetCookie().forEach((c) => jar.set(c.slice(0, c.indexOf("=")), c.split(";")[0].slice(c.indexOf("=") + 1)));
  keep(res);
  const call = async (method, url, { from = "/home", body, cookie = "" } = {}) => {
    const r = await fetch(BASE + url, {
      method,
      headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") + cookie, origin: BASE, referer: BASE + from, "user-agent": ua, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    keep(r);
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  return { call, on: (from) => call("GET", "/api/me", { from }) };
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  const push = await fakePush.start();
  const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
  const dropOwn = () => pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_ar\\_%'`);
  try {
    await dropOwn();
    const fx = await fixture.up(pool);
    const { hashPassword } = await import("better-auth/crypto");
    const hash = await hashPassword(PASSWORD);
    const add = async (username, o = {}) => {
      const id = `${username.replace(/_/g, "-")}-${crypto.randomUUID().slice(0, 8)}`;
      await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, approved, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, $5, $6, now() - $7::interval, now())`, [
        id, o.name ?? username, `${username}@example.invalid`, username, o.role ?? null, o.approved ?? true, o.age ?? "40 days",
      ]);
      await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [crypto.randomUUID(), id, hash]);
      return id;
    };
    const ids = { ...fx.users, ada: await add("zt_nd_ada", { name: "Ada", role: "admin" }), lou: await add("zt_nd_lou", { name: "Lou", role: "admin" }), quiet: await add("zt_ar_quiet"), kit: await add("zt_nd_kit", { name: "Kit", approved: false, age: "1 minute" }) };
    for (const [who, name] of [["sam", "Sam"], ["riley", "Riley"], ["jordan", "Mo"]]) await pool.query(`UPDATE "user" SET name = $2, "createdAt" = now() - interval '40 days' WHERE id = $1`, [ids[who], name]);
    for (const [who, tz] of [["ada", "America/New_York"], ["lou", "America/Los_Angeles"]]) {
      await pool.query("INSERT INTO user_settings (user_id, ui, tz) VALUES ($1, 'new', $2) ON CONFLICT (user_id) DO UPDATE SET tz = $2", [ids[who], tz]);
      const s = push.subscription(who);
      await pool.query("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES ($1, $2, $3, $4)", [ids[who], s.endpoint, s.p256dh, s.auth]);
    }
    const samPhone = push.subscription("sam");
    await pool.query("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES ($1, $2, $3, $4)", [ids.sam, samPhone.endpoint, samPhone.p256dh, samPhone.auth]);
    const away = (who, ago) => pool.query("INSERT INTO user_last_seen (user_id, last_seen_at) VALUES ($1, now() - $2::interval) ON CONFLICT (user_id) DO UPDATE SET last_seen_at = now() - $2::interval", [ids[who], ago]);
    /** What the phones were told since the last time, once any more would have come. */
    const said = async (ms = 7000) => {
      await wait(ms);
      const got = { ada: push.of("ada"), lou: push.of("lou"), sam: push.of("sam") };
      push.clear();
      return got;
    };
    const apart = () => wait(GATHER);

    console.log("\n== the alert");
    const ada = await phone("zt_nd_ada");
    const lou = await phone("zt_nd_lou");
    await ada.on("/home");
    await lou.on("/home");
    await apart();
    push.clear();

    await away("sam", "3 days");
    const sam = await phone("zt_nd_sam");
    await sam.on("/home");
    let got = await said();
    const day = new Date(Date.now() - 3 * 86_400_000).toLocaleDateString("en-US", { weekday: "long", timeZone: "America/New_York" });
    check(got.ada.length === 1 && got.ada[0].title === "Sam's here" && new RegExp(`^\\d+:\\d\\d [AP]M\\. First time since ${day}$`).test(got.ada[0].body), "back after three days: who, the time, since when", got.ada);
    check(got.ada[0]?.url === `/desk/person/${ids.sam}/visits` && got.ada[0].ttl === 3600 && !got.ada[0].quiet, "a tap opens what they've been doing; an hour late, it isn't sent", got.ada);
    check(got.lou.length === 1 && got.lou[0].body.split(".")[0] !== got.ada[0]?.body.split(".")[0], "the other admin hears it in their own zone", got.lou);
    check(!got.sam.length, "nobody else hears");
    check((await one("SELECT count(*)::int AS n FROM notifications WHERE type = 'arrival'")).n === 0, "and it's in nobody's bell");

    await apart();
    await away("sam", "10 minutes");
    await sam.on("/games");
    got = await said();
    check(!got.ada.length, "ten minutes away: nothing", got.ada);

    await away("sam", "2 hours");
    await sam.on("/home");
    got = await said();
    check(got.ada.length === 1 && /First time since (\d+:\d\d [AP]M|yesterday)$/.test(got.ada[0].body), "two hours away: told", got.ada);

    await apart();
    await away("riley", "2 days");
    await away("jordan", "2 days");
    const riley = await phone("zt_nd_riley");
    const mo = await phone("zt_nd_jordan");
    push.clear();
    await Promise.all([riley.on("/home"), wait(400).then(() => mo.on("/home"))]);
    got = await said(9000);
    check(got.ada.length === 2 && got.ada[1].title === "Riley and Mo are here" && got.ada[0].tag === got.ada[1].tag, "two at once: one alert, grown", got.ada);
    check(!got.ada[0]?.quiet && got.ada[1]?.quiet === true && got.ada[1].url === "/desk/people", "it grows without buzzing, and opens who's here", got.ada);

    await apart();
    await away("ada", "2 hours");
    await ada.on("/home");
    got = await said();
    check(!got.ada.length && got.lou.length === 1 && got.lou[0].title === "Ada's here", "never about yourself; the other admin hears", got);

    await apart();
    const quiet = await phone("zt_ar_quiet");
    await quiet.on("/home");
    got = await said();
    check(!got.ada.length, "an account that's only a check's: nothing", got.ada);

    // sam is here now, on an Android phone.
    await sam.on("/home");
    push.clear();
    const sams = await phone("zt_nd_sam", IPHONE);
    await sams.on("/home");
    got = await said();
    check(got.ada.length === 1 && /^\d+:\d\d [AP]M, signed in on a new phone$/.test(got.ada[0].body), "signed in on a phone they hadn't, partway through a visit", got.ada);

    await apart();
    const kit = await phone("zt_nd_kit");
    await kit.on("/start/3");
    got = await said();
    check(got.ada.length === 1 && got.ada[0].title === "Kit made an account" && /Waiting for you to let them in$/.test(got.ada[0].body) && got.ada[0].url === `/desk/person/${ids.kit}`, "a new account, waiting: a tap opens their page, where Let in is", got.ada);

    console.log("\n== the switch");
    const theirs = await sam.call("GET", "/api/me/profile");
    check(theirs.body?.notify && !("arrivals" in theirs.body.notify.moments), "a player has no such switch");
    check((await sam.call("PUT", "/api/me/profile", { body: { notify: { moment: "arrivals", on: true } } })).status === 400, "and can't set one");
    const off = await ada.call("PUT", "/api/me/profile", { body: { notify: { moment: "arrivals", on: false } } });
    check(off.status === 200 && off.body.notify.moments.arrivals === false, "an admin's, off", off.status);
    await apart();
    push.clear();
    await away("sam", "2 hours");
    await sam.on("/home");
    got = await said();
    check(!got.ada.length && got.lou.length === 1, "off: nothing, and the other admin still hears", got);
    await ada.call("PUT", "/api/me/profile", { body: { notify: { moment: "arrivals", on: true } } });

    console.log("\n== acting as somebody");
    await apart();
    await away("riley", "2 days");
    push.clear();
    const rows0 = (await one("SELECT count(*)::int AS n FROM user_steps WHERE user_id = $1", [ids.riley])).n;
    const act = await ada.call("POST", `/api/desk/people/${ids.riley}/act`, { body: {} });
    check(act.status === 200, "an hour as Riley", act);
    await ada.on(`/show/${fx.seasonId}/cast`);
    const refused = [await ada.call("GET", `/api/desk/people/${ids.sam}/visits`), await ada.call("GET", "/api/desk/people/here")].map((r) => r.status);
    const told = await said();
    await ada.call("DELETE", "/api/desk/acting");
    check(!told.ada.length && !told.lou.length, "nobody's told Riley is here", told);
    check((await one("SELECT count(*)::int AS n FROM user_steps WHERE user_id = $1", [ids.riley])).n === rows0 && (await one("SELECT last_seen_at < now() - interval '1 day' AS still FROM user_last_seen WHERE user_id = $1", [ids.riley])).still, "no page of it is kept as Riley's, and Riley was last here when they were");
    check(refused.join() === "403,403", "acting as a player, an admin reads neither", refused);

    console.log("\n== what they've been doing");
    const sid = fx.seasonId;
    const L = fx.leagues.lineup;
    const st = (await one("SELECT state FROM leagues WHERE id = $1", [L])).state;
    const ep6 = st.episodes.find((e) => e.number === 6);
    const pid = (await one("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [L, ids.jordan])).player_id;
    await pool.query("UPDATE show_follows SET created_at = now() - interval '20 days', seen_through = 4 WHERE user_id = $1 AND season_id = $2", [ids.jordan, sid]);
    await mo.on(`/show/${sid}/cast`);
    await mo.on(`/show/${sid}/cast?view=stats`);
    await mo.on(`/show/${sid}/episodes?page=ep5`);
    const lineup = await mo.call("PUT", `/api/leagues/${L}/episodes/${ep6.id}/lineups/${pid}`, { from: `/show/${sid}/game/${L}`, body: { castawayIds: S.ActiveRosterLogic.lineupFor(st, ep6.id, pid) } });
    check(lineup.status === 200, "a lineup saved", lineup.status);
    check((await mo.call("POST", `/api/leagues/${L}/chat`, { from: `/show/${sid}/chat`, body: { text: WORDS } })).status < 300, "a message sent");
    await pool.query("UPDATE show_follows SET seen_through = 5 WHERE user_id = $1 AND season_id = $2", [ids.jordan, sid]);
    await mo.on("/home");
    const read = await ada.call("GET", `/api/desk/people/${ids.jordan}/visits`, { from: "/desk/people" });
    const v = read.body?.visits?.[0];
    const lines = (v?.lines ?? []).map((l) => l.text);
    const gameName = (await one("SELECT name FROM leagues WHERE id = $1", [L])).name;
    for (const want of ["ZT Survivor 51, Castaways", "ZT Survivor 51, Episode 5", `ZT Survivor 51, ${gameName}`, `Saved a pick in ${gameName}`, "Wrote in the couch chat", "Said they've seen Episode 5 of ZT Survivor 51", "Signed in"]) check(lines.includes(want), want, lines);
    check(lines.filter((l) => l === "ZT Survivor 51, Castaways").length === 1, "a page and its other side are one");
    check(v?.devices.includes("Android phone") && read.body.here === true, "on what, and that they're here now", v?.devices);
    check(v.lines.every((l, i) => !i || l.at <= v.lines[i - 1].at), "newest first");
    const whole = JSON.stringify(read.body);
    const cast = st.castaways.flatMap((c) => [c.name, c.id]);
    check(!whole.includes("zqx") && !cast.some((c) => whole.includes(c)), "not a word they wrote, nor a castaway, anywhere in it");
    check(!/lineup saved|claim|voted out|went home/i.test(whole), "nor which kind of move, nor what happened");
    const here = await ada.call("GET", "/api/desk/people/here", { from: "/desk/people" });
    check(here.body.here.some((p) => p.id === ids.jordan && p.on === "Home") && !here.body.here.some((p) => p.id === ids.ada), "Here now: them and where; not you", here.body);
    // The admin's own, and somebody with nothing.
    check((await ada.call("GET", `/api/desk/people/${ids.ada}/visits`)).body.you === true, "your own opens too");
    check((await ada.call("GET", "/api/desk/people/nobody/visits")).status === 404, "nobody by that id: 404");

    console.log("\n== who may read it");
    for (const url of [`/api/desk/people/${ids.sam}/visits`, "/api/desk/people/here"]) {
      const asked = {
        player: (await sam.call("GET", url)).status,
        waiting: (await kit.call("GET", url)).status,
        out: (await fetch(BASE + url)).status,
        viewing: (await ada.call("GET", url, { cookie: `; gys_view_as=player.${ids.ada}` })).status,
        admin: (await ada.call("GET", url)).status,
      };
      check(asked.player === 403 && asked.waiting === 403 && asked.out === 401 && asked.viewing === 403 && asked.admin === 200, `${url.split("/").pop()}: a site admin, and nobody else`, asked);
    }

    console.log("\n== thirty days");
    await pool.query("INSERT INTO user_steps (user_id, at, until, step) VALUES ($1, now() - interval '31 days', now() - interval '31 days', '/home'), ($1, now() - interval '29 days', now() - interval '29 days', '/home')", [ids.sam]);
    const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "..", "src") } });
    await jiti("../../src/lib/server/visits.ts").pruneSteps();
    const old = await one("SELECT count(*) FILTER (WHERE at < now() - interval '30 days')::int AS gone, count(*) FILTER (WHERE at < now() - interval '28 days')::int AS kept FROM user_steps WHERE user_id = $1", [ids.sam]);
    check(old.gone === 0 && old.kept === 1, "past thirty days it's cleared, and not before", old);

    if (!args.includes("--api")) await screens({ ids, mo, sam });
  } finally {
    if (!args.includes("--keep")) {
      await pool.query(`DELETE FROM admin_changes WHERE user_id IN (SELECT id FROM "user" WHERE username IN ('zt_nd_ada', 'zt_nd_lou'))`);
      await pool.query(`DELETE FROM "user" WHERE username IN ('zt_nd_ada', 'zt_nd_lou', 'zt_nd_kit')`);
      await fixture.down(pool);
      await dropOwn();
    }
    await push.down();
    await pool.end();
  }
}

async function screens({ ids, mo, sam }) {
  console.log("\n== screens");
  for (const width of [390, 320]) {
    await mo.on("/home");
    await sam.on("/games");
    const b = await open({ user: "zt_nd_ada", pass: PASSWORD, width, height: 844, motion: "off" });
    const { page } = b;
    // A dev server makes each page the first time somebody opens it.
    page.setDefaultNavigationTimeout(150_000);
    const shot = async (name) => {
      await b.quiet();
      await page.screenshot({ path: path.join(out, `${name}-${width}.png`) });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(wide <= 0, `${name} at ${width}: nothing wider than the screen`, String(wide));
    };
    await page.goto(`${BASE}/desk/person/${ids.jordan}/visits`);
    await page.locator("[data-visit-line]").first().waitFor({ timeout: 60_000 });
    await shot("timeline");
    await page.locator("[data-desk-back]").click();
    await page.locator("[data-desk-person]").waitFor({ timeout: 60_000 });
    check((await page.locator("[data-desk-back]").getAttribute("data-desk-back")) === "People", `Back from the alert's page is them, and Back from there is People, at ${width}`);
    await page.locator("[data-desk-row=visits]").scrollIntoViewIfNeeded();
    await shot("person");
    await page.goto(`${BASE}/desk/people`);
    await page.locator("[data-here=Mo]").waitFor({ timeout: 60_000 });
    await shot("people");
    await page.locator("[data-here=Mo]").click();
    await page.locator("[data-visit-line]").first().waitFor({ timeout: 60_000 });
    check((await page.locator("[data-desk-back]").getAttribute("data-desk-back")) === "People", `from Here now at ${width}, Back is People`);
    await page.goto(`${BASE}/settings?page=notifications`);
    await page.locator("[data-row=moment-arrivals]").waitFor({ timeout: 60_000 });
    await shot("notifications");
    await page.goto(`${BASE}/about`);
    await page.locator("[data-about-part=seen]").scrollIntoViewIfNeeded();
    await shot("about");
    check(!b.errors.length, `no page errors at ${width}`, b.errors.slice(0, 4));
    await b.close();
    // Somebody with a couch: who sees what they watch.
    const c = await open({ user: "zt_nd_sam", pass: PASSWORD, width, height: 844, motion: "off" });
    await c.page.goto(`${BASE}/settings?page=privacy`, { timeout: 150_000 });
    await c.page.locator("[data-sees-site]").waitFor({ timeout: 60_000 });
    await c.page.locator("[data-sees-site]").scrollIntoViewIfNeeded();
    await c.quiet();
    await c.page.screenshot({ path: path.join(out, `sees-${width}.png`) });
    check(!c.errors.length, `Who sees what I watch at ${width}: no page errors`, c.errors.slice(0, 4));
    await c.page.goto(`${BASE}/desk/person/${ids.jordan}/visits`, { timeout: 150_000 });
    await c.page.getByText("The desk is for site admins").waitFor({ timeout: 60_000 });
    check((await c.page.locator("[data-visit-line]").count()) === 0, `a player at that address at ${width}: told it's for site admins`);
    await c.close();
  }
}

main()
  .catch((e) => {
    console.error(e);
    failures++;
  })
  .finally(() => {
    console.log(failures ? `\n${failures} FAILED` : "\nall passed");
    process.exit(failures ? 1 : 0);
  });
