// Dev-only check of a copy without the ads (the user, 2026-12-16; src/lib/game/watch-along.ts broadcastAt) and Reddit's last few
// comments on opening the chat, in a show's watch along, at --width. On new-fixture.js's ZT Survivor 51 with Episode --ep aired two
// days ago in a 90-minute slot on a channel with ads, as alex, on their own clock, with a stand-in Reddit (fake-reddit.js: a comment
// each minute of the airing, "ZT aired 44" at minute 44):
//   start     "Watching a live recording with ads?" on the Start, Yes (watched or skipped) as it stands; No brings the length, guessed at 1:10:00
//   back      set to 40:00: within seconds, every comment from the thread's start up to your mark (the user, 2026-12-20: "the
//             previous comments to show up from my starting time"), oldest at the top, in order, none missing
//   place     they run up to minute 44 of the airing (45 less the minute's wait), never past it; each stamped at or before 40:00
//   length    20:00 typed is said to be too short and changes nothing; 1:30:00, the slot's, is taken as said, and nothing runs
//             past the clock (a skipper who said No); 64:00: up to minute 49
//   again     closed and opened: the choice kept, and the last few there again
//   ads       With ads: nothing past minute 39 left; Live TV: no choice
//   none      no thread and no subreddit: the question is on the Start and the clock's sheet all the same
//   quiet     a channel with no ads of its own (--network="BBC One"): no choice at all
// Puts back what it changes on the season and the show. Local database only; zt rows only.
//
//   node scripts/dev-test/check-watch-ads.js [--ep=6] [--width=390] [--out=<dir>] [--shots]   (--shots: three pictures, no checks)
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
const OUT = arg("out", path.join(os.tmpdir(), "check-watch-ads"));
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-watch-ads runs against a local database only");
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
  const { rows: was } = await pool.query(
    "SELECT ss.premiere_date, ss.air_time, ss.episode_minutes, sh.id AS show_id, sh.subreddit, sh.listing FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1",
    [sid]
  );
  const showId = was[0].show_id;
  const network = (name) => pool.query("UPDATE shows SET listing = COALESCE(listing, '{}'::jsonb) || jsonb_build_object('network', $2::text) WHERE id = $1", [showId, name]);
  let reddit = null;
  let b = null;
  try {
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '2 days')::date - 7 * ($2 - 1),
         air_time = date_trunc('minute', (now() AT TIME ZONE air_tz) - interval '2 days')::time, episode_minutes = 90 WHERE id = $1`,
      [sid, EP]
    );
    await pool.query("UPDATE shows SET subreddit = 'zt_survivor' WHERE id = $1", [showId]);
    await network("ZT Ten");
    const { rows: at } = await pool.query(
      "SELECT extract(epoch FROM ((premiere_date + 7 * ($2 - 1) + air_time) AT TIME ZONE air_tz)) * 1000 AS t FROM show_seasons WHERE id = $1",
      [sid, EP]
    );
    const airAt = Number(at[0].t);
    const comments = Array.from({ length: 120 }, (_, m) => ({ id: `zta${m}`, at: airAt + m * MIN + 1000, score: (m % 9) + 1, body: `ZT aired ${m}` }));
    reddit = await fakeReddit.start({ threads: [{ sub: "zt_survivor", id: "ztads", title: `ZT Survivor 51 | E${EP} | Discussion`, created: airAt - 15 * MIN }], comments: { ztads: comments } });

    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, headers: { "x-gys-reddit": reddit.url } });
    const p = b.page;
    const url = `${BASE}/show/${sid}/tonight?page=watch&ep=${EP}`;
    const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
    const lines = p.locator("[data-watch-chat] [data-reddit-id]");
    /** The newest stretch opened whole, every one of it drawn: where your clock's got to. (A poll or a friend's line stands between two of them, and one's open at a time.) */
    const rows = p.locator("[data-talk-stretch]");
    /** A poll that's come up lies over the top of the talk: put away, as anybody reading would. */
    const pollAway = async () => {
      const x = p.locator("[data-poll] [data-mid-away]:visible").first();
      if (await x.count()) await x.click().catch(() => {});
      await p.waitForTimeout(300);
    };
    const whole = async () => {
      await pollAway();
      const shut = await p.locator("[data-talk-stretch], [data-talk-stretch-open]").evaluateAll((els) => !!els.at(-1)?.hasAttribute("data-talk-stretch"));
      if (shut) await rows.last().click();
      await p.waitForTimeout(300);
      while (await p.locator("[data-talk-all]").count()) {
        await pollAway();
        await p.locator("[data-talk-all]").first().click();
        await p.waitForTimeout(1200);
      }
    };
    const aired = async () => (await lines.evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-reddit-at"))))).map((t) => Math.floor((t - airAt) / MIN));
    const last = async () => Math.max(-1, ...(await aired()));
    const until = async (want, ms = 15000) => {
      const end = Date.now() + ms;
      while (Date.now() < end && !(await want())) await p.waitForTimeout(250);
      return want();
    };
    const setTo = async (t) => {
      await p.locator("[data-watch-clock]").click();
      await p.locator("[data-watch-time]").fill(t);
      await p.locator("[data-watch-time]").press("Enter");
    };

    await p.goto(url, { waitUntil: "load" });
    if (args.includes("--shots")) {
      // The same three moments whatever the build (before and after, side by side): the Start, the clock's sheet, the chat 4 s on.
      await p.locator('[data-watch-start] [data-start="stream"]').waitFor({ timeout: 40000 });
      await p.waitForTimeout(4000);
      await p.locator('[data-watch-start] [data-ads="none"]').click({ timeout: 2000 }).catch(() => {});
      await p.waitForTimeout(400);
      await shot("s1-start");
      await p.locator('[data-start="stream"]').click();
      await p.waitForTimeout(9000); // the lock's toast goes
      await p.locator("[data-watch-clock]").click();
      await p.waitForTimeout(700);
      await shot("s2-clock");
      await p.locator("[data-watch-time]").fill("40:00");
      await p.locator("[data-watch-time]").press("Enter");
      await p.waitForTimeout(4000);
      await shot("s3-chat");
      return;
    }
    const box = p.locator("[data-watch-start] [data-watch-ads]");
    await box.waitFor({ timeout: 40000 });
    await p.waitForTimeout(1500);
    check((await box.getAttribute("data-watch-ads")) === "with", "start: Watching a live recording with ads? Yes as it stands");
    await shot("1-start-with-ads");
    await box.locator('[data-ads="none"]').click();
    const len = box.locator("[data-ads-length]");
    check((await len.inputValue()) === "1:10:00", `start: No ads brings the length, guessed (${await len.inputValue()})`);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, `start: nothing runs off the side (${wide})`);
    await p.waitForTimeout(400);
    await shot("2-start-no-ads");

    // Part way through: it asks where first, and nothing's started till it's said (1128).
    await p.locator('[data-start="set"]').click();
    await p.locator("[data-start-where-time]").waitFor();
    await p.waitForTimeout(700);
    check((await p.locator("[data-watch-start]").count()) === 1 && (await p.locator("[data-watch-clock]").getAttribute("data-watch-clock")) === "0", "part way: asked where, with nothing started");
    await shot("3-where");
    await p.locator("[data-start-where-time]").pressSequentially("4000");
    check((await p.locator("[data-start-where-time]").inputValue()) === "40:00", "part way: its colon goes in by itself (1120)");
    await p.locator("[data-start-where-time]").press("Enter");
    const t0 = Date.now();
    // Nobody's spoken yet, so Reddit has the whole talk: its last fourteen, and (once alex has said something) rows of all that's passed, a poll between them.
    const some = await until(async () => (await lines.count()) >= 12);
    check(some, `back: the thread up to your mark is there in ${((Date.now() - t0) / 1000).toFixed(1)} s (${await lines.count()})`);
    const back = await aired();
    check(back.every((x, i) => !i || x > back[i - 1]), `back: the best of them, in order (${back.join(", ")})`);
    await p.locator("[data-watch-say]").fill("zt: here now");
    await p.locator("[data-watch-say]").press("Enter");
    await rows.first().waitFor({ timeout: 10000 });
    const counts = await rows.evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-talk-stretch"))));
    const counted = counts.reduce((a, b) => a + b, 0);
    check(Math.abs(counted - 44) <= 2, `back: everything since the thread's first is counted, once (${counts.join(" + ")})`);
    const top = await p.locator("ol[data-watch-chat]").first().evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight);
    check(top < 60, `back: the newest at the bottom, in view (${Math.round(top)} px from it)`);
    // Scrolled back to the thread's start (a picture), then down again.
    await p.locator("ol[data-watch-chat]").first().evaluate((el) => el.scrollTo({ top: 0 }));
    await p.waitForTimeout(400);
    await shot("4a-scrolled-to-start");
    await p.locator("ol[data-watch-chat]").first().evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
    // What stands for the stretch is one of it; opened whole, its last is where the copy's got to.
    await whole();
    await until(async () => (await last()) >= 43);
    const m = await aired();
    check(Math.max(...m) >= 43 && Math.max(...m) <= 45, `place: at 40:00 of 1:10:00, up to minute 44 or so of the airing (${m.join(", ")})`);
    await p.waitForTimeout(500);
    await shot("4-chat-opened");

    await p.locator("[data-watch-clock]").click();
    const sheet = p.locator('[role="dialog"] [data-watch-ads]').last();
    await sheet.locator("[data-ads-length]").fill("2000");
    await p.waitForTimeout(300);
    check(/Too short/.test((await sheet.locator("[data-ads-line]").textContent()) ?? ""), "length: 20:00 is said to be too short");
    await shot("5-too-short");
    await sheet.locator("[data-ads-length]").fill("13000");
    await sheet.locator("[data-ads-length]").press("Enter");
    check((await sheet.locator("[data-ads-line]").textContent()) === "It was 90 min on TV", "length: 1:30:00, the slot's, taken as said: never that it has the ads after they've said it hasn't (1119)");
    check(await until(async () => (await last()) <= 40), `length: then nothing past your clock (${await last()})`);
    await sheet.locator("[data-ads-length]").fill("10400");
    await sheet.locator("[data-ads-length]").press("Enter");
    await p.waitForTimeout(400);
    await shot("6-length-typed");
    const across = Number(((await p.locator("[data-watch-you]").getAttribute("style")) ?? "").match(/([\d.]+)%/)?.[1]);
    check(Math.abs(across - (40 / 64) * 100) < 1.5, `length: the bar goes by the 1:04:00 typed (${across}% at 40:00)`);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(4000);
    await whole();
    check(await until(async () => (await last()) >= 48), "length: 1:04:00 typed moves it on");
    check((await last()) <= 50, `length: to minute 49 or so, no further (${await last()})`);

    await p.locator("[data-watch-along] header").getByRole("button", { name: "Close" }).click();
    await p.waitForTimeout(800);
    await p.goto(url, { waitUntil: "load" });
    await p.locator("[data-watch-start] [data-watch-ads]").waitFor({ timeout: 30000 }).catch(() => {});
    if (await p.locator("[data-watch-start]").count()) {
      check((await p.locator("[data-watch-start] [data-watch-ads]").getAttribute("data-watch-ads")) === "none", "again: No ads kept");
      await p.waitForTimeout(1200);
      await shot("7-back-in");
      await p.locator('[data-start="carry"]').click();
    }
    await p.locator("[data-talk-stretch]").first().waitFor({ timeout: 15000 }).catch(() => {});
    const shutOnes = async () => (await rows.evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-talk-stretch"))))).reduce((a, b) => a + b, 0);
    const there = async () => (await lines.count()) + (await shutOnes());
    check(await until(async () => (await there()) >= 40), `again: the thread up to your mark there on coming back (${await lines.count()} drawn, ${await shutOnes()} more in the rows still shut)`);

    await p.locator("[data-watch-clock]").click();
    await p.locator('[role="dialog"] [data-ads="with"]').last().click();
    await p.keyboard.press("Escape");
    await p.waitForTimeout(700);
    await whole();
    const now = Number(await p.locator("[data-watch-clock]").getAttribute("data-watch-clock")) / 60;
    check(await until(async () => (await last()) <= now + 0.1 && (await lines.count()) >= 5), `ads: With ads, nothing past your clock's ${now.toFixed(1)} min (${await last()})`);
    await p.locator("[data-watch-clock]").click();
    await p.locator('[data-mode="live"]').click();
    await p.waitForTimeout(400);
    check((await p.locator('[role="dialog"] [data-watch-ads]').count()) === 0, "ads: Live TV has no choice");
    await p.locator('[data-mode="stream"]').click();

    const fresh = async () => {
      // (What was in hand too: the clock's sheet, left open, would come back over the Start.)
      const clear = () => p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("gys-watch") || k === "gys.in-hand").forEach((k) => localStorage.removeItem(k)));
      await clear();
      await p.goto(`${BASE}/`, { waitUntil: "load" });
      await p.waitForTimeout(4000); // "/" goes on to the hub by itself
      await clear();
      await p.goto(url, { waitUntil: "load" });
      await p.locator('[data-watch-start] [data-start="stream"]').waitFor({ timeout: 30000 });
    };
    await pool.query("UPDATE shows SET subreddit = NULL WHERE id = $1", [showId]);
    await fresh();
    await p.waitForTimeout(1500);
    check((await p.locator("[data-watch-start] [data-watch-ads]").count()) === 1, "none: no thread, and the question's on the Start");
    await shot("8-no-thread");
    await p.locator('[data-start="stream"]').click();
    await p.locator("[data-watch-clock]").click();
    await p.waitForTimeout(700);
    check((await p.locator('[role="dialog"] [data-watch-ads]').count()) === 1, "none: and on the clock's sheet");

    await network("BBC One");
    await fresh();
    await p.waitForTimeout(5000);
    check((await p.locator("[data-watch-ads]").count()) === 0, "quiet: a channel with no ads of its own has no choice");
    const errs = b.errors.filter((e) => !e.includes("/score-it"));
    check(errs.length === 0, `no page errors${errs.length ? `: ${errs.slice(0, 3).join(" | ")}` : ""}`);
  } catch (e) {
    await b?.page.screenshot({ path: path.join(OUT, "failed.png") }).catch(() => {});
    throw e;
  } finally {
    await b?.close().catch(() => {});
    await reddit?.close().catch(() => {});
    await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3, episode_minutes = $4 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time, was[0].episode_minutes]);
    await pool.query("UPDATE shows SET subreddit = $2, listing = $3 WHERE id = $1", [showId, was[0].subreddit, was[0].listing]);
    await pool.query("DELETE FROM reddit_threads WHERE id LIKE 'zt%'").catch(() => {});
    await pool.end();
  }
  console.log(`${failed ? `${failed} failed` : "all passed"} · shots in ${OUT}`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
