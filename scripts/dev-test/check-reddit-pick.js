// Dev-only check of a pasted Reddit thread (BACKLOG 454; the user, 2026-12-09: "Says there isn't a reddit thread. Definitely is. We
// should have a way to manually enter in one. (Or two if opposing teams for sports)"): /api/reddit/pick, the episode and game routes
// reading a pasted thread first, the finder's front-page read, and the chat's filter panel (RedditThreads) at --width. On
// new-fixture.js's ZT Survivor 51 with Episode --ep on air (--ago minutes in), as alex, with a stand-in Reddit (fake-reddit.js, by
// the x-gys-reddit header: never the real one):
//   api      a link that isn't a thread is refused (400), a thread posted days off airtime too (409); a good one kept and served,
//            marked pasted; a game keeps two at most (a third subreddit takes the oldest's place); Put back hands it back
//   finder   with the show's subreddit set, a thread Reddit's search hasn't got yet is found on its front page (pinned)
//   panel    the show has no subreddit (production's case): "None found yet", a link pasted in the field, the thread listed as
//            pasted and its comments in the chat; Put back takes it out with Undo, and Undo brings it back
// Puts back the season's air time and the show's subreddit after; removes its zt picks and threads. Local database only.
//
//   BASE=http://localhost:3013 node scripts/dev-test/check-reddit-pick.js [--ep=6] [--ago=30] [--width=390] [--out=<dir>]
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
const { ensureSeasonRulebook } = require("../../db/rulebooks.js");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const EP = Number(arg("ep", "6"));
const AGO = Number(arg("ago", "30"));
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "check-reddit-pick"));
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-reddit-pick runs against a local database only");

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
  const gameAt = new Date(Math.floor((Date.now() - 60 * 60_000) / 60_000) * 60_000).toISOString();
  let reddit = null;
  let b = null;
  try {
    await ensureSeasonRulebook(pool, sid);
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - make_interval(mins => $2))::date - 7 * ($3 - 1),
         air_time = date_trunc('minute', (now() AT TIME ZONE air_tz) - make_interval(mins => $2))::time WHERE id = $1`,
      [sid, AGO, EP]
    );
    await pool.query("UPDATE shows SET subreddit = NULL WHERE id = $1", [showId]);
    const { rows: at } = await pool.query("SELECT date_trunc('minute', now() - make_interval(mins => $1)) AS t", [AGO]);
    const airAt = new Date(at[0].t).getTime();
    const comments = [];
    for (let t = airAt, k = 0; t < Date.now(); t += 45_000, k++) comments.push({ id: `ztp${k}`, at: t, score: 3, body: `ZT pasted line ${k}` });
    const g = Date.parse(gameAt);
    reddit = await fakeReddit.start({
      threads: [
        // Worded its own way (the finder wouldn't take it), in a subreddit the show doesn't name: only a paste brings it.
        { sub: "zt_survivorfans", id: "ztpaste", title: "ZT live chat for tonight", created: airAt - 10 * 60_000 },
        { sub: "zt_survivorfans", id: "ztold1", title: "ZT last week's thread", created: airAt - 4 * 86_400_000 },
        // Pinned on the front page, not yet in search.
        { sub: "zt_survivor", id: "ztpin1", title: `ZT Survivor 51 | E${EP} | Eastern Time Discussion`, created: airAt - 15 * 60_000, pinned: true, unsearched: true },
        { sub: "zt_teama", id: "ztga1", title: "ZT Game Thread: A at B", created: g - 30 * 60_000 },
        { sub: "zt_teamb", id: "ztgb1", title: "ZT Game Thread: A at B", created: g - 20 * 60_000 },
        { sub: "zt_teamc", id: "ztgc1", title: "ZT Game Thread: A at B", created: g - 10 * 60_000 },
      ],
      comments: { ztpaste: comments, ztpin1: comments.map((c) => ({ ...c, id: `${c.id}f` })) },
      upTo: () => Date.now(),
    });

    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, headers: { "x-gys-reddit": reddit.url } });
    const p = b.page;
    const send = (method, body) => p.request.fetch(`${BASE}/api/reddit/pick`, { method, data: body, headers: { origin: BASE, "content-type": "application/json" } });
    const ep = { season: sid, n: EP };

    // ---- api ----
    let r = await send("POST", { ...ep, link: "https://example.com/not/a/thread" });
    check(r.status() === 400, `api: a link that isn't a thread is refused (${r.status()})`);
    r = await send("POST", { ...ep, link: "https://www.reddit.com/r/zt_survivorfans/comments/ztold1/zt/" });
    check(r.status() === 409, `api: a thread posted days off airtime is refused (${r.status()}: ${(await r.json()).error})`);
    r = await send("POST", { ...ep, link: "https://redd.it/ztpaste" });
    const kept = await r.json();
    check(r.status() === 200 && kept.thread?.id === "ztpaste", `api: a short link's thread kept (${r.status()} ${kept.thread?.sub ?? kept.error})`);
    let got = await (await p.request.get(`${BASE}/api/reddit/episode?season=${sid}&n=${EP}&v=${Date.now()}`)).json();
    check(got.threads?.[0]?.id === "ztpaste" && got.threads[0].pasted === true && got.comments?.length > 0, `api: the episode serves it, marked pasted, with its comments (${got.threads?.map((t) => t.id)} · ${got.comments?.length})`);
    r = await send("DELETE", { ...ep, sub: "zt_survivorfans" });
    got = await (await p.request.get(`${BASE}/api/reddit/episode?season=${sid}&n=${EP}&v=${Date.now() + 1}`)).json();
    check(r.status() === 200 && got.threads?.length === 0, `api: Put back, and it's gone (${got.threads?.map((t) => t.id)})`);

    const game = { league: "football/nfl", teams: ["ZTA", "ZTB"], at: gameAt };
    for (const id of ["ztga1", "ztgb1", "ztgc1"]) await send("POST", { ...game, link: `https://www.reddit.com/comments/${id}` });
    const gq = new URLSearchParams({ league: game.league, teams: "ZTB,ZTA", names: "A,B", at: gameAt, v: String(Date.now()) });
    got = await (await p.request.get(`${BASE}/api/reddit/game?${gq}`)).json();
    const gids = (got.threads ?? []).map((t) => t.id).sort().join(",");
    check(gids === "ztgb1,ztgc1", `game: two at most, the third subreddit taking the oldest's place, the teams in either order (${gids})`);

    // ---- finder ----
    await pool.query("UPDATE shows SET subreddit = 'zt_survivor' WHERE id = $1", [showId]);
    got = await (await p.request.get(`${BASE}/api/reddit/episode?season=${sid}&n=${EP}&v=${Date.now() + 2}`)).json();
    check(got.threads?.[0]?.id === "ztpin1" && !got.threads[0].pasted, `finder: a pinned thread search hasn't got yet is found on the front page (${got.threads?.map((t) => t.id)})`);
    await pool.query("UPDATE shows SET subreddit = NULL WHERE id = $1", [showId]);

    // ---- panel ----
    await p.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=${EP}`, { waitUntil: "load" });
    await p.locator('[data-start="join-live"]').click({ timeout: 30000 });
    await p.waitForTimeout(2500);
    await p.locator("[data-chat-filter]").first().click();
    const panel = p.locator("[data-chat-filter-panel]");
    await panel.waitFor({ timeout: 10000 });
    check(/None found yet/.test((await panel.textContent()) ?? ""), "panel: no subreddit, and it says none found yet, with a field to paste one");
    await p.screenshot({ path: path.join(OUT, "1-none.png") });
    await p.locator("[data-reddit-link]").fill("https://www.reddit.com/r/zt_survivorfans/comments/ztpaste/zt_live_chat/");
    await p.screenshot({ path: path.join(OUT, "2-typed.png") });
    await panel.getByRole("button", { name: "Add" }).click();
    const row = p.locator('[data-reddit-thread="zt_survivorfans"]');
    const listed = await row.waitFor({ timeout: 15000 }).then(() => true, () => false);
    check(listed && /pasted/.test((await row.textContent()) ?? ""), "panel: Add, and the thread's listed as pasted");
    check((await p.locator("[data-reddit-link]").inputValue()) === "", "panel: the field clears");
    await p.screenshot({ path: path.join(OUT, "3-pasted.png") });
    await p.locator("[data-reddit-put-back]").click();
    const undone = await p.locator("[data-reddit-undo]").waitFor({ timeout: 10000 }).then(() => true, () => false);
    check(undone && (await row.count()) === 0, "panel: Put back takes it out, with Undo");
    await p.screenshot({ path: path.join(OUT, "4-put-back.png") });
    await p.locator("[data-reddit-undo]").click();
    check(await row.waitFor({ timeout: 15000 }).then(() => true, () => false), "panel: Undo brings it back");
    await p.locator("[data-reddit-link]").fill("not a link");
    await panel.getByRole("button", { name: "Add" }).click();
    const err = await p.locator("[data-reddit-error]").waitFor({ timeout: 10000 }).then(async () => (await p.locator("[data-reddit-error]").textContent()) ?? "", () => "");
    check(/isn't a link to a Reddit thread/.test(err), `panel: a bad link says why (${err})`);
    await p.screenshot({ path: path.join(OUT, "5-error.png") });
    await p.keyboard.press("Escape").catch(() => {});
    await p.mouse.click(W / 2, 60);
    const lined = await p.locator("[data-watch-chat] [data-chat-reddit]").first().waitFor({ timeout: 30000 }).then(() => true, () => false);
    check(lined, "chat: the pasted thread's comments come into the chat");
    await p.screenshot({ path: path.join(OUT, "6-chat.png") });
    const errs = b.errors.filter((e) => !e.includes("/score-it") && !/\b(400|409)\b/.test(e));
    check(errs.length === 0, `no page errors${errs.length ? `: ${errs.slice(0, 3).join(" | ")}` : ""}`);
  } finally {
    await b?.close().catch(() => {});
    await reddit?.close().catch(() => {});
    await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    await pool.query("UPDATE shows SET subreddit = $2 WHERE id = $1", [showId, was[0].subreddit]);
    await pool.query("DELETE FROM reddit_picks WHERE key LIKE $1 OR key LIKE 'game:football/nfl:ZTA,ZTB:%'", [`ep:${sid}:%`]).catch(() => {});
    await pool.query("DELETE FROM reddit_threads WHERE id LIKE 'zt%'").catch(() => {});
    await pool.end();
  }
  console.log(`${failed ? `${failed} failed` : "all passed"} · shots in ${OUT}`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
