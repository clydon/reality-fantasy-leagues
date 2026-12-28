// Dev-only: how far people get, counted, and the desk's page of it (src/lib/steps.ts, step.ts, server/steps.ts, new/desk/stops.tsx; migration 0552), on a real server and database.
//   1. A stranger's own phone makes an account: seen, then made, once each, by one number that's in the tab and nowhere else.
//   2. What isn't counted: a site admin, a check's account, a robot, a step that isn't on the list, more than so many a minute.
//   3. A made-up month whose answer's known: the page says it, by day and by show; who may read it.
//   4. The thirty days: the visits' numbers go, and the counts by day are what's left; a second run changes nothing.
//   5. Pictures at 412 x 760 (<outDir>): the made-up week, one path each, one with almost nobody, and the row that opens it.
//
//   ARRIVALS_COUNT=zt_stop_ npm run dev -- -p <port>      (on a copy of its own: it empties step_visits, step_days and new_accounts first)
//   BASE=http://localhost:<port> AUTH_DATABASE_URL=<that copy> node scripts/dev-test/check-stops.js <outDir>
//
// Its people are zt_stop_ and zt_other_ and go when it ends. Refuses a database that isn't on this machine. Prints PASS/FAIL; exit 1 on a finding.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-stops runs against a local database only");
const out = process.argv[2];
if (!out) throw new Error("usage: check-stops.js <outDir>");
fs.mkdirSync(out, { recursive: true });

const PASSWORD = "zt-pass-12345";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const number = () => crypto.randomBytes(12).toString("hex");

async function main() {
  const pool = new Pool({ connectionString: DB });
  const all = async (sql, p) => (await pool.query(sql, p)).rows;
  const clear = () => pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_stop\\_%' OR username LIKE 'zt\\_other\\_%'`);
  try {
    await clear();
    await pool.query("TRUNCATE step_visits, step_days, new_accounts");
    await pool.query("DELETE FROM app_settings WHERE key = 'signups'");
    const { hashPassword } = await import("better-auth/crypto");
    const hash = await hashPassword(PASSWORD);
    const person = async (username, { days = 40, role = null, way = null } = {}) => {
      const id = `${username.replace(/_/g, "-")}-${number().slice(0, 8)}`;
      await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, approved, "createdAt", "updatedAt") VALUES ($1, 'Sam', $2, true, $3, $3, $4, true, now() - make_interval(days => $5), now())`, [id, `${username}@example.com`, username, role, days]);
      await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [crypto.randomUUID(), id, hash]);
      if (way) await pool.query("INSERT INTO new_accounts (user_id, made_at, way, told_at, mailed_at) VALUES ($1, now() - make_interval(days => $2), $3, now(), now())", [id, days, way]);
      return id;
    };
    await person("zt_stop_ada", { role: "admin" });
    await person("zt_stop_rose");
    await person("zt_other_dev");
    const signIn = async (username) => {
      const r = await fetch(`${BASE}/api/auth/sign-in/username`, { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify({ username, password: PASSWORD }) });
      return r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    };
    const say = (body, { cookie = "", agent = ANDROID, origin = BASE, from = "10.9.0.1" } = {}) => fetch(`${BASE}/api/party/steps`, { method: "POST", headers: { "content-type": "application/json", origin, "user-agent": agent, "x-forwarded-for": from, ...(cookie && { cookie }) }, body: JSON.stringify(body) }).then((r) => r.status);
    const kept = (visit) => all("SELECT step, show, hour, phone, member FROM step_visits WHERE visit = $1 ORDER BY step", [visit]);
    const [admin, rose, dev] = [await signIn("zt_stop_ada"), await signIn("zt_stop_rose"), await signIn("zt_other_dev")];

    console.log("\n== a stranger makes an account");
    const g = await open({ width: 412, height: 760 });
    // A person's own browser, as far as the page can tell.
    await g.page.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
    await (await g.page.context().newCDPSession(g.page)).send("Network.setUserAgentOverride", { userAgent: ANDROID });
    const beacons = [];
    g.page.on("request", (r) => r.url().endsWith("/api/party/steps") && beacons.push(r.postData()));
    await g.page.goto(`${BASE}/start/2`);
    await g.page.locator("#you-name").fill("zt_stop_sam", { timeout: 90_000 });
    const cookies = (await g.page.context().cookies()).map((c) => c.name).filter((n) => n !== "gys_beside" && n !== "gys_tour");
    const tab = await g.page.evaluate(() => ({ visit: JSON.parse(sessionStorage.getItem("gys.visit")), kept: Object.entries(localStorage).map(([k, x]) => k + x).join(" ") }));
    check(/^[0-9a-f]{24}$/.test(tab.visit?.id ?? "") && !tab.kept.includes(tab.visit.id), "the visit has a number, in the tab and not on the phone", tab);
    check(!cookies.length, "and no cookie", cookies);
    await g.page.reload();
    await g.page.locator("#you-name").fill("zt_stop_sam", { timeout: 90_000 });
    await g.page.locator("#you-password").fill(PASSWORD);
    if (await g.page.locator("#you-password-again").count()) await g.page.locator("#you-password-again").fill(PASSWORD);
    await g.page.waitForTimeout(1_000);
    await g.page.locator("[data-who-go]").click();
    let mine = [];
    for (let i = 0; i < 60 && mine.length < 2; i++) (await wait(500), (mine = await kept(tab.visit.id)));
    check(mine.length === 2 && mine[0].step === "account.password" && mine[1].step === "account.see" && mine.every((r) => r.phone && r.show === "" && r.hour.getMinutes() === 0), "seen and made, by the one visit, on a phone, to the hour", mine);
    check(beacons.length === 2, "each said once, though the page was opened again", beacons);
    check(!g.errors.filter((e) => !/404|favicon|401 \(Unauthorized\) .*\/api\/me\/home/.test(e)).length, "no page errors", g.errors);
    await g.close();

    console.log("\n== what's counted, and what isn't");
    const season = (await all(`SELECT id::text FROM show_seasons ORDER BY id LIMIT 2`)).map((r) => r.id);
    const V = Object.fromEntries(["twice", "member", "admin", "other", "robot", "site", "wrong", "gone", "nfl"].map((k) => [k, number()]));
    for (let i = 0; i < 3; i++) await say({ visit: V.twice, step: "lobby.join", show: season[0] });
    await say({ visit: V.twice, step: "lobby.join", show: season[1] });
    await say({ visit: V.member, step: "lobby.join" }, { cookie: rose });
    await say({ visit: V.admin, step: "lobby.join" }, { cookie: admin });
    await say({ visit: V.other, step: "lobby.join" }, { cookie: dev });
    await say({ visit: V.robot, step: "lobby.join" }, { agent: "Googlebot/2.1" });
    await say({ visit: V.site, step: "lobby.join" }, { origin: "https://example.com" });
    const no = await say({ visit: V.wrong, step: "lobby.nothing" });
    await say({ visit: V.gone, step: "lobby.join", show: "00000000-0000-4000-8000-000000000000" });
    await say({ visit: V.nfl, step: "lobby.join", show: "football/nfl" });
    const many = Array.from({ length: 140 }, number);
    for (const visit of many) await say({ visit, step: "lobby.join" }, { from: "10.9.0.7" });
    await wait(6_500);
    check((await kept(V.twice)).length === 2, "the same step again is one row, and another show's is its own", await kept(V.twice));
    check((await kept(V.member))[0]?.member === true, "signed in is yes, and not who");
    for (const [k, what] of [["admin", "a site admin"], ["other", "a check's account"], ["robot", "a robot"], ["site", "another site's page"], ["wrong", "a step that isn't on the list"]]) check(!(await kept(V[k])).length, `not counted: ${what}`, await kept(V[k]));
    check(no === 204, "and nobody's told of an error", no);
    check((await kept(V.gone))[0]?.show === "" && (await kept(V.nfl))[0]?.show === "football/nfl", "a show we haven't got is none; a league's is its own");
    const got = (await all("SELECT count(DISTINCT visit)::int AS n FROM step_visits WHERE visit = ANY($1)", [many]))[0].n;
    check(got >= 100 && got <= 120, "a hundred and twenty a minute from one connection, and no more", got);

    console.log("\n== a made-up month, whose answer's known");
    await pool.query("TRUNCATE step_visits, step_days");
    const named = await all(`SELECT ss.id::text, s.name || ' ' || ss.season_number AS name FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.name IN ('Survivor', 'The Traitors') AND s.kind IS DISTINCT FROM 'sport' AND ss.season_number IS NOT NULL ORDER BY s.name, ss.season_number DESC`);
    const A = named.find((x) => /^Survivor/.test(x.name)) ?? { id: season[0] };
    const B = named.find((x) => /^The Traitors/.test(x.name)) ?? { id: season[1] };
    let k = 0;
    /** `n` visits, `ago` days ago at noon Eastern (today's this hour), a computer one time in five. */
    const seed = async (n, ago, show, ...steps) => {
      for (let i = 0; i < n; i++) {
        const [visit, phone] = [number(), k++ % 5 !== 0];
        for (const s of steps)
          await pool.query(
            `INSERT INTO step_visits (visit, step, show, hour, phone, member) VALUES ($1, $2, $3, CASE WHEN $4::int = 0 THEN date_trunc('hour', now()) ELSE ((date_trunc('day', now() AT TIME ZONE 'America/New_York') - make_interval(days => $4::int) + interval '12 hours') AT TIME ZONE 'America/New_York') END, $5, false)`,
            [visit, s, /front|account|private\.make$/.test(s) && !show ? "" : /front|account/.test(s) ? "" : show, ago, phone]
          );
      }
    };
    const L = (...x) => x.map((s) => `lobby.${s}`);
    const P = (...x) => x.map((s) => `private.${s}`);
    // This week: 46 see the front page, 40 open a show (3 by its own link), 31 a lobby, 22 join, 9 pick, 3 only watch.
    await seed(6, 2, "", ...L("front"));
    await seed(3, 2, "", ...L("front"), "account.see", "account.password");
    await seed(9, 1, A.id, ...L("front", "show"));
    await seed(6, 3, A.id, ...L("front", "show", "open"));
    await seed(3, 3, B.id, ...L("front", "show", "open"));
    await seed(7, 2, A.id, ...L("front", "show", "open", "join"));
    await seed(3, 1, B.id, ...L("front", "show", "open", "join"));
    await seed(3, 1, A.id, ...L("show", "open", "join", "start", "finish"));
    await seed(1, 1, B.id, ...L("front", "show", "open", "join", "pick"));
    await seed(2, 1, A.id, ...L("front", "show", "open", "join", "pick", "start"));
    await seed(3, 2, A.id, ...L("front", "show", "open", "join", "pick", "start", "finish", "next"));
    await seed(2, 0, A.id, ...L("front", "show", "open", "join", "pick", "start", "finish", "keep"), "account.see", "account.password");
    await seed(1, 0, "football/nfl", ...L("front", "show", "open", "join", "pick", "start", "finish"));
    // And before this week, eleven who joined and stopped.
    await seed(11, 20, B.id, ...L("open", "join"));
    await seed(5, 1, A.id, ...P("make"));
    await seed(6, 2, A.id, ...P("make", "send"));
    await seed(4, 2, B.id, ...P("make", "send", "came", "start", "finish"));
    await seed(8, 3, "", "account.see");
    await seed(4, 3, "", "account.see", "account.google");
    await seed(4, 2, A.id, "load.offer", "load.begin");
    for (const [i, name] of ["mo", "kim", "lou", "ivy"].entries()) {
      const id = await person(`zt_stop_${name}`, { days: 3, way: i % 2 ? "google" : "password" });
      await pool.query("INSERT INTO user_days (user_id, day) VALUES ($1, (now() AT TIME ZONE 'America/New_York')::date - 3)", [id]);
      if (!i) await pool.query("INSERT INTO user_days (user_id, day) VALUES ($1, (now() AT TIME ZONE 'America/New_York')::date - 1)", [id]);
    }
    const ask = async (q, cookie = admin) => {
      const r = await fetch(`${BASE}/api/desk/people/stops?${q}`, { headers: { cookie } });
      return { status: r.status, body: await r.json() };
    };
    const week = (await ask("path=lobby&days=7")).body;
    const ns = (b) => b.rows?.map((r) => `${r.key} ${r.n}`).join(", ");
    check(ns(week) === "front 46, show 40, open 31, join 22, pick 9, start 11, finish 9, after 5", "each step has as many as got to it", ns(week));
    check(week.worst?.title === "More people stop at the picks than anywhere else", "where most of them stop", week.worst);
    check(week.worst?.line === "22 joined, 12 went on", "and in numbers: whoever only watched has gone on", week.worst);
    check(week.rows.find((r) => r.key === "show").before.on === 37 && week.rows[0].elsewhere === 3 && week.rows[0].stopped === 6, "three came by a link, and three made an account instead", week.rows.slice(0, 2));
    check(week.people === 49 && week.shows.length === 3 && week.shows.some((s) => s.name === "NFL"), "49 people, three shows", [week.people, week.shows]);
    const today = (await ask("path=lobby&days=1")).body;
    check(today.people === 3 && today.worst === null, "today's are today's, and too few to say", [today.people, today.worst]);
    const month = (await ask("path=lobby&days=30")).body;
    check(month.people === 60 && month.worst.key === "join" && month.rows.find((r) => r.key === "join").n === 33, "thirty days has the eleven before", month.worst);
    const one = (await ask(`path=lobby&days=7&show=${A.id}`)).body;
    check(ns(one) === "show 32, open 23, join 17, pick 7, start 10, finish 8, after 5", "one show's is its own", ns(one));
    const account = (await ask("path=account&days=7")).body;
    check(ns(account) === "see 17, made 9" && account.back.made === 4 && account.back.back === 1, "accounts, and one of four came back another day", account);
    const [no1, no2, no3] = [await ask("path=lobby&days=7", rose), await ask("path=lobby&days=7", ""), await ask("path=nothing&days=7")];
    check(no1.status === 403 && no2.status === 401 && no3.status === 400, "a site admin's to read, and nobody else's", [no1.status, no2.status, no3.status]);

    console.log("\n== pictures");
    const a = await open({ user: "zt_stop_ada", pass: PASSWORD, width: 412, height: 760 });
    const wide = () => a.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const shot = async (name, full = true) => {
      await a.page.locator("[data-desk-stops=ready]").waitFor({ timeout: 90_000 });
      await a.page.waitForTimeout(700);
      const file = path.join(out, `${name}.png`);
      await a.page.screenshot({ path: file, fullPage: full });
      check((await wide()) <= 0, `${name}: nothing wider than the phone`);
      console.log(`  ${file}`);
    };
    await a.page.goto(`${BASE}/desk/people`);
    await a.page.locator("[data-desk-row=stops]").waitFor({ timeout: 90_000 });
    await a.page.waitForTimeout(1_000);
    await a.page.screenshot({ path: path.join(out, "people.png") });
    await a.page.locator("[data-desk-row=stops]").click();
    await shot("week-first-view", false);
    await shot("week");
    check(/More people stop at the picks/i.test(await a.page.locator("[data-worst-said]").innerText()), "the page says it in words", await a.page.locator("[data-worst-said]").innerText());
    await a.page.locator(`[data-show="${A.id}"]`).click();
    await shot("one-show");
    for (const width of [390, 360, 320]) {
      await a.page.setViewportSize({ width, height: 760 });
      check((await wide()) <= 0, `it fits ${width}`);
    }
    await a.page.screenshot({ path: path.join(out, "week-320.png"), fullPage: true });
    await a.page.setViewportSize({ width: 412, height: 760 });
    for (const p of ["private", "account", "load"]) {
      await a.page.locator(`[data-path=${p}]`).click();
      await a.page.waitForFunction((x) => document.querySelector(`[data-path=${x}]`).getAttribute("aria-pressed") === "true", p);
      await shot(p === "load" ? "almost-nobody" : p);
    }
    await a.page.locator("[data-desk-back]").click();
    await a.page.waitForURL(/\/desk\/people$/);
    check(true, "Back is People");
    check(!a.errors.filter((e) => !/ERR_FAILED|404/.test(e)).length, "no page errors", a.errors);
    await a.close();

    console.log("\n== the thirty days");
    await pool.query("TRUNCATE step_visits, step_days");
    const old = number();
    await seed(4, 33, A.id, ...L("open", "join"));
    await seed(2, 33, B.id, ...L("open"));
    // One that opened both.
    for (const s of [A.id, B.id]) await pool.query("INSERT INTO step_visits VALUES ($1, 'lobby.open', $2, date_trunc('day', now() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York' - interval '33 days' + interval '13 hours', true, false)", [old, s]);
    await seed(5, 12, A.id, ...L("open"));
    const { pruneVisitSteps } = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "..", "src") } })("../../src/lib/server/steps.ts");
    await pruneVisitSteps();
    const left = async () => ({ visits: (await all("SELECT count(DISTINCT visit)::int AS n FROM step_visits"))[0].n, days: await all("SELECT step, show, n FROM step_days ORDER BY step, show, n") });
    const l = await left();
    const n = (step, show) => l.days.find((d) => d.step === step && d.show === show)?.n;
    check(l.visits === 5, "the old visits' numbers are gone, and this month's aren't", l.visits);
    check(n("lobby.open", A.id) === 5 && n("lobby.open", B.id) === 3 && n("lobby.open", "*") === 7 && n("lobby.join", "*") === 4 && l.days.length === 5, "what's left is how many a day, each visit once in everybody's", l.days);
    await pruneVisitSteps();
    check(JSON.stringify(await left()) === JSON.stringify(l), "run again, it changes nothing");
  } finally {
    await clear().catch((e) => console.error("clearing:", e.message));
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nall passed");
  process.exit(failures ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
