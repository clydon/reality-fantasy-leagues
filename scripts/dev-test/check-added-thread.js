// Dev-only check of adding a Reddit thread to a watch along by hand (docs/PLAN-watch-along-talk.md, "Who gets an added thread"; the user,
// 2026-12-09 and 12-22): /api/reddit/pick and /find, the two reads that serve what's added, and the panel at --width. On new-fixture.js's
// ZT Survivor 51 with Episode --ep on air (--ago minutes in), as alex and riley (one couch) and casey on a second couch of their own, with a
// stand-in Reddit (fake-reddit.js, by the x-gys-reddit header: never the real one). The show reads r/zt_second (none found there), then
// r/zt_survivor (its thread found). The table as a pure function: tests/reddit-added.test.js.
//   table     where the finder found nothing, everyone has it; where there's a thread, only the adder's couch does, and everyone else still
//             has the real one; any other subreddit, the couch; on no couch, the adder alone; two adding at once, one is everyone's
//   edge      the shared read takes an id only if somebody added it for this very episode
//   out       everyone's comes out only by whoever added it, a couch's by anyone on it, never by another couch
//   find      the likely live thread first; words; a link; behind live nothing posted after your moment, and why
//   refused   a link that isn't a thread (400), one posted days after (409)
//   panel     no thread: "Add one", the box, "Everyone watching will have it", added and its comments in the talk; taken out again
//   game      a third subreddit beside the two teams' own
// Puts back the season's air time and the show's subreddit after; removes its zt picks and threads. Local database only.
//
//   BASE=http://localhost:3049 node scripts/dev-test/check-added-thread.js [--ep=6] [--ago=30] [--width=390] [--out=<dir>]
//
// Needs the dev server (BASE) running this checkout.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const fakeReddit = require("./fake-reddit");
const along = require("./show-where");
const { ensureSeasonRulebook } = require("../../db/rulebooks.js");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const EP = Number(arg("ep", "6"));
const AGO = Number(arg("ago", "30"));
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "check-added-thread"));
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-added-thread runs against a local database only");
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
  const { rows: was } = await pool.query("SELECT ss.premiere_date::text AS premiere, ss.air_time::text AS air, sh.id AS show_id, sh.subreddit FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1", [sid]);
  const showId = was[0].show_id;
  let reddit = null;
  let b = null;
  let second = null;
  const clear = () => pool.query("DELETE FROM reddit_picks WHERE key LIKE $1 OR key LIKE 'game:football/zt-%'", [`ep:${sid}:%`]);
  try {
    await ensureSeasonRulebook(pool, sid);
    await clear();
    const reads = (sub) => pool.query("UPDATE shows SET subreddit = $2 WHERE id = $1", [showId, sub]);
    await reads("zt_second");
    const { rows: at } = await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - make_interval(mins => $2))::date - 7 * ($3 - 1),
         air_time = date_trunc('minute', (now() AT TIME ZONE air_tz) - make_interval(mins => $2))::time WHERE id = $1
       RETURNING date_trunc('minute', now()) - make_interval(mins => $2) AS t`,
      [sid, AGO, EP]
    );
    const airAt = new Date(at[0].t).getTime();
    const say = (k) => Array.from({ length: 40 }, (_, i) => ({ id: `${k}${i}`, at: airAt + i * 45_000, score: 3, body: `ZT ${k} says line ${i} of it` })).filter((c) => c.at < Date.now());
    const thread = (sub, id, title, mins, more = {}) => ({ sub, id, title, created: airAt + mins * MIN, ...more });
    reddit = await fakeReddit.start({
      threads: [
        thread("zt_survivor", "ztreal1", `ZT Survivor 51 | E${EP} | Eastern Time Discussion`, -15, { pinned: true }),
        thread("zt_survivor", "ztswap1", "ZT come sit with us instead", -10, { comments: 900 }),
        // Worded their own way (the finder takes neither).
        thread("zt_second", "zthang1", "ZT hangout for tonight's one", -10),
        thread("zt_second", "zthang2", "ZT the other hangout", -9),
        thread("zt_survivor", "ztlate1", "ZT CARTER WINS IT ALL", AGO - 5),
        thread("zt_fans", "ztfans1", "ZT the fans' own room", -5),
        thread("zt_fans", "ztnext1", "ZT next week's thread", 15 * 60),
        thread("zt_nfl", "ztnfl01", "ZT Sunday night chat", -5),
      ],
      comments: Object.fromEntries(["ztreal1", "ztswap1", "zthang1", "zthang2", "ztlate1", "ztfans1", "ztnfl01"].map((k) => [k, say(k)])),
      upTo: () => Date.now(),
    });
    const headers = { "x-gys-reddit": reddit.url };
    const as = {};
    for (const who of ["alex", "riley", "casey"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD, headers });
    const couch = fx.couchId;
    second = (await as.casey.call("POST", "/api/couches", { name: "ZT second couch" })).body;
    const other = second.couch?.id ?? second.id;
    const ep = { season: sid, n: EP };
    const link = (id) => `https://redd.it/${id}`;
    const add = (who, id, on = couch, place = ep) => as[who].call("POST", "/api/reddit/pick", { ...place, couch: on, link: link(id) });
    const list = async (who, on = couch) => (await as[who].call("GET", `/api/reddit/pick?season=${sid}&n=${EP}${on ? `&couch=${on}` : ""}`)).body.added.map((t) => `${t.id}:${t.whose}${t.yours ? ":yours" : ""}`).join(" ");
    let v = 0;
    /** What a watch along reads: signed out and on no couch, or with the ids its couch added. */
    const seen = async (t = "") => {
      const r = await fetch(`${BASE}/api/reddit/episode?season=${sid}&n=${EP}&v=${Date.now()}${v++}${t ? `&t=${t}` : ""}`, { headers });
      return ((await r.json()).threads ?? []).map((x) => x.id).join(",");
    };

    // ---- the table ----
    check((await seen()) === "", "table: before anything's added, there's none");
    let r = await add("alex", "zthang1");
    check(r.body.whose === "everyone" && (await seen()) === "zthang1", `table: a subreddit the app reads, none found there: everyone watching has it (${r.body.whose ?? r.body.error})`);
    r = await add("riley", "zthang2");
    check(r.body.whose === "couch" && (await seen()) === "zthang1" && (await seen("zthang2")) === "zthang2", `table: another there now is for riley's couch, in its place; everyone else's stays (${r.body.whose ?? r.body.error})`);
    const out = (who, sub, whose, on = couch) => as[who].call("DELETE", "/api/reddit/pick", { ...ep, couch: on, sub, whose });
    await out("riley", "zt_second", "everyone");
    check((await seen()) === "zthang1", "out: everyone's isn't riley's to take out");
    await out("alex", "zt_second", "everyone");
    check((await seen()) === "", "out: everyone's comes out by whoever added it");
    await clear();
    const both = await Promise.all([add("alex", "zthang1"), add("riley", "zthang2")]);
    const got = both.map((x) => x.body.whose).sort().join(",");
    check(got === "couch,everyone" && /^zthang[12]$/.test(await seen()), `table: two adding at once: one is everyone's, the other the couch's (${got})`);
    await clear();
    await reads("zt_survivor");
    check((await seen()) === "ztreal1", "table: the finder's own thread");
    r = await add("alex", "ztswap1");
    check(r.body.whose === "couch" && (await seen()) === "ztreal1" && (await seen("ztswap1")) === "ztswap1", `table: nobody swaps the real thread for everyone: alex's is for the couch (${r.body.whose ?? r.body.error})`);
    await pool.query("INSERT INTO reddit_picks (key, sub, thread_id, title, url) VALUES ($1, 'zt_survivor', 'ztswap1', 'ZT early', 'x')", [`ep:${sid}:${EP}`]);
    check((await seen()) === "ztreal1", "table: one added for everyone before the real one was posted gives way to it");
    await pool.query("DELETE FROM reddit_picks WHERE key = $1", [`ep:${sid}:${EP}`]);
    r = await add("alex", "ztfans1");
    check(r.body.whose === "couch" && (await seen()) === "ztreal1" && (await seen("ztfans1")) === "ztreal1,ztfans1", `table: any other subreddit is for the couch, beside it (${r.body.whose ?? r.body.error})`);
    r = await add("casey", "ztswap1", null);
    check(r.body.whose === "you" && !/ztswap1:you/.test(await list("alex")), `table: on no couch, casey's alone (${r.body.whose ?? r.body.error})`);
    check(/ztswap1:couch/.test(await list("riley")) && !/ztswap1:couch|ztfans1/.test(await list("casey", other)), `table: riley, on the couch, has alex's; casey's second couch hasn't (${await list("casey", other)})`);

    // ---- the shared read ----
    check((await seen("ztnfl01")) === "ztreal1", "edge: an id nobody added here isn't read");
    r = await add("alex", "ztfans1", couch, { season: sid, n: EP + 1 });
    await pool.query("DELETE FROM reddit_picks WHERE key LIKE $1 AND thread_id = 'ztfans1'", [`ep:${sid}:${EP}|%`]);
    check((await seen("ztfans1")) === "ztreal1", "edge: nor one added for another episode");

    // ---- out ----
    const theirs = await out("casey", "zt_survivor", "couch", other);
    check(theirs.status === 200 && /ztswap1:couch/.test(await list("riley")), "out: casey's second couch can't take out this one's");
    check((await out("riley", "zt_survivor", "couch", other)).status >= 400, "out: nor can riley reach into a couch that isn't theirs");
    await out("riley", "zt_survivor", "couch");
    check(!/ztswap1:couch/.test(await list("alex")), "out: a couch's comes out by anyone on it");
    await clear();

    // ---- find ----
    const find = async (q) => (await as.alex.call("GET", `/api/reddit/find?season=${sid}&n=${EP}${q}`)).body;
    let f = await find("");
    check(f.threads[0]?.id === "ztreal1" && f.threads.some((t) => t.id === "ztswap1"), `find: the likely live one first (${f.threads.map((t) => t.id)})`);
    f = await find(`&upto=${airAt + 10 * MIN}`);
    check(f.threads.length > 0 && !f.threads.some((t) => t.id === "ztlate1") && !/WINS/.test(JSON.stringify(f)), `find: behind live, nothing posted after your moment (${f.threads.map((t) => t.id)})`);
    f = await find(`&upto=${airAt + 10 * MIN}&link=${encodeURIComponent(link("ztlate1"))}`);
    check(!f.threads.length && /later than where you are/.test(f.why) && !/WINS/.test(JSON.stringify(f)), `find: nor by its link, and why (${f.why})`);
    f = await find(`&link=${encodeURIComponent(link("ztfans1"))}`);
    check(f.threads[0]?.id === "ztfans1" && f.threads[0].count > 0, "find: a link, in any subreddit");
    const asked = reddit.asked.filter((x) => /\/(hot|search)$/.test(x)).length;
    await find("&q=instead");
    await find("&q=instead");
    check(reddit.asked.filter((x) => /\/(hot|search)$/.test(x)).length - asked === 1, "find: the same words twice ask Reddit once a subreddit");

    // ---- refused ----
    r = await as.alex.call("POST", "/api/reddit/pick", { ...ep, couch, link: "https://example.com/not/a/thread" });
    check(r.status === 400, `refused: a link that isn't a thread (${r.status}: ${r.body.error})`);
    r = await add("alex", "ztnext1");
    check(r.status === 409, `refused: one posted long after (${r.status}: ${r.body.error})`);

    // ---- a game ----
    const gameAt = new Date(airAt).toISOString();
    r = await add("alex", "ztnfl01", couch, { league: "football/zt-live", teams: ["ZTA", "ZTB"], names: ["A", "B"], at: gameAt });
    const g = await (await fetch(`${BASE}/api/reddit/game?${new URLSearchParams({ league: "football/zt-live", teams: "ZTB,ZTA", names: "B,A", at: gameAt, t: "ztnfl01" })}`, { headers })).json();
    check(r.body.whose === "couch" && g.threads?.[0]?.id === "ztnfl01" && g.threads[0].added === true && g.comments.length > 0, `game: any thread beside the teams' own, the teams in either order (${g.threads?.map((t) => t.id)})`);

    // ---- the panel ----
    await clear();
    await reads("zt_second");
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, headers });
    const p = b.page;
    await p.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=${EP}`, { waitUntil: "load" });
    await along.start(p);
    // (None found is said in Reddit's own panel, behind its button at the foot, and nowhere in the talk.)
    const reddit = p.locator("[data-talk-reddit]");
    await reddit.waitFor({ timeout: 60000 });
    await p.screenshot({ path: path.join(OUT, "1-none.png") });
    await reddit.click();
    if (!(await p.locator("[data-reddit-offer]").first().waitFor({ timeout: 4000 }).then(() => true, () => false))) await p.locator("[data-reddit-find]").click();
    await p.locator("[data-reddit-offer=zthang1]").waitFor({ timeout: 30000 });
    await p.screenshot({ path: path.join(OUT, "2-find.png") });
    await p.locator("[data-reddit-offer=zthang1]").click();
    check(/Everyone watching will have it/.test((await p.locator("[data-reddit-picked]").innerText()) ?? ""), "panel: what's being added, and who'll have it, said first");
    await p.screenshot({ path: path.join(OUT, "3-picked.png") });
    await p.locator("[data-reddit-add-this]").click();
    await p.locator("[data-reddit-switch=zt_second]").waitFor({ timeout: 30000 });
    await p.waitForTimeout(600);
    check(/You added this for everyone/.test(await p.locator("[data-reddit-panel]").innerText()), "panel: it's in the list, yours to take out");
    await p.screenshot({ path: path.join(OUT, "4-added.png") });
    await p.locator("[data-reddit-find]").click();
    await p.locator("[data-reddit-words]").fill("https://redd.it/zthang2");
    await p.locator("[data-reddit-picked]").waitFor({ timeout: 30000 });
    check(/in place of .*hangout for tonight/.test(await p.locator("[data-reddit-picked]").innerText()), "panel: one that takes another's place says which");
    await p.screenshot({ path: path.join(OUT, "5-instead.png") });
    await p.locator("[data-reddit-panel] button[aria-label=Back]").click();
    await p.locator("[data-reddit-panel] button[aria-label=Back]").click();
    await p.locator("[data-reddit-panel] button[aria-label=Close]").click();
    const came = await p.locator("[data-reddit-id]").first().waitFor({ timeout: 40000 }).then(() => true, () => false);
    check(came && /ZT zthang1 says/.test(await p.locator("[data-talk]").innerText()), "panel: its comments are in the talk");
    await p.screenshot({ path: path.join(OUT, "6-talk.png") });
    await p.locator("[data-talk-reddit]").click();
    await p.locator("[data-reddit-take-out]").click();
    await p.locator("[data-reddit-switch=zt_second]").waitFor({ state: "detached", timeout: 30000 });
    await p.locator("[data-reddit-panel] button[aria-label=Close]").click();
    const gone = await p.locator("[data-reddit-id]").first().waitFor({ state: "detached", timeout: 10000 }).then(() => true, () => false);
    check(gone, "panel: taken out, and its comments go with it");
    const errs = b.errors.filter((e) => !/40[049]/.test(e));
    check(!errs.length, "no page errors", errs.slice(0, 3).join(" | "));
  } finally {
    await b?.close().catch(() => {});
    await reddit?.close?.().catch(() => {});
    await clear();
    await pool.query("DELETE FROM reddit_threads WHERE sub LIKE 'zt\\_%'").catch(() => {});
    await pool.query("UPDATE shows SET subreddit = $2 WHERE id = $1", [showId, was[0].subreddit]);
    await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere, was[0].air]);
    await pool.query("DELETE FROM couches WHERE name = 'ZT second couch'").catch((e) => console.log(e.message));
    if (!args.includes("--keep")) await fixture.down(pool).catch(() => {});
    await pool.end();
  }
  console.log(failed ? `${failed} FAILED` : "ALL PASS", `· pictures in ${OUT}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
