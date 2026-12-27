// Dev-only: anybody can make an account, and the site's admins hear of it; and of somebody in the party game (src/lib/server/sign-ups.ts, newcomers.ts, new-accounts.ts, party-came.ts). On a real server
// and a real database, by the routes a phone uses; every push goes to fake-push.js, and with no Resend key every email is only written in the server's own log. Nothing reaches a real phone or inbox.
//   1. One made on a couch's invite is let straight in; its admin's phone hears once, with whose invite it was, and not again as they come in; one email, saying the same; no address in either.
//   2. Ten from one connection, and the next is told so and isn't made; another connection's is; all of them are for the next email, an hour on.
//   3. The day's letters gone: an account with an address is made all the same, and Settings says why there's no letter. A new password's link still goes.
//   4. Our AI: what a new account's asked for today counted, on the real tables; a show of theirs held, saying so on its page; a flag or a pasted answer on a season others are on refused.
//   5. The party game: our server's address takes nothing without the key; --rooms: this PC's own rooms (wrangler), a public lobby's alert with its letters, a friends' room's with no name in it.
//   6. Pictures at 412 x 760 (<outDir>): the desk's Who gets in, Notifications, the email, a limit met as somebody makes an account, and a show that's on hold.
//
//   DB=<a copy>; NEWCOMERS_FROM=<now, as ISO> ARRIVALS_COUNT=zt_np_ ARRIVALS_GROW_MS=1000 NEW_ACCOUNT_SETTLE_MS=600 NEW_ACCOUNT_MAIL_MS=2500 LOBBIES_KEY=<this file's KEY> npm run dev -- -p <port>
//   BASE=http://localhost:<port> node scripts/dev-test/check-new-people.js <outDir> --log=<the server's log> [--rooms]
//
// Its people are zt_np_ and go when it ends. It refuses a database that isn't on this machine, or that has a real phone's push address in it. Prints PASS/FAIL; exit 1 on a finding.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fakePush = require("./fake-push");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-new-people runs against a local database only");
const KEY = "check-new-people-its-own-key-0123";
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
const LOG = args.find((a) => a.startsWith("--log="))?.slice(6);
if (!out || !LOG || !process.env.NEWCOMERS_FROM) throw new Error("usage: NEWCOMERS_FROM=<iso> check-new-people.js <outDir> --log=<file> [--rooms]");
fs.mkdirSync(out, { recursive: true });
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });

const PASSWORD = "zt-pass-12345";
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const said = () => fs.readFileSync(LOG, "utf8");
/** The letters written in the server's log since `from`: { to, subject, text }. */
const letters = (from) => [...said().slice(from).matchAll(/\[auth email[^\]]*\]\r?\nTo: (.*)\r?\nSubject: (.*)\r?\n([\s\S]*?)Game Your Show/g)].map(([, to, subject, text]) => ({ to, subject, text }));

const cookiesOf = (r) => r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
/** Somebody makes an account, from a page and a connection. */
async function signUp(username, { page = "/start/2", ip = "203.0.113.1", email } = {}) {
  const r = await fetch(`${BASE}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE, referer: BASE + page, "x-forwarded-for": ip },
    body: JSON.stringify({ name: username, username, email: email ?? `${username}.aaaaaa@no-email.invalid`, password: PASSWORD, callbackURL: "/" }),
  });
  const body = await r.json().catch(() => null);
  const cookie = cookiesOf(r);
  const call = async (method, url, b, h = {}) => {
    const x = await fetch(BASE + url, { method, headers: { cookie, origin: BASE, referer: `${BASE}/home`, "x-forwarded-for": ip, ...(b && { "content-type": "application/json" }), ...h }, body: b && JSON.stringify(b) });
    return { status: x.status, body: await x.json().catch(() => null) };
  };
  return { status: r.status, body, call, id: body?.user?.id, cookie };
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
  const { placeholderEmail } = jiti("../../src/lib/no-email.ts");
  const clear = async () => {
    await pool.query(`DELETE FROM shows WHERE slug LIKE 'zt-np-%'`);
    await pool.query(`DELETE FROM couches WHERE name = 'ZT Movie Night'`);
    await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_np\\_%'`);
    await pool.query("DELETE FROM letters_sent");
  };
  const real = await one("SELECT count(*)::int AS n FROM push_subscriptions WHERE endpoint !~ '^http://(127\\.0\\.0\\.1|localhost)[:/]'");
  if (real.n) throw new Error("that copy has real phones' push addresses in it: clear push_subscriptions first");
  const push = await fakePush.start();
  let rooms = null;
  try {
    await clear();
    const { hashPassword } = await import("better-auth/crypto");
    const hash = await hashPassword(PASSWORD);
    const old = async (username, name, role = null) => {
      const id = `${username.replace(/_/g, "-")}-${crypto.randomUUID().slice(0, 8)}`;
      await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, approved, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, $5, true, now() - interval '40 days', now())`, [id, name, `${username}@example.com`, username, role]);
      await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [crypto.randomUUID(), id, hash]);
      return id;
    };
    const ada = await old("zt_np_ada", "Ada", "admin");
    const rose = await old("zt_np_rose", "Rose");
    await pool.query("INSERT INTO user_settings (user_id, tz) VALUES ($1, 'America/New_York')", [ada]);
    const s = push.subscription("ada");
    await pool.query("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES ($1, $2, $3, $4)", [ada, s.endpoint, s.p256dh, s.auth]);
    const couch = (await one("INSERT INTO couches (name, created_by) VALUES ('ZT Movie Night', $1) RETURNING id", [rose])).id;
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, 'owner', 'couch')", [couch, rose]);
    await pool.query("INSERT INTO couch_invites (code, couch_id, created_by) VALUES ('ZTNP22', $1, $2) ON CONFLICT (code) DO UPDATE SET couch_id = $1, created_by = $2", [couch, rose]);
    // Whoever else runs this copy isn't written to: only Ada's emails are in the log to read.
    await pool.query("DELETE FROM app_settings WHERE key = 'signups'");

    console.log("\n== one made on an invite");
    let at = said().length;
    const sam = await signUp("zt_np_sam", { page: "/join/ZTNP22?welcome=1", ip: "203.0.113.2", email: "sam-np@example.com" });
    check(sam.status === 200 && (await one(`SELECT approved FROM "user" WHERE id = $1`, [sam.id])).approved === true, "made, and let straight in, with nothing set for who gets in", sam.body);
    await sam.call("GET", "/api/me");
    await wait(6_000);
    const heard = push.of("ada");
    check(heard.length === 1 && heard[0].title === "zt_np_sam made an account" && /^\d+:\d\d [AP]M\. Rose’s invite to ZT Movie Night$/.test(heard[0].body), "her phone hears once, with whose invite, though they've come in since", heard);
    check(heard[0]?.url === `/desk/person/${sam.id}`, "and a tap is their page", heard[0]?.url);
    let mail = letters(at).filter((m) => m.to === "zt_np_ada@example.com");
    check(mail.length === 1 && mail[0].subject === "zt_np_sam made an account" && mail[0].text.includes("Rose’s invite to ZT Movie Night") && mail[0].text.includes(`/desk/person/${sam.id}`), "one email, the same, with the way there", mail);
    check(!/sam-np@/.test(mail[0]?.text ?? "") && !/sam-np@/.test(JSON.stringify(heard)), "and the address they gave is in neither");
    check(letters(at).some((m) => m.to === "sam-np@example.com" && m.subject === "Confirm your email"), "theirs asks whether the address is theirs");

    console.log("\n== a lot of them");
    push.clear();
    at = said().length;
    const from = [];
    for (let i = 0; i < 11; i++) from.push(await signUp(`zt_np_f${i}`, { ip: "203.0.113.9", email: placeholderEmail(`zt_np_f${i}`) }));
    check(from.slice(0, 10).every((x) => x.status === 200), "ten from one connection", from.map((x) => x.status));
    check(from[10].status === 429 && /a lot of new people from one place/.test(from[10].body.message) && !(await one(`SELECT 1 FROM "user" WHERE username = 'zt_np_f10'`)), "the eleventh is told so, and isn't made", from[10].body);
    const kim = await signUp("zt_np_kim", { ip: "203.0.113.10", email: placeholderEmail("zt_np_kim") });
    check(kim.status === 200, "and another connection's is", kim.body);
    await wait(6_000);
    const lots = push.of("ada");
    check(lots.length >= 1 && lots.length <= 6 && new Set(lots.map((x) => x.tag)).size === 1 && /and 9 more made accounts|and \d+ more (made accounts|are here)$/.test(lots[lots.length - 1].title), "her phone has them as one alert, grown", lots.map((x) => x.title));
    check(!letters(at).some((m) => m.to === "zt_np_ada@example.com") && (await one("SELECT count(*)::int AS n FROM new_accounts WHERE mailed_at IS NULL")).n === 11, "and the eleven are for one email, an hour after the last");
    const { mailNewAccounts } = jiti("../../src/lib/server/new-accounts.ts");
    const print = console.log;
    const wrote = [];
    console.log = (...x) => wrote.push(x.join(" "));
    const n = await mailNewAccounts(Date.now() + 61 * 60_000).finally(() => (console.log = print));
    check((n === 11 || n === 0) && wrote.filter((x) => /Subject: 11 people made accounts/.test(x)).length >= (n ? 1 : 0), "which it is", { n, wrote: wrote.length });

    console.log("\n== the day's letters");
    await pool.query("INSERT INTO letters_sent (day, kind, n) VALUES ((now() AT TIME ZONE 'UTC')::date, 'confirm', 30) ON CONFLICT (day, kind) DO UPDATE SET n = 30");
    at = said().length;
    const dev = await signUp("zt_np_dev", { ip: "203.0.113.11", email: "dev-np@example.com" });
    check(dev.status === 200 && !letters(at).some((m) => m.to === "dev-np@example.com"), "all gone: the account's made, and no letter's sent", dev.body);
    const again = await dev.call("POST", "/api/me/email");
    check(again.status === 429 && /all the emails we can today/.test(again.body.error), "Settings says why", again);
    await fetch(`${BASE}/api/auth/request-password-reset`, { method: "POST", headers: { "content-type": "application/json", origin: BASE, "x-forwarded-for": "203.0.113.11" }, body: JSON.stringify({ email: "dev-np@example.com" }) });
    await wait(1_500);
    check(letters(at).some((m) => m.to === "dev-np@example.com" && m.subject === "Your new password"), "and a new password's link still goes");

    console.log("\n== our AI, and what's everybody's");
    const N = jiti("../../src/lib/server/newcomers.ts");
    const ask = (user, k, season = null, trigger = "person") => pool.query("INSERT INTO ai_usage (feature, way, trigger, user_id, season_id, ok) SELECT 'zt-np', 'bot', $3, $1, $2::uuid, true FROM generate_series(1, $4)", [user, season, trigger, k]);
    check((await N.isNew(kim.id)) && !(await N.isNew(rose)) && !(await N.isNew(ada)), "somebody by themselves is new; nobody from before is");
    await sam.call("POST", "/api/couches/join", { code: "ZTNP22" });
    check(!(await N.isNew(sam.id)), "and nobody who's on a couch with somebody from before");
    const show = (await one("INSERT INTO shows (slug, name, kind) VALUES ('zt-np-show', 'Lighthouse Keepers', 'competition') RETURNING id")).id;
    const season = (await one("INSERT INTO show_seasons (show_id, season_number, status) VALUES ($1, 1, 'airing') RETURNING id", [show])).id;
    await pool.query("INSERT INTO show_follows (user_id, season_id, following) VALUES ($1, $2, true)", [kim.id, season]);
    await ask(kim.id, 5);
    check(!(await N.askedOut(kim.id)), "five asked for: there's one more");
    await ask(kim.id, 1);
    check(await N.askedOut(kim.id), "six, and that's her day's");
    check(!(await N.askedOut(dev.id)) && !(N.forgetHeld(), await N.heldNow()).seasons.size, "nobody else's, and the clock goes on with theirs");
    await ask(null, 6, season, "schedule");
    N.forgetHeld();
    const held = await N.heldNow();
    check((await N.askedOut(dev.id)) && held.seasons.has(season), "with six more looked up for a show only she's on, new people have had theirs", [...held.seasons]);
    const shared = (await one("SELECT f.season_id AS id FROM show_follows f WHERE f.following AND f.season_id <> $1 LIMIT 1", [season]))?.id;
    if (shared) {
      check(!held.seasons.has(shared), "a season somebody from before is on isn't held");
      const flag = await kim.call("POST", `/api/seasons/${shared}/disputes`, { episode: 1, reason: "missing", note: "zt" });
      check(flag.status === 403 && /new account can’t change it yet/.test(flag.body.error), "nor hers to say what happened on", flag);
    }
    // Her show, being got ready, with nothing more for her today. (A bot that says it's up: x-gys-bot's stand-in is never asked.)
    await pool.query("INSERT INTO season_fills (season_id, started_by, episodes) VALUES ($1, $2, true)", [season, kim.id]);
    const bot = await require("./fake-bot").start({ answer: () => "{}" });
    await kim.call("POST", `/api/seasons/${season}/fill`, { action: "go" }, { "x-gys-bot": bot.url });
    await wait(4_000);
    const fill = await kim.call("GET", `/api/seasons/${season}/fill`);
    check(!bot.asked.length && fill.body?.away && /all our bot can do for new people today/.test(fill.body.message ?? ""), "her show's on hold and says so, and our bot wasn't asked", { asked: bot.asked.length, ...fill.body });
    await bot.close();

    console.log("\n== the party game");
    push.clear();
    const came = (key, body) => fetch(`${BASE}/api/rooms/came`, { method: "POST", headers: { "content-type": "application/json", ...(key && { authorization: `Bearer ${key}` }) }, body: JSON.stringify(body) });
    const is = { event: "401873137", teams: ["Patriots", "Jets"], at: 1, open: true, letters: "KQRM", name: "Riley" };
    check((await came(null, { came: [is] })).status === 404 && (await came("wrong-key-0123456789-abcdef", { came: [is] })).status === 404 && (await came(sam.cookie, { came: [is] })).status === 404, "nobody without the key is heard");
    await wait(2_500);
    check(!push.of("ada").length, "and her phone's quiet");
    if (args.includes("--rooms")) {
      const { rooms: start, Phone, open: openRoom } = require("./room-stage");
      rooms = await start({ port: 8797, vars: { SITES: `${BASE},http://phones.test`, LOBBIES: "yes", DESK_KEY: KEY } });
      const game = { event: "401873137", league: "football/nfl", mode: "live", starts: Date.now() + 600_000, teams: [["Patriots", "002a5c"], ["Jets", "125740"]] };
      const riley = await new Phone(rooms, { ip: "10.1.0.1", name: "Riley" }).lobby(game);
      await wait(3_000);
      let got = push.of("ada");
      check(got.length === 1 && got[0].title === "Riley's in Patriots at Jets" && got[0].url === `/${riley.s.meta.letters}`, "somebody in a public lobby: who, and straight in by its letters", got);
      const mo = await new Phone(rooms, { ip: "10.1.0.2", name: "Mo" }).lobby(game);
      await wait(3_000);
      got = push.of("ada");
      check(got.length === 2 && got[1].title === "Riley and Mo are in Patriots at Jets" && got[1].quiet && got[1].tag === got[0].tag, "the next is the same alert, grown quietly", got);
      push.clear();
      const { code } = await openRoom(rooms, { mode: "live" });
      await wait(3_000);
      got = push.of("ada");
      check(got.length === 1 && /^A friends' room is open for .+ at .+$/.test(got[0].title) && /One person's in it$/.test(got[0].body) && got[0].url === "/play" && !JSON.stringify(got).includes(code), "a friends' room: that there's one, and nothing to get in by", got);
      mo.drop();
      riley.drop();
    } else {
      check((await came(KEY, { came: [is] })).status === 200, "the rooms are");
      await wait(2_500);
      const got = push.of("ada");
      check(got.length === 1 && got[0].title === "Riley's in Patriots at Jets" && got[0].url === "/KQRM", "and her phone says who, and goes straight in", got);
    }

    console.log("\n== pictures");
    const { newAccountsLetter } = jiti("../../src/lib/new-account.ts");
    const { letter } = jiti("../../src/lib/server/letter.ts");
    const now = Date.now();
    const m = newAccountsLetter([{ userId: "x", name: "Sam", at: now, way: "password", invited: true, from: "Rose", to: "Movie Night", waiting: false }], "America/New_York");
    const some = newAccountsLetter(["Sam", "Mo", "Kim", "Dev"].map((name, i) => ({ userId: name, name, at: now - i * 700_000, way: i === 1 ? "google" : "password", invited: i !== 2, from: "Rose", to: "Movie Night", waiting: false })), "America/New_York");
    const shots = [];
    const shoot = async (page, name) => {
      const file = path.join(out, `${name}.png`);
      await page.screenshot({ path: file });
      shots.push(file);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(wide <= 0, `${name}: nothing wider than the phone`, wide);
    };
    const a = await open({ user: "zt_np_ada", pass: PASSWORD, width: 412, height: 760 });
    await a.page.goto(`${BASE}/desk/settings`);
    await a.page.locator('[data-desk-row="signups"], [data-row="signups"], button:has-text("Who gets in")').first().click({ timeout: 60_000 });
    await a.page.locator('[data-signups="open"]').waitFor();
    await a.page.waitForTimeout(1200);
    await shoot(a.page, "desk-who-gets-in");
    await a.page.goto(`${BASE}/settings?page=notifications`);
    const row = a.page.getByText("Somebody's here", { exact: true }).first();
    await row.waitFor({ timeout: 60_000 });
    await row.scrollIntoViewIfNeeded();
    await a.page.waitForTimeout(800);
    await shoot(a.page, "notifications");
    check(await a.page.evaluate(() => localStorage.getItem("gys.ours") === "1"), "and her phone's marked as one of ours");
    for (const [name, x] of [["email-one", m], ["email-several", some]]) {
      await a.page.setContent(letter({ lines: x.lines, button: x.button, url: "https://www.gameyourshow.com/desk", small: x.small }).html);
      await shoot(a.page, name);
    }
    check(!a.errors.length, "no page errors", a.errors);
    await a.close();
    const k = await open({ width: 412, height: 760, headers: { "x-gys-check": "1" } });
    await k.page.context().addCookies(kim.cookie.split("; ").map((c) => ({ name: c.slice(0, c.indexOf("=")), value: decodeURIComponent(c.slice(c.indexOf("=") + 1)), url: BASE })));
    await k.page.goto(`${BASE}/show/${season}/episodes`);
    await k.page.locator("[data-ready-chip]", { hasText: "On hold for now" }).click({ timeout: 60_000 });
    await k.page.getByText(/all our bot can do for new people today/).first().waitFor({ timeout: 60_000 }).then(
      () => check(true, "her show's page says it"),
      () => check(false, "her show's page says it")
    );
    await k.page.waitForTimeout(800);
    await shoot(k.page, "show-on-hold");
    await k.close();
    const g = await open({ width: 412, height: 760 });
    await g.page.context().setExtraHTTPHeaders({ "x-forwarded-for": "203.0.113.9" });
    await g.page.goto(`${BASE}/start/2`);
    await g.page.locator("#you-name").fill("zt_np_late", { timeout: 60_000 });
    await g.page.locator("#you-password").fill(PASSWORD);
    if (await g.page.locator("#you-password-again").count()) await g.page.locator("#you-password-again").fill(PASSWORD);
    await g.page.waitForTimeout(1200);
    await g.page.locator("[data-who-go]").click();
    await g.page.getByText(/a lot of new people from one place/).waitFor({ timeout: 30_000 }).then(
      () => check(true, "somebody the limit stops is told so, on the page"),
      () => check(false, "somebody the limit stops is told so, on the page")
    );
    await shoot(g.page, "sign-up-limit");
    await g.close();
    console.log(shots.map((x) => `  ${x}`).join("\n"));
  } finally {
    await rooms?.close(true);
    await pool.query("DELETE FROM ai_usage WHERE feature = 'zt-np'");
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
module.exports = { KEY };
