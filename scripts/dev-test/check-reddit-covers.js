// Dev-only check of what the watch along's Reddit chat covers until you tap (the user, 2026-12-20: "if reddit spoiler tags are used we
// can blur it. Also could be useful to have a setting to blur player names and tap to reveal"; docs/design-round/reddit-chat-shape.md),
// at --width. On new-fixture.js's ZT Survivor 51 with Episode --ep aired two days ago, as alex on their own clock at 40:00, with a stand-in
// Reddit (fake-reddit.js) whose thread names two of the season's cast (a first name, a surname's possessive, a one-letter misspelling)
// and has Reddit's spoiler tags (>!…!<):
//   spoiler   a tagged spoiler is covered with the held hatch (its words unreadable), a tap shows that one alone
//   off       Hide names off (the default): names as written
//   setting   Settings › Watch along: "Hide names in Reddit comments" off, on with a tap and a toast
//   names     back in the watch along: each mention covered (first name, possessive, misspelling), a tap shows one, the rest stay
// Puts back what it changes (the season, the show, alex's setting). Local database only; zt rows only.
//
//   node scripts/dev-test/check-reddit-covers.js [--ep=6] [--width=390] [--out=<dir>] [--shots]   (--shots: the chat opened at 40:00 as
//   it draws now, one picture, no checks: a before for a story)
//
// Needs the dev server (BASE) running this checkout.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const fakeReddit = require("./fake-reddit");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const EP = Number(arg("ep", "6"));
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "check-reddit-covers"));
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-reddit-covers runs against a local database only");
const MIN = 60_000;

let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  const fx = await fixture.up(pool);
  const sid = fx.seasonId;
  const { rows: was } = await pool.query("SELECT ss.premiere_date, ss.air_time, sh.id AS show_id, sh.subreddit FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1", [sid]);
  const showId = was[0].show_id;
  // Two of the season's cast with names long enough for a misspelling.
  const { rows: cast } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 AND name ~ '^[A-Za-z]{5,} [A-Za-z]{3,}$' ORDER BY name LIMIT 2", [sid]);
  if (cast.length < 2) throw new Error("the fixture's season needs two cast members named First Last");
  const [a, b] = cast.map((r) => r.name.split(" "));
  const typo = a[0].slice(0, 2) + a[0][3] + a[0][2] + a[0].slice(4); // two letters swapped: "Kirby" -> "Kriby"
  let reddit = null;
  let br = null;
  const setting = (on) => pool.query("UPDATE user_settings SET reddit_names_hidden = $2 WHERE user_id = (SELECT id FROM \"user\" WHERE username = $1)", [fixture.username("alex"), on]);
  try {
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '2 days')::date - 7 * ($2 - 1),
         air_time = date_trunc('minute', (now() AT TIME ZONE air_tz) - interval '2 days')::time WHERE id = $1`,
      [sid, EP]
    );
    await pool.query("UPDATE shows SET subreddit = 'zt_survivor' WHERE id = $1", [showId]);
    await setting(false);
    const { rows: at } = await pool.query("SELECT extract(epoch FROM ((premiere_date + 7 * ($2 - 1) + air_time) AT TIME ZONE air_tz)) * 1000 AS t FROM show_seasons WHERE id = $1", [sid, EP]);
    const airAt = Number(at[0].t);
    const said = [
      "ZT the merge feast looks great",
      `ZT ${a[0]} is running this game`,
      "ZT I was told >!the idol is fake!< and >!nobody knows!< lol",
      `ZT ${b[1]}'s read on the vote was perfect`,
      `ZT ${typo} again with the speeches`,
      "ZT what a night",
    ];
    const comments = said.map((body, i) => ({ id: `ztc${i}`, at: airAt + (5 + i * 5) * MIN, score: 20 - i, body }));
    reddit = await fakeReddit.start({ threads: [{ sub: "zt_survivor", id: "ztcov", title: `ZT Survivor 51 | E${EP} | Discussion`, created: airAt - 15 * MIN }], comments: { ztcov: comments } });

    br = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, headers: { "x-gys-reddit": reddit.url } });
    const p = br.page;
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
    const lines = p.locator("[data-watch-chat] [data-chat-reddit]");
    const until = async (want, ms = 15000) => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if (await want()) return true;
        await p.waitForTimeout(300);
      }
      return false;
    };
    const watchAt = async (time) => {
      await p.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=${EP}`, { waitUntil: "load" });
      await p.locator("[data-watch-start]").waitFor({ timeout: 30000 });
      if (await p.locator('[data-ads="with"]').count()) await p.locator('[data-ads="with"]').first().click();
      // Back again: carry on from where you were (40:00 still).
      if (await p.locator('[data-start="carry"]').count()) await p.locator('[data-start="carry"]').click();
      else {
        await p.locator('[data-start="set"]').click();
        await p.locator("[data-watch-time]").waitFor();
        await p.locator("[data-watch-time]").fill(time);
        await p.locator("[data-watch-time]").press("Enter");
      }
      await until(async () => (await lines.count()) >= said.length);
      await p.waitForTimeout(600);
    };

    await watchAt("40:00");
    if (args.includes("--shots")) {
      await shot("0-opened");
      return;
    }
    check((await lines.count()) === said.length, `chat: the thread up to 40:00 is there (${await lines.count()} of ${said.length})`);
    const spoilers = p.locator('[data-watch-chat] [data-cover="spoiler"]');
    check((await spoilers.count()) === 2, `spoiler: both tags covered (${await spoilers.count()})`);
    const look = await spoilers.first().evaluate((el) => ({ color: getComputedStyle(el).color, bg: getComputedStyle(el).backgroundImage, label: el.getAttribute("aria-label") }));
    check(/rgba\(0, 0, 0, 0\)|transparent/.test(look.color) && /repeating-linear-gradient/.test(look.bg), `spoiler: the held hatch, its words unreadable (${look.color}; ${look.bg.slice(0, 40)})`);
    check(look.label === "Spoiler, tap to show", `spoiler: says what it is to a screen reader (${look.label})`);
    check((await p.locator('[data-watch-chat] [data-cover="name"]').count()) === 0, "off: names as written while Hide names is off");
    await shot("1-spoiler-covered");
    await spoilers.first().click();
    const shown = p.locator('[data-watch-chat] [data-cover-shown="spoiler"]');
    check((await shown.count()) === 1 && (await shown.textContent()) === "the idol is fake", `spoiler: a tap shows that one (${await shown.textContent().catch(() => "")})`);
    check((await spoilers.count()) === 1, "spoiler: the other stays covered");
    await shot("2-spoiler-shown");

    await p.goto(`${BASE}/settings`, { waitUntil: "load" });
    const sw = p.locator('[data-setting="reddit-names"]');
    await sw.waitFor({ timeout: 30000 });
    check((await sw.getAttribute("data-on")) === "off", "setting: Hide names in Reddit comments is off by default");
    await sw.scrollIntoViewIfNeeded();
    await shot("3-setting-off");
    await sw.click();
    check(await until(async () => (await sw.getAttribute("data-on")) === "on"), "setting: a tap turns it on");
    check(await until(async () => /Names hidden in Reddit comments/.test((await p.locator("body").textContent()) ?? "")), "setting: the toast says so");
    await p.waitForTimeout(500);
    await shot("4-setting-on");

    await watchAt("40:00");
    const names = p.locator('[data-watch-chat] [data-cover="name"]');
    const texts = await names.evaluateAll((els) => els.map((e) => e.textContent));
    check(texts.includes(a[0]) && texts.includes(`${b[1]}'s`) && texts.includes(typo), `names: a first name, a possessive surname and a misspelling covered (${texts.join(", ")})`);
    check(!texts.some((t) => /merge|night|speeches/.test(t)), "names: nothing else covered");
    await shot("5-names-covered");
    await names.first().click();
    check((await p.locator('[data-watch-chat] [data-cover-shown="name"]').count()) === 1 && (await names.count()) === texts.length - 1, "names: a tap shows that one, the rest stay covered");
    await shot("6-name-shown");
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, `nothing runs off the side (${wide})`);
    check(!errors.length, `no page errors${errors.length ? ` (${errors[0]})` : ""}`);
  } finally {
    await br?.close().catch(() => {});
    await reddit?.close().catch(() => {});
    await setting(false).catch(() => {});
    await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    await pool.query("UPDATE shows SET subreddit = $2 WHERE id = $1", [showId, was[0].subreddit]);
    await pool.end();
  }
  console.log(failed ? `${failed} failed` : `all passed · shots in ${OUT}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
