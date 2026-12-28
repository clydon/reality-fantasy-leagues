// Dev-only check of a later watch's Reddit window (src/lib/server/reddit.ts windowComments; the user, 2026-12-06: "comments don't
// seem to be coming in as frequent as I'd hope"): a busy thread's kept copy, more comments in a window than it answers with, keeps
// the newest (someone's moment is near the window's end: data.ts redditWindow, five minutes before it and one after), in time order.
// No server, no Reddit: a zt- thread with nothing left to read and its ids just asked for (more_ids empty, read_to now), so nothing is
// asked of Reddit.
//
//   node scripts/dev-test/check-reddit-window.js [--per-minute=100] [--keep]
//
// Needs the local database (refused otherwise). Rows: reddit_threads id 'ztwindow1' and 'ztwindow2' and its comments; down removes them (also at
// the start, for a run that died).
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-reddit-window runs against a local database only");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const PER_MINUTE = Number(arg("per-minute", "100"));
const THREAD = { sub: "zt_window", id: "ztwindow1", title: "Game Thread: ZT at ZT", url: "https://www.reddit.com/r/zt_window" };
const MIN = 60_000;

async function down(pool) {
  await pool.query("DELETE FROM reddit_threads WHERE id IN ($1, 'ztwindow2')", [THREAD.id]);
}

async function up(pool, start) {
  await down(pool);
  await pool.query("INSERT INTO reddit_threads (id, sub, title, more_ids, read_to) VALUES ($1, $2, $3, '{}', now())", [THREAD.id, THREAD.sub, THREAD.title]);
  // Ten minutes of a busy thread, PER_MINUTE comments a minute, evenly spread.
  const n = 10 * PER_MINUTE;
  const ids = [], at = [], score = [], body = [], url = [];
  for (let i = 0; i < n; i++) {
    ids.push(`ztw${i}`);
    at.push((start + (i * 10 * MIN) / n) / 1000);
    score.push(i % 7);
    body.push(`zt comment ${i}`);
    url.push(`https://www.reddit.com/r/zt_window/c/${i}`);
  }
  await pool.query(
    `INSERT INTO reddit_comments (thread_id, id, at, score, body, url)
       SELECT $1, x.id, to_timestamp(x.at), x.score, x.body, x.url FROM unnest($2::text[], $3::float8[], $4::int[], $5::text[], $6::text[]) AS x(id, at, score, body, url)`,
    [THREAD.id, ids, at, score, body, url]
  );
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  const { newestComments, windowComments } = jiti("../../src/lib/server/reddit.ts");
  const { redditWindow } = { redditWindow: (m) => ({ from: Math.floor((m - 5 * MIN) / MIN) * MIN, to: Math.ceil((m + MIN) / MIN) * MIN }) }; // data.ts's
  let failed = 0;
  const check = (ok, what) => {
    console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
    if (!ok) failed++;
  };
  const start = Math.floor(Date.now() / MIN) * MIN - 300 * MIN;
  try {
    await up(pool, start);
    // Someone at minute 7: their window is minutes 2 to 8.
    const moment = start + 7 * MIN + 20_000;
    const w = redditWindow(moment);
    const got = await windowComments(THREAD, w.from, w.to);
    const inWindow = 6 * PER_MINUTE;
    check(got.length === Math.min(inWindow, 400), `the window answers with ${Math.min(inWindow, 400)} of its ${inWindow} (${got.length})`);
    check(got.every((c, i) => i === 0 || c.at >= got[i - 1].at), "oldest first");
    const near = got.filter((c) => c.at <= moment && c.at >= moment - 60_000).length;
    check(near >= PER_MINUTE - 1, `the minute up to the moment is all there (${near} of about ${PER_MINUTE})`);
    check(got[got.length - 1].at >= w.to - MIN, "the newest in the window is there");
    // With `before` (a show's: the last few on opening the chat), that many more from just before the window, oldest first.
    const more = await windowComments(THREAD, w.from, w.to, undefined, 10);
    const earlier = more.filter((c) => c.at < w.from);
    check(more.length === got.length + 10 && earlier.length === 10 && earlier.every((c) => c.at > w.from - MIN), `10 before the window when asked (${earlier.length})`);
    check(more.every((c, i) => i === 0 || c.at >= more[i - 1].at), "still oldest first");
    // One changed long after it was said isn't shown at the moment it was said: what it says now can be from after the end. (A stand-in Reddit.)
    const fake = await require("./fake-reddit").start({
      threads: [{ sub: "zt_window", id: "ztwindow2", title: "zt", created: start }],
      comments: { ztwindow2: [{ id: "a", at: start, score: 1, body: "as it was" }, { id: "b", at: start + 1000, score: 1, body: "a slip put right", edited: start + 2 * MIN }, { id: "c", at: start + 2000, score: 9, body: "EDIT: so glad it was her", edited: start + 90 * MIN }] },
    });
    const said = (await newestComments({ ...THREAD, id: "ztwindow2" }, fake.url)).map((c) => c.body);
    await fake.close();
    check(said.sort().join() === "a slip put right,as it was", `one changed an hour and a half on is left out, and one put right in two minutes isn't (${said.join("; ")})`);
  } finally {
    if (!process.argv.includes("--keep")) await down(pool);
    await pool.end();
  }
  console.log(failed ? `${failed} failed` : "all passed");
  process.exitCode = failed ? 1 : 0;
})();
