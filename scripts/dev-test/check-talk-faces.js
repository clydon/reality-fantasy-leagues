// Dev-only check of whose face is on which of Reddit's in the watch along's talk (src/new/watch/talk-faces.ts, src/lib/server/talk-faces.ts; docs/design-round/watch-along-one-spec.md, "Reddit"), on
// new-fixture.js's couch with Episode --ep on the air and a stand-in Reddit (fake-reddit.js: never the real one), on two phones and a third's:
//   on        alex taps a comment: his face is on it at once, and two quick taps are one; only the newest has the sign that says it can be done
//   friend    jordan, in it too, has alex's face on that comment within a read, and puts his own beside it; alex sees both
//   off       alex taps it again: his is gone, from his phone and jordan's
//   back      a page loaded again has it as it was
//   alone     sam, Just me: the comments come, with no face on any, no sign and nothing to tap; and the address refuses him
//   outside   somebody who isn't on the couch is refused; a line that isn't one is refused
// Puts the season's air time and the show's subreddit back after, and takes its faces out. Local database only; zt rows only.
//
//   node scripts/dev-test/check-talk-faces.js [--ep=6] [--ago=30] [--width=412] [--out=<dir>]
//
// Needs the app's pages (BASE: page-here.js or the dev server) running this checkout on the same database as AUTH_DATABASE_URL here.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const fakeReddit = require("./fake-reddit");
const along = require("./show-where");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const EP = Number(arg("ep", "6")), AGO = Number(arg("ago", "30")), W = Number(arg("width", "412")), OUT = arg("out", path.join(os.tmpdir(), "check-talk-faces"));
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failed++;
};
const until = async (fn, ms = 20_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 300))) if (await fn()) return true;
  return false;
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  // (sam has seen as far as the others, or this one isn't his next.)
  const fx = await fixture.up(pool, { seen: { alex: 5, riley: 5, jordan: 5, sam: 5 } });
  const sid = fx.seasonId;
  const { rows: was } = await pool.query("SELECT ss.premiere_date, ss.air_time, sh.id AS show_id, sh.subreddit FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1", [sid]);
  const ids = Object.fromEntries((await pool.query('SELECT id, username FROM "user" WHERE username = ANY($1)', [["alex", "jordan", "sam"].map((x) => fixture.username(x))])).rows.map((r) => [r.username, r.id]));
  const idOf = (who) => ids[fixture.username(who)];
  let reddit = null;
  const phones = [];
  const phone = async (who) => {
    const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 760, headers: { "x-gys-reddit": reddit.url, "x-gys-gifs": "off" } });
    phones.push(b);
    return b.page;
  };
  const page = (p) => p.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=${EP}`, { waitUntil: "load" });
  const faceOn = (p, line, who) => p.locator(`[data-reddit-id="${line}"] [data-face-of="${idOf(who)}"]`).count();
  const mine = (p, line) => p.locator(`[data-reddit-id="${line}"] button[data-face]`).getAttribute("data-face").catch(() => null);
  const kept = async () => (await pool.query('SELECT u.username AS who, f.what FROM talk_faces f JOIN "user" u ON u.id = f.user_id WHERE f.season_id = $1 ORDER BY f.put_at', [sid])).rows.map((r) => `${Object.keys(ids).indexOf(r.who) >= 0 ? r.who : "?"} ${r.what}`);
  try {
    await pool.query("UPDATE shows SET subreddit = 'zt_survivor' WHERE id = $1", [was[0].show_id]);
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - make_interval(mins => $2))::date - 7 * ($3 - 1),
         air_time = date_trunc('minute', (now() AT TIME ZONE air_tz) - make_interval(mins => $2))::time WHERE id = $1`,
      [sid, AGO, EP]
    );
    const airAt = new Date((await pool.query("SELECT date_trunc('minute', now() - make_interval(mins => $1)) AS t", [AGO])).rows[0].t).getTime();
    const comments = [];
    for (let t = airAt + 60_000, k = 0; t < Date.now() + 15 * 60_000; t += 30_000, k++) comments.push({ id: `ztf${k}`, at: t, score: ((k * 7) % 12) + 20, body: `ZT what somebody says at ${k}` });
    reddit = await fakeReddit.start({ threads: [{ sub: "zt_survivor", id: "ztfaces", title: `ZT Survivor 51 | E${EP} | Eastern Time Discussion`, created: airAt - 15 * 60_000 }], comments: { ztfaces: comments }, upTo: () => Date.now() });

    const alex = await phone("alex");
    await page(alex);
    await along.start(alex);
    const lines = alex.locator("[data-talk] [data-reddit-id]");
    check(await lines.first().waitFor({ timeout: 30_000 }).then(() => true, () => false), "the thread's in the talk");
    const jordan = await phone("jordan");
    await page(jordan);
    await along.start(jordan);
    await jordan.locator("[data-talk] [data-reddit-id]").first().waitFor({ timeout: 30_000 });
    await alex.waitForTimeout(2500);

    // One both of them have, a few up from the newest.
    const on = await lines.evaluateAll((l) => l.filter((e) => e.getBoundingClientRect().top > 260 && e.getBoundingClientRect().bottom < 640).map((e) => e.dataset.redditId));
    const his = new Set(await jordan.locator("[data-talk] [data-reddit-id]").evaluateAll((l) => l.map((e) => e.dataset.redditId)));
    const line = on.filter((x) => his.has(x)).at(-2) ?? on.at(-1);
    const signs = await alex.locator("[data-talk] button[data-face]:not(.sr-only)").count();
    check(signs === 1, "one of them has the sign: the newest", signs);
    await alex.screenshot({ path: path.join(OUT, `1-before-${W}.png`) });
    await alex.locator(`[data-reddit-id="${line}"] > div`).first().dblclick();
    await alex.waitForTimeout(350);
    check((await mine(alex, line)) === "on", "alex taps one twice quickly: his face is on it, once", await mine(alex, line));
    check(await until(async () => (await kept()).join() === `${fixture.username("alex")} reddit:${line}`), "and it's kept", await kept());
    await alex.screenshot({ path: path.join(OUT, `2-on-${W}.png`) });
    check(await until(() => faceOn(jordan, line, "alex").then((n) => n > 0), 30_000), "jordan, in it too, has alex's face there");
    await jordan.locator(`[data-reddit-id="${line}"] > div`).first().click();
    check(await until(async () => (await kept()).length === 2), "and puts his own beside it", await kept());
    await jordan.screenshot({ path: path.join(OUT, `3-friend-${W}.png`) });
    check(await until(() => faceOn(alex, line, "jordan").then((n) => n > 0), 30_000), "alex sees both");
    await alex.waitForTimeout(500);
    await alex.screenshot({ path: path.join(OUT, `4-both-${W}.png`) });
    await alex.locator(`[data-reddit-id="${line}"] > div`).first().click();
    check(await until(async () => (await kept()).join() === `${fixture.username("jordan")} reddit:${line}`), "tapped again, alex's is off it", await kept());
    check(await until(() => faceOn(jordan, line, "alex").then((n) => n === 0), 30_000), "and gone from jordan's phone");
    await page(jordan);
    await jordan.locator("[data-talk] [data-reddit-id]").first().waitFor({ timeout: 30_000 }).catch(() => {});
    if (await jordan.locator(along.START).count()) await along.start(jordan);
    check(await until(async () => (await mine(jordan, line)) === "on", 15_000), "jordan's page loaded again: his is still on it", await mine(jordan, line));

    // By himself: none of it.
    const sam = await phone("sam");
    await page(sam);
    await sam.locator("[data-watch-start] [data-who]").click();
    await sam.locator('[data-couch-switch="on"]').click();
    await sam.locator('[data-couch-switch="off"]').waitFor();
    await sam.keyboard.press("Escape");
    await along.start(sam);
    await sam.locator("[data-talk] [data-reddit-id]").first().waitFor({ timeout: 30_000 });
    await sam.waitForTimeout(3000);
    check((await sam.locator("[data-talk] button[data-face]").count()) === 0 && (await faceOn(sam, line, "jordan")) === 0, "sam, by himself: what Reddit says, and no face nor a sign on any");
    await sam.screenshot({ path: path.join(OUT, `5-alone-${W}.png`) });

    // The address by itself.
      const at = `/api/couches/${fx.couchId}/faces?season=${sid}&n=${EP}`;
    const his2 = await api({ user: fixture.username("jordan"), pass: fixture.PASSWORD });
    check((await his2.call("POST", at, { what: "reddit:<b>", on: true })).status === 400, "a line that isn't one is refused");
    check((await his2.call("POST", at, { what: `reddit:${line}` })).status === 400, "and a tap that doesn't say on or off");
    const other = (await pool.query("SELECT id FROM couches WHERE id NOT IN (SELECT couch_id FROM couch_members WHERE user_id = $1) LIMIT 1", [idOf("jordan")])).rows[0];
    if (other) {
      const r = await his2.call("POST", at.replace(fx.couchId, other.id), { what: `reddit:${line}`, on: true });
      check(r.status >= 400 && r.status < 500, "a couch he isn't on refuses him", r.status);
    }
    for (const [i, b] of phones.entries()) check(!b.errors.filter((e) => !e.includes("/score-it")).length, `no errors on ${["alex", "jordan", "sam"][i]}'s page`, b.errors.slice(0, 3));
  } catch (e) {
    for (const [i, b] of phones.entries()) await b.page.screenshot({ path: path.join(OUT, `stopped-here-${i}.png`) }).catch(() => {});
    throw e;
  } finally {
    for (const b of phones) await b.close().catch(() => {});
    await reddit?.close().catch(() => {});
    await pool.query("DELETE FROM talk_faces WHERE season_id = $1", [sid]).catch(() => {});
    await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    await pool.query("UPDATE shows SET subreddit = $2 WHERE id = $1", [was[0].show_id, was[0].subreddit]);
    await pool.query("DELETE FROM reddit_threads WHERE id LIKE 'zt%'").catch(() => {});
    await pool.end();
  }
  console.log(`${failed ? `${failed} failed` : "all passed"} · shots in ${OUT}`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
