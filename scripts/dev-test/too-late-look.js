// Dev-only: "Too late?" in the real app (src/lib/game/tv-clock.ts tooLate): somebody whose copy has none of the airing's ads, with Reddit's comments held back for it. A stand-in Reddit says what minute of the airing each line is
// of, so what's on the page says how far it's let them in: as it is, two minutes on, then one, with each tap till it's as far as is likely, Undo, Too soon? giving it back, the app closed and opened again, and a few minutes on.
//
//   BASE=http://localhost:3079 node scripts/dev-test/too-late-look.js [--out=.ui-atlas/too-late] [--width=412] [--height=760] [--at=30] [--length=69]
//
// Needs the dev server (BASE, or page-here.js) on the same local database as AUTH_DATABASE_URL here; zt rows only, taken out after, and the show's subreddit put back. Exits 1 with what was wrong.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const fakeReddit = require("./fake-reddit");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = path.resolve(arg("out", ".ui-atlas/too-late")), [W, H, AT, LENGTH] = ["width", "height", "at", "length"].map((k, i) => Number(arg(k, ["412", "760", "30", "69"][i]))), MIN = 60_000;
const DB = process.env.AUTH_DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DB)) throw new Error("a local database only");
fs.mkdirSync(OUT, { recursive: true });
let wrong = 0;
const ok = (cond, what, more = "") => (!cond && wrong++, console.log(`${cond ? "  ok  " : "  NO  "}${what}${cond || more === "" ? "" : `: ${typeof more === "string" ? more : JSON.stringify(more)}`}`));

(async () => {
  const pool = new Pool({ connectionString: DB });
  const fx = await fixture.up(pool), sid = fx.seasonId;
  const { rows: was } = await pool.query("SELECT sh.id, sh.subreddit FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1", [sid]);
  let b = null, reddit = null;
  try {
    await pool.query("UPDATE shows SET subreddit = 'zt_survivor' WHERE id = $1", [was[0].id]);
    // Episode 4, ninety minutes of it, two weeks before Episode 6.
    await pool.query("UPDATE season_episodes SET runtime_min = 90 WHERE season_id = $1 AND number = 4", [sid]);
    const { rows } = await pool.query("SELECT (premiere_date + 21 + air_time) AT TIME ZONE air_tz AS t FROM show_seasons WHERE id = $1", [sid]);
    const airAt = new Date(rows[0].t).getTime();
    const comments = [];
    for (let m = 0; m < 92; m++) for (const s of [5, 25, 45]) comments.push({ id: `ztl${m}-${s}`, at: airAt + m * MIN + s * 1000, score: 20, body: `ZT said at ${m}:${String(s).padStart(2, "0")} of the airing` });
    reddit = await fakeReddit.start({ threads: [{ sub: "zt_survivor", id: "ztep", title: "ZT Survivor 51 | E4 | Eastern Time Discussion", created: airAt - 15 * MIN }], comments: { ztep: comments }, upTo: () => Date.now() });
    b = await open({ user: fixture.username("sam"), pass: fixture.PASSWORD, width: W, height: H, headers: { "x-gys-reddit": reddit.url, "x-gys-gifs": "off" } });
    const p = b.page, see = (sel) => p.locator(sel).filter({ visible: true }), at = `${BASE}/show/${sid}/tonight?page=watch&ep=4`;
    p.on("pageerror", (e) => ok(false, "no page errors", (e.stack ?? e.message).slice(0, 600)));
    await p.goto(`${BASE}/offline.html`, { waitUntil: "load" });
    await p.evaluate(([sid, at, length]) => {
      localStorage.setItem(`gys-watch-ads:${sid}`, JSON.stringify({ copy: "stream", lengths: { 4: length }, counts: false }));
      localStorage.setItem(`gys-watch:${sid}:4`, JSON.stringify({ at, savedAt: Date.now(), mode: "stream", clock: { at, since: Date.now() }, spot: { told: at, taps: [], back: 0, soon: 0, slowed: 0, still: 0 }, runtimeMs: length, slot: 90 * 60_000, told: true }));
    }, [sid, AT * MIN, LENGTH * MIN]);
    const line = () => see("[data-late]").innerText().then((t) => t.replace(/\s+/g, " ").trim());
    /** The newest minute of the airing that's on the page, and what the line over the talk says. */
    const newest = async () => Math.max(-1, ...(await p.locator("[data-watch-chat] [data-reddit-id]").allInnerTexts()).map((t) => { const x = /said at (\d+):(\d+)/.exec(t); return x ? Number(x[1]) + Number(x[2]) / 60 : -1; }));
    const now = async (what) => {
      // (It's read again for where they are now: up to four seconds of it, how long till the newest is what it ends as, and whether the talk was ever empty on the way.)
      const began = Date.now(), went = [];
      while (Date.now() - began < 4000) {
        const at = await newest();
        if (went.at(-1)?.at !== at) went.push({ at, ms: Date.now() - began });
        await p.waitForTimeout(60);
      }
      const last = went.at(-1).at, took = went.at(-1).ms;
      ok(went.every((x) => x.at >= 0), `${what}: the talk's never gone while it's read`, went);
      const clock = Number(await p.locator("[data-watch-clock]").first().getAttribute("data-watch-clock")) / 60;
      console.log(`      ${what}: ${clock.toFixed(1)} on theirs, ${last.toFixed(1)} on the airing, ${(took / 1000).toFixed(1)} s later | ${await line()}`);
      return { last, clock };
    };
    const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}-${W}.png`) });
    await p.goto(at, { waitUntil: "load", timeout: 120_000 });
    await p.locator("[data-watch-chat] [data-reddit-id]").first().waitFor({ timeout: 60_000 });
    let x = await now("as it is");
    await shot("held");
    const even = (at) => (at * 90) / LENGTH;
    ok(x.last <= even(x.clock) - 5, "as it is, held back behind the ads spread evenly", x);
    await see("[data-closer]").click();
    let y = await now("one tap");
    await shot("closer");
    ok(y.last - x.last > 1.6 && y.last - x.last < 2.7, "two minutes closer", [x.last, y.last]);
    await see("[data-closer]").dblclick();
    x = y;
    y = await now("two taps in a second");
    ok(y.last - x.last > 1.6 && y.last - x.last < 2.7, "which is one", [x.last, y.last]);
    await see("[data-late-undo]").click();
    x = await now("Undo");
    ok(x.last < y.last, "and Undo takes it back", [y.last, x.last]);
    await p.waitForTimeout(1000);
    let taps = 0;
    while ((await see("[data-closer]").count()) && taps < 12) {
      await see("[data-closer]").click();
      await p.waitForTimeout(1000);
      taps++;
    }
    y = await now(`${taps} more, and it's gone`);
    await shot("most");
    ok((await see("[data-late-undo]").count()) === 1 && (await see("[data-late-undo]").boundingBox()).x > W - 130, "and where it was there's nothing to hit: Undo is in Too soon?'s place");
    ok(taps > 1 && taps < 6, "it stops by itself", String(taps));
    ok(y.last + 1 <= even(y.clock) + 2.2, "no more than two minutes past the ads spread evenly", [y.last, even(y.clock)]);
    await p.waitForTimeout(15_500);
    await shot("most-after");
    await see("[data-soon]").click();
    x = await now("Too soon?");
    await shot("soon");
    ok(y.last - x.last > 0.2 && Math.abs(x.clock - y.clock) < 0.6, "gives a minute of it back, and the clock's where it was", [y, x]);
    await p.reload({ waitUntil: "load" });
    await p.locator("[data-watch-chat] [data-reddit-id]").first().waitFor({ timeout: 60_000 });
    y = await now("opened again");
    ok(y.last >= x.last - 0.1, "and it's kept", [x.last, y.last]);
    await see("[data-pause]").click();
    await p.waitForTimeout(700);
    await shot("paused");
  } catch (e) {
    ok(false, "it ran to its end", (e.stack ?? String(e)).slice(0, 900));
    await b?.page.screenshot({ path: path.join(OUT, "stopped-here.png") }).catch(() => {});
  } finally {
    await b?.close().catch(() => {});
    await reddit?.close().catch(() => {});
    await pool.query("UPDATE shows SET subreddit = $2 WHERE id = $1", [was[0].id, was[0].subreddit]).catch(() => {});
    await pool.query("DELETE FROM reddit_threads WHERE id LIKE 'zt%'").catch(() => {});
    await fixture.down(pool).catch((e) => console.error(e));
    await pool.end();
  }
  console.log(wrong ? `\n${wrong} wrong` : "\nALL RIGHT");
  process.exitCode = wrong ? 1 : 0;
})();
