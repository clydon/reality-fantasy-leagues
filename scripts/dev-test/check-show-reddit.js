// Dev-only check of Reddit for shows (docs/PLAN-live-view.md, Reddit for shows): a show's subreddit set on the desk (desk-shows.ts
// setReddit, through deskShowAction as the desk's route calls it), its episode's live discussion thread found (reddit.ts
// findEpisodeThread: one naming the episode, posted near airtime) and brought into the watch along's chat a comment at a time (the
// split, docs/PLAN-watch-along-split.md W1), never past your place in the episode. On new-fixture.js's ZT Survivor 51 with Episode
// --ep on air (--ago minutes in), as alex at --width, with a stand-in Reddit (fake-reddit.js, by the x-gys-reddit header: never the
// real one):
//   desk      a pasted address sets r/zt_survivor; a name that isn't one is refused (400)
//   chat      Join the live airing: the chat brings comments from the episode's thread, a minute behind where alex is (the votes
//             in; the last few from before he came in at once: check-watch-ads.js), each stamped with alex's episode clock when it reached him (never ahead of him), a buried one never, swearing
//             masked; the seam's chip names r/zt_survivor, and the filter's Reddit switch takes them out (the couch's stay)
//   pause     Live TV paused: nothing comes, then it carries on from there; an ad break doesn't hold them; set back, it says how far behind
//   pace      the default, Top 5: only a minute's five most upvoted; All (the panel's pace row): every comment, still a minute behind
// Puts back the season's air time and the show's subreddit after. Local database only; zt rows only.
//
//   node scripts/dev-test/check-show-reddit.js [--ep=6] [--ago=30] [--width=390] [--out=<dir>]
//
// Needs the dev server (BASE) running this checkout.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const fakeReddit = require("./fake-reddit");
const { ensureSeasonRulebook } = require("../../db/rulebooks.js");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const EP = Number(arg("ep", "6"));
const AGO = Number(arg("ago", "30"));
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "check-show-reddit"));
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-show-reddit runs against a local database only");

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
  let reddit = null;
  let b = null;
  try {
    // Its rulebook, so Score it is on and the chat's filter is the seam's chip.
    await ensureSeasonRulebook(pool, sid);
    // Episode EP on air, AGO minutes in (the season's weekly slot moved, as check-tonight-motion.js does).
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - make_interval(mins => $2))::date - 7 * ($3 - 1),
         air_time = date_trunc('minute', (now() AT TIME ZONE air_tz) - make_interval(mins => $2))::time WHERE id = $1`,
      [sid, AGO, EP]
    );
    // The desk's action, as its route calls it.
    const { deskShowAction } = jiti("../../src/lib/server/desk-shows.ts");
    const { rows: alex } = await pool.query('SELECT id, name FROM "user" WHERE username = $1', [fixture.username("alex")]);
    const actor = { id: alex[0].id, name: alex[0].name, role: "admin" };
    const set = await deskShowAction(actor, showId, { reddit: { sub: "https://www.reddit.com/r/zt_survivor/" } }).catch((e) => ({ error: e.message }));
    check(set.subreddit === "zt_survivor", `desk: a pasted address sets r/zt_survivor (${set.subreddit ?? set.error})`);
    const bad = await deskShowAction(actor, showId, { reddit: { sub: "!!" } }).then(() => 200, (e) => e.status ?? 500);
    check(bad === 400, `desk: a name that isn't one is refused (${bad})`);

    // The episode's thread on the stand-in, posted a quarter hour before airtime; a line every 45 s from airtime to now.
    const { rows: at } = await pool.query("SELECT date_trunc('minute', now() - make_interval(mins => $1)) AS t", [AGO]);
    const airAt = new Date(at[0].t).getTime();
    const comments = [];
    // A busy thread: a line every 5 s (12 a minute), its votes from 1 to 12 in a shuffled order.
    for (let t = airAt, k = 0; t < Date.now() + 10 * 60_000; t += 5_000, k++) comments.push({ id: `zte${k}`, at: t, score: ((k * 7) % 12) + 1, body: `ZT ep line ${k}` });
    comments.push({ id: "ztebad", at: Date.now() - 4 * 60_000, score: -6, body: "ZT buried ep line" });
    comments.push({ id: "zteswear", at: Date.now() - 3 * 60_000, score: 90, body: "ZT what the shit was that vote" });
    reddit = await fakeReddit.start({ threads: [{ sub: "zt_survivor", id: "ztep", title: `ZT Survivor 51 | E${EP} | Eastern Time Discussion`, created: airAt - 15 * 60_000 }], comments: { ztep: comments }, upTo: () => Date.now() });

    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, headers: { "x-gys-reddit": reddit.url } });
    const p = b.page;
    await p.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=${EP}`, { waitUntil: "load" });
    await p.locator('[data-start="join-live"]').click({ timeout: 30000 });
    const lines = p.locator("[data-watch-chat] [data-chat-reddit]");
    const lined = await lines.first().waitFor({ timeout: 25000 }).then(() => true, () => false);
    check(lined, "chat: Join the live airing, and the episode's thread comes a comment at a time");
    await p.waitForTimeout(14000);
    const n = await lines.count();
    check(n >= 2, `chat: more come as the minutes pass (${n})`);
    const ats = (await lines.evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-reddit-at"))))).map((t) => Date.now() - t);
    // (Since 2026-12-20 it opens with the thread up to there, so they go back to the airing's start.)
    check(ats.length > 0 && ats.every((ago) => ago >= 59_000) && Math.min(...ats) <= 200_000, `chat: a minute behind where alex is, live (${ats.length}, the newest ${Math.round(Math.min(...ats) / 1000)} s ago)`);
    // Top 5 (the default): one about every 12 s, each among the most upvoted of the minute before it came (the top third of 12).
    const byId = new Map(comments.map((c) => [c.id, c]));
    const saidIds = await lines.evaluateAll((els) => els.map((e) => e.getAttribute("data-reddit-id")));
    const low = saidIds.filter((id) => (byId.get(id)?.score ?? 99) < 8);
    check(saidIds.length > 0 && low.length === 0, `pace: Top 5, only the most upvoted (${saidIds.map((id) => byId.get(id)?.score).join(", ")})`);
    // Live, a comment carries alex's episode clock when it reached him: never ahead of his clock.
    const clock = Number(await p.locator("[data-watch-clock]").getAttribute("data-watch-clock"));
    const stamps = await lines.locator("[data-reddit-stamp]").allTextContents();
    const secs = stamps.map((t) => t.split(":").reduce((a, x) => a * 60 + Number(x), 0));
    check(secs.length > 0 && secs.every((x) => x <= clock + 1), `chat: stamped in the episode's time, never ahead of alex's ${clock} s (${stamps.join(", ")})`);
    const text = (await p.locator("[data-watch-chat]").textContent()) ?? "";
    check(!/buried|shit/i.test(text), `chat: nothing buried, swearing masked`);
    const chip = (await p.locator("[data-chat-filter]").first().textContent()) ?? "";
    check(/r\/zt_survivor/.test(chip), `the chat's filter names the thread (${chip})`);
    await p.screenshot({ path: path.join(OUT, "show-chat.png") });
    // The filter: Reddit off takes its lines out of the chat.
    await p.locator("[data-chat-filter]").first().click();
    await p.locator('[data-chat-switch="reddit"]').click({ timeout: 10000 });
    await p.waitForTimeout(400);
    check((await lines.count()) === 0, "filter: Reddit off, and its lines leave the chat");
    await p.screenshot({ path: path.join(OUT, "show-chat-filter.png") });
    await p.locator('[data-chat-switch="reddit"]').click();
    // All: every comment comes, still a minute behind.
    await p.locator('[data-reddit-pace-option="all"]').click();
    check((await p.locator('[data-reddit-pace-option="all"]').getAttribute("aria-checked")) === "true", "pace: All chosen in the panel");
    await p.screenshot({ path: path.join(OUT, "show-pace.png") });
    await p.mouse.click(W / 2, 60);
    const before = await lines.count();
    await p.waitForTimeout(20000);
    const allAts = (await lines.evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-reddit-at"))))).slice(before).map((t) => Date.now() - t);
    check(allAts.length >= 3 && allAts.every((ago) => ago >= 59_000), `pace: All, every comment as it comes due, a minute behind (${allAts.length} more in 20 s, the newest ${Math.round(Math.min(...allAts) / 1000)} s ago)`);
    // Paused (Live TV, the header's button): nothing more comes, then it carries on from there, the pause's length behind.
    const agesNow = () => lines.evaluateAll((els) => els.map((e) => Date.now() - Number(e.getAttribute("data-reddit-at"))));
    await p.locator("header [data-watch-pause]").click();
    await p.waitForTimeout(1500);
    const held = await lines.count();
    await p.screenshot({ path: path.join(OUT, "show-paused.png") });
    await p.waitForTimeout(20000);
    check((await lines.count()) === held, `pause: Live TV paused 20 s, and no comment came (${held}, ${await lines.count()})`);
    await p.locator("header [data-watch-pause]").click();
    await p.waitForTimeout(8000);
    const after = Math.min(...(await agesNow()));
    check((await lines.count()) > held && after >= 80_000, `pause: resumed, they carry on from there (the newest ${Math.round(after / 1000)} s old, not 60)`);
    // An ad break isn't a pause: the airing, and its thread, go on.
    await p.locator("header [data-watch-ad]").click();
    const adAt = await lines.count();
    await p.waitForTimeout(11000);
    check((await lines.count()) > adAt, "ad break: they keep coming");
    await p.locator("header [data-watch-ad]").click();
    // Five minutes behind (the clock set back): read from around there, and said.
    const c0 = Number(await p.locator("[data-watch-clock]").getAttribute("data-watch-clock"));
    const to = c0 - 300;
    await p.locator("[data-watch-clock]").click();
    await p.locator("[data-watch-time]").fill(`${Math.floor(to / 60)}:${String(to % 60).padStart(2, "0")}`);
    await p.locator("[data-watch-time]").press("Enter");
    await p.waitForTimeout(6000);
    check(/5 min behind/.test((await p.locator("[data-watch-top]").textContent()) ?? ""), "behind: the header says 5 min behind");
    await p.screenshot({ path: path.join(OUT, "show-behind.png") });
    await p.evaluate(() => localStorage.removeItem("gys-reddit-pace"));
    // The watch along's Score it read answers 409 for this fixture's episode (community scoring's, not Reddit's: PLAN-live-view.md's
    // Noticed list), so it's left out here.
    const errs = b.errors.filter((e) => !e.includes("/score-it"));
    check(errs.length === 0, `no page errors${errs.length ? `: ${errs.slice(0, 3).join(" | ")}` : ""}`);
  } finally {
    await b?.close().catch(() => {});
    await reddit?.close().catch(() => {});
    await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    await pool.query("UPDATE shows SET subreddit = $2 WHERE id = $1", [showId, was[0].subreddit]);
    await pool.query("DELETE FROM admin_changes WHERE entity = 'show' AND entity_id = $1 AND action = 'reddit'", [showId]).catch(() => {});
    await pool.query("DELETE FROM reddit_threads WHERE id LIKE 'zt%'").catch(() => {});
    await pool.end();
  }
  console.log(`${failed ? `${failed} failed` : "all passed"} · shots in ${OUT}`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
