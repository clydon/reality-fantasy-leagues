// Dev-only: what the site's admins can know of who's here (src/lib/server/whereabouts.ts, desk-crowd.ts; migrations 0542 and 0543), on a real server and database with this PC's own rooms, which say everybody's
// in a made-up place. Every push goes to fake-push.js, and with no Resend key an email is only written in the server's log.
//   1. A stranger comes from a search, makes an account on the page, and their phone says where it is: the alert and the email say so, and nobody's told an address on the net, nor is one written down.
//   2. The same visit is said once; another phone's is another; a phone that can't ask where it is keeps the last; an admin's hour as somebody says nothing.
//   3. Signed out, signed in, and the phones listed in Settings, as they were; the sign-in has no address.
//   4. A player, somebody signed out, and an admin viewing as a player are refused every read of it.
//   5. A public lobby's alert has the region; a friends' room's hasn't.
//   6. Pictures at 412 x 760 (<outDir>): a person, their visits, the list, everybody together. Made-up people in made-up places.
//
//   ARRIVALS_COUNT=zt_wt_ ARRIVALS_GROW_MS=1000 NEW_ACCOUNT_MAIL_MS=9000 LOBBY_REDDIT=off LOBBIES_KEY=<KEY below> ROOMS_URL=http://localhost:8798 npm run dev -- -p <port>      (on a copy)
//   BASE=http://localhost:<port> node scripts/dev-test/check-who-they-are.js <outDir> --log=<the server's log>      (WRANGLER: another checkout's, room-stage.js)
//
// Its people are zt_wt_ and go when it ends. Refuses a database that isn't on this machine, or has a real phone's push address in it. Prints PASS/FAIL; exit 1 on a finding.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fakePush = require("./fake-push");
const { rooms: start, Phone, open: openRoom } = require("./room-stage");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-who-they-are runs against a local database only");
const KEY = "check-who-they-are-its-own-key-01";
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
const LOG = args.find((a) => a.startsWith("--log="))?.slice(6);
if (!out || !LOG) throw new Error("usage: check-who-they-are.js <outDir> --log=<file>");
fs.mkdirSync(out, { recursive: true });

const PASSWORD = "zt-pass-12345";
const IP = "203.0.113.77";
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Somebody signed in by hand, on a phone of ours. */
async function phone(username, agent) {
  const headers = { "content-type": "application/json", origin: BASE, "x-forwarded-for": IP, "user-agent": agent };
  const r = await fetch(`${BASE}/api/auth/sign-in/username`, { method: "POST", headers, body: JSON.stringify({ username, password: PASSWORD }) });
  const cookie = r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const call = async (method, url, body, more = "") => {
    const x = await fetch(BASE + url, { method, headers: { ...headers, cookie: cookie + more, referer: `${BASE}/home` }, body: body && JSON.stringify(body) });
    return { status: x.status, body: await x.json().catch(() => null) };
  };
  return { ok: r.ok, cookie, call };
}
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

async function main() {
  const pool = new Pool({ connectionString: DB });
  const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
  const clear = () => pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_wt\\_%'`);
  if ((await one("SELECT count(*)::int AS n FROM push_subscriptions WHERE endpoint !~ '^http://(127\\.0\\.0\\.1|localhost)[:/]'")).n) throw new Error("that copy has real phones' push addresses in it: clear push_subscriptions first");
  const push = await fakePush.start();
  const r = await start({ port: 8798, vars: { SITES: `${BASE},http://phones.test`, LOBBIES: "yes", DESK_KEY: KEY, TEST_PLACE: JSON.stringify({ city: "Springfield", region: "Ohio", country: "US" }) } });
  try {
    await clear();
    await pool.query("DELETE FROM app_settings WHERE key = 'signups'");
    const { hashPassword } = await import("better-auth/crypto");
    const hash = await hashPassword(PASSWORD);
    const old = async (name, days = 40, role = null) => {
      const username = `zt_wt_${name.toLowerCase()}`;
      const id = `zt-wt-${name.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`;
      await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, approved, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, $5, true, now() - make_interval(days => $6), now())`, [id, name, `${name.toLowerCase()}@example.com`, username, role, days]);
      await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [crypto.randomUUID(), id, hash]);
      return id;
    };
    const ada = await old("Ada", 40, "admin");
    const rose = await old("Rose");
    await pool.query("INSERT INTO user_settings (user_id, tz) VALUES ($1, 'America/New_York')", [ada]);
    const s = push.subscription("ada");
    await pool.query("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES ($1, $2, $3, $4)", [ada, s.endpoint, s.p256dh, s.auth]);

    console.log("\n== a stranger, from a search");
    const at = fs.readFileSync(LOG, "utf8").length;
    const g = await open({ width: 412, height: 760 });
    await g.page.context().setExtraHTTPHeaders({ "x-forwarded-for": IP });
    await g.page.goto(`${BASE}/start/2`, { referer: "https://www.google.com/" });
    await g.page.locator("#you-name").fill("zt_wt_sam", { timeout: 90_000 });
    check((await g.page.evaluate(() => JSON.parse(localStorage.getItem("gys.from"))))?.site === "google.com", "the site they came from waits on their own phone");
    check((await one("SELECT count(*)::int AS n FROM user_about WHERE came_from IS NOT NULL")).n === 0, "and nobody's been told");
    await g.page.locator("#you-password").fill(PASSWORD);
    if (await g.page.locator("#you-password-again").count()) await g.page.locator("#you-password-again").fill(PASSWORD);
    await g.page.waitForTimeout(1_000);
    await g.page.locator("[data-who-go]").click();
    let row = null;
    for (let i = 0; i < 60 && !row; i++) (await wait(500), (row = await one(`SELECT a.*, u.id FROM user_about a JOIN "user" u ON u.id = a.user_id WHERE u.username = 'zt_wt_sam'`)));
    check(row?.town === "Springfield" && row.region === "Ohio" && row.country === "US" && row.locale === "en-US" && row.came_from === "google.com" && row.device && !row.app, "the account made, their phone says where it is, its language, what it is and how they came", row);
    await g.page.waitForTimeout(1_500);
    check(await g.page.evaluate(() => localStorage.getItem("gys.from") === null), "and lets go of where they came from");
    for (let i = 0; i < 30 && !push.of("ada").length; i++) await wait(500);
    const heard = push.of("ada");
    check(heard.length === 1 && /^\d+:\d\d [AP]M\. From a Google search\. Springfield, Ohio, on an? .+$/.test(heard[0].body), "the alert says so", heard);
    await wait(11_000);
    const mail = fs.readFileSync(LOG, "utf8").slice(at);
    check(/They came from a Google search\./.test(mail) && /Springfield, Ohio, on an? [\w ]+\. English \(United States\)\./.test(mail), "and the email");
    check(!mail.includes(IP) && !JSON.stringify(heard).includes(IP), "with no address on the net in either");
    const sam = row.id;
    const visits = async (id) => (await one("SELECT count(*)::int AS n FROM visit_about WHERE user_id = $1", [id])).n;
    await g.page.goto(`${BASE}/start/3`);
    await g.page.waitForTimeout(3_000);
    check((await visits(sam)) === 1, "the same visit's said once, whatever else they open", await visits(sam));
    check(!g.errors.filter((e) => !/404|favicon|401 \(Unauthorized\) .*\/api\/me\/home/.test(e)).length, "no page errors", g.errors);
    await g.close();

    console.log("\n== what's kept, and what isn't");
    const p1 = await phone("zt_wt_sam", ANDROID);
    const say = (p, more = {}) => p.call("POST", "/api/me/where", { place: { town: "Springfield", region: "Ohio", country: "US" }, locale: "en-US", tz: "America/New_York", app: true, ...more });
    check((await say(p1)).status === 204 && (await visits(sam)) === 2, "another phone's is another visit");
    await say(p1);
    check((await visits(sam)) === 2, "said again in the same half hour, it isn't");
    await say(p1, { place: null, locale: "es-MX" });
    row = await one("SELECT town, region, locale, app, came_from FROM user_about WHERE user_id = $1", [sam]);
    check(row.town === "Springfield" && row.locale === "es-MX" && row.app && row.came_from === "google.com", "a phone that can't ask where it is hasn't moved, and how they came stays", row);
    await say(p1, { from: { site: "example.com", ago: 1 } });
    check((await one("SELECT came_from FROM user_about WHERE user_id = $1", [sam])).came_from === "google.com", "nor can it be said over");
    const p2 = await phone("zt_wt_rose", ANDROID);
    await say(p2, { from: { site: "example.com", ago: 1 } });
    check((await one("SELECT came_from FROM user_about WHERE user_id = $1", [rose])).came_from === null, "somebody who was here already didn't come from anywhere");
    check((await one(`SELECT count(*)::int AS n FROM session WHERE "userId" = ANY($1) AND "ipAddress" IS NOT NULL`, [[sam, rose]])).n === 0 && (await one(`SELECT count(*)::int AS n FROM session WHERE "ipAddress" IS NOT NULL`)).n === 0, "no sign-in has an address on the net, now or from before");
    check((await one(`SELECT count(*)::int AS n FROM session WHERE "userId" = $1 AND "userAgent" LIKE '%Android%'`, [sam])).n === 1, "and each has its browser's name");
    const phones = await p1.call("GET", "/api/me/phones");
    check(phones.status === 200 && /Android phone/.test(JSON.stringify(phones.body)), "so Settings lists the phones as it did", phones);
    const outOf = await p1.call("POST", "/api/auth/sign-out", {});
    check(outOf.status === 200 && (await p1.call("GET", "/api/me")).status === 401, "signed out is out", outOf.status);
    check((await phone("zt_wt_sam", IPHONE)).ok, "and signed in again is in");

    console.log("\n== who may read it");
    const admin = await phone("zt_wt_ada", ANDROID);
    const reads = ["/api/desk/people", "/api/desk/people/crowd", `/api/desk/people/${sam}`, `/api/desk/people/${sam}/visits`];
    for (const url of reads) {
      const [yes, no, nobody] = [await admin.call("GET", url), await p2.call("GET", url), await fetch(BASE + url)];
      check(yes.status === 200 && /Ohio/.test(JSON.stringify(yes.body)) && no.status === 403 && nobody.status === 401, `${url.replace(sam, "<id>")}: a site admin, and nobody else`, [yes.status, no.status, nobody.status]);
    }
    const home = await p2.call("GET", "/api/me/home");
    check(home.status === 200 && !/Springfield|Ohio/.test(JSON.stringify(home.body)), "nothing of it's in anybody's own Home");
    const act = await admin.call("POST", `/api/desk/people/${rose}/act`, { why: "check" });
    if (act.status === 200) {
      const before = await visits(rose);
      const as = (await one(`SELECT token FROM session WHERE "userId" = $1 AND "impersonatedBy" IS NOT NULL ORDER BY "createdAt" DESC LIMIT 1`, [rose]))?.token;
      check(!!as && (await one(`SELECT "ipAddress" AS ip FROM session WHERE token = $1`, [as])).ip === null && (await visits(rose)) === before, "an admin's hour as somebody has no address either");
    } else console.log(`  (acting as somebody not tried here: ${act.status})`);

    console.log("\n== the party game");
    await wait(2_000);
    push.clear();
    const game = { event: "401873137", league: "football/nfl", mode: "live", starts: Date.now() + 600_000, teams: [["Patriots", "002a5c"], ["Jets", "125740"]] };
    const riley = await new Phone(r, { ip: "10.1.0.1", name: "Riley" }).lobby(game);
    await wait(3_000);
    const lobby = push.of("ada").filter((x) => /Patriots/.test(x.title));
    check(lobby.length === 1 && lobby[0].title === "Riley's in Patriots at Jets, from Ohio", "a public lobby's says the region", push.of("ada"));
    await openRoom(r, { mode: "live" });
    await wait(3_000);
    const room = push.of("ada").find((x) => /friends' room/.test(x.title));
    check(room && !/Ohio/.test(JSON.stringify(room)), "a friends' room's doesn't", room);
    riley.drop();

    console.log("\n== pictures");
    // Made-up people, so there's a crowd to draw.
    const PEOPLE = [["Mo", 2, "Dayton", "Ohio", "US", "Android phone · Chrome", true, "en-US", "reddit.com"], ["Kim", 3, "Boise", "Idaho", "US", "iPhone · Safari", false, "en-US", "google.com"], ["Dev", 5, "Toronto", "Ontario", "CA", "Windows computer · Chrome", false, "en-CA", ""], ["Lou", 30, "Salem", "Oregon", "US", "iPhone · Safari", true, "en-US", null], ["Ivy", 30, "Austin", "Texas", "US", "Android phone · Chrome", true, "es-MX", null], ["Gus", 60, "Akron", "Ohio", "US", "iPad · Safari", false, "en-US", null], ["Zed", 80]];
    const hours = [19, 20, 20, 20, 21, 21, 21, 21, 22, 22, 12, 8, 7, 23, 13, 18];
    for (const [i, [name, days, town, region, country, device, app, locale, site]] of PEOPLE.entries()) {
      const id = await old(name, days);
      if (town) await pool.query("INSERT INTO user_about (user_id, town, region, country, device, app, locale, came_from) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)", [id, town, region, country, device, app, locale, site]);
      if (days < 7) await pool.query("INSERT INTO new_accounts (user_id, made_at, way, told_at, mailed_at) VALUES ($1, now() - make_interval(days => $2), 'password', now(), now())", [id, days]);
      for (const [k, h] of hours.entries()) if ((k + i) % 3) await pool.query("INSERT INTO user_steps (user_id, at, until, device, step) VALUES ($1, ((current_date - $2::int) + make_interval(hours => $3)) AT TIME ZONE 'America/New_York', ((current_date - $2::int) + make_interval(hours => $3, mins => 9)) AT TIME ZONE 'America/New_York', 'Android phone', '/home')", [id, k + 1, h]);
    }
    await pool.query("UPDATE \"user\" SET name = 'Sam' WHERE id = $1", [sam]);
    const a = await open({ user: "zt_wt_ada", pass: PASSWORD, width: 412, height: 760 });
    const shot = async (url, ready, name, full = false) => {
      await a.page.goto(BASE + url);
      await a.page.locator(ready).first().waitFor({ timeout: 90_000 });
      await a.page.waitForTimeout(1_500);
      const file = path.join(out, `${name}.png`);
      await a.page.screenshot({ path: file, fullPage: full });
      check((await a.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `${name}: nothing wider than the phone`);
      console.log(`  ${file}`);
    };
    await shot(`/desk/person/${sam}`, "[data-about=some]", "person");
    await shot(`/desk/person/${sam}/visits`, "[data-about=some]", "visits");
    await shot("/desk/people", "[data-people-list]", "people");
    await shot("/desk/crowd", "[data-crowd-tally]", "crowd", true);
    await a.page.locator('[data-hour="12"]').click();
    check(/^Noon/.test(await a.page.locator("[data-crowd-hour]").innerText()), "an hour tapped says its own");
    for (const width of [360, 320]) {
      await a.page.setViewportSize({ width, height: 760 });
      check((await a.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `everybody together fits ${width}`);
    }
    check(!a.errors.filter((e) => !/ERR_FAILED|404/.test(e)).length, "no page errors", a.errors);
    await a.close();
  } finally {
    await r.close(true);
    await clear().catch((e) => console.error("clearing:", e.message));
    await push.down();
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nall passed");
  process.exit(failures ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
