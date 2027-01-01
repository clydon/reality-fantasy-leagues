// Dev-only check of who's here on a watch along (docs/PLAN-watch-along-talk.md, slice 5): faces on the talk's edge, and somebody whose phone
// stopped answering told apart from somebody who left.
//   show    on watch-along-world.js (up, --friends=3): over the route, somebody unheard from for a minute has dropped off, one who closed it
//           hasn't, a paused one is paused, one with an older visit left open behind one they closed isn't gone, and after five minutes
//           nobody's said; then on the phone at 390, "Riley dropped off" and the list
//   game    --game, on watch-along-game.js's replay: the room's poll says who else has it open, live or how far behind, paused, dropped off,
//           closed; never to a couch they share nothing with, nothing written to the database
//
//   node scripts/dev-test/check-here.js [--game] [--width=390] [--out=<dir>]
//
// Needs the dev server (BASE) running this checkout, and the world it names.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const tv = require("./sport-where");

const args = process.argv.slice(2);
const arg = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = arg("out", path.join(os.tmpdir(), "check-here"));
const W = Number(arg("width", "390"));
const PASS = "zt-pass-12345";
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-here runs against a local database only");

let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const world = (f) => JSON.parse(fs.readFileSync(path.join(".ui-atlas", "watch-along-2", f), "utf8"));

async function show(pool) {
  const w = world("show.json");
  const alex = await api({ user: "zt_nd_alex", pass: PASS, headers: { "x-gys-reddit": w.url } });
  const { rows: people } = await pool.query(`SELECT u.id, u.username FROM "user" u WHERE u.username LIKE 'zt\\_nd\\_%'`);
  const id = (who) => people.find((p) => p.username === `zt_nd_${who}`).id;
  const set = (who, sql) => pool.query(`UPDATE watch_session_people p SET ${sql} FROM watch_sessions s WHERE s.id = p.session_id AND s.season_id = $1 AND s.episode = $2 AND p.user_id = $3`, [w.seasonId, w.episode, id(who)]);
  const clock = (who, sql) => pool.query(`UPDATE watch_sessions SET ${sql} WHERE season_id = $1 AND started_by = $2`, [w.seasonId, id(who)]);
  const read = async () => {
    const r = (await alex.call("GET", `/api/seasons/${w.seasonId}/watch/${w.episode}?couch=${w.couchId}&at=1000&since=-1`)).body;
    const names = (l) => (l ?? []).map((x) => x.name.toLowerCase()).sort().join(",");
    return { now: names(r.now), gone: names(r.gone), raw: r.gone };
  };
  const fresh = "seen_at = now() + interval '2 hours', left_at = NULL";
  for (const who of ["riley", "jordan", "sam"]) await set(who, fresh);
  let r = await read();
  check(r.now === "jordan,riley,sam" && r.gone === "", `show: everybody's on it (${r.now})`);
  await set("riley", "seen_at = now() - interval '1 minute'");
  r = await read();
  check(r.now === "jordan,sam" && r.gone === "riley" && r.raw[0].pausedAt === null && Math.abs(r.raw[0].agoMs - 60_000) < 5_000, `show: a minute without a word, and riley's dropped off (${JSON.stringify(r.raw)})`);
  await set("riley", "seen_at = now() - interval '1 minute', left_at = now() - interval '1 minute'");
  r = await read();
  check(r.gone === "" && r.now === "jordan,sam", "show: closing it isn't dropping off");
  await set("riley", fresh);
  await clock("jordan", "running_since = NULL");
  await set("jordan", "seen_at = now() - interval '1 minute'");
  r = await read();
  check(r.gone === "jordan" && r.raw[0].pausedAt != null, `show: a paused one who's gone quiet is paused (${JSON.stringify(r.raw)})`);
  // Sam opened it on a tablet and left it there, then on the phone, and closed that.
  await set("sam", "seen_at = now() - interval '2 minutes'");
  const { rows: s } = await pool.query("INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode, clock_ms, running_since) VALUES ($1, $2, $3, $4, 'stream', 1000, now()) RETURNING id", [w.seasonId, w.episode, w.couchId, id("casey")]);
  await pool.query("INSERT INTO watch_session_people (session_id, user_id, seen_at, left_at) VALUES ($1, $2, now() - interval '1 minute', now() - interval '1 minute')", [s[0].id, id("sam")]);
  r = await read();
  check(!/sam/.test(r.gone + r.now), `show: an older visit left open behind one that was closed isn't dropping off (${r.now} · ${r.gone})`);
  await pool.query("DELETE FROM watch_sessions WHERE id = $1", [s[0].id]);
  await set("riley", "seen_at = now() - interval '6 minutes'");
  r = await read();
  check(!/riley/.test(r.gone), "show: after five minutes nobody's told");
  // On the phone: riley drops off while alex watches.
  await set("sam", fresh);
  await set("jordan", fresh);
  await clock("jordan", "running_since = now()");
  await set("riley", fresh);
  const b = await open({ user: "zt_nd_alex", pass: PASS, width: W, height: 844, headers: { "x-gys-reddit": w.url } });
  try {
    const p = b.page;
    await p.goto(`${BASE}/show/${w.seasonId}/tonight?page=watch&ep=${w.episode}`, { waitUntil: "load", timeout: 120000 });
    await p.getByRole("button", { name: /live/i }).first().click({ timeout: 60000 });
    await p.waitForFunction(() => document.querySelectorAll("button[data-who] img, button[data-who] [data-avatar], button[data-who] svg").length >= 3, null, { timeout: 60000 }).catch(() => {});
    await set("riley", "seen_at = now() - interval '70 seconds'");
    const said = await p.getByText("Riley dropped off").waitFor({ timeout: 45000 }).then(() => true, () => false);
    check(said, "show: under what's on it says who dropped off, in a small couch");
    await p.locator("button[data-who]").first().click();
    await wait(400);
    const lines = (await p.locator("[data-with] [data-person]").allInnerTexts()).map((x) => x.replace(/\s+/g, " "));
    check(lines.some((x) => /^Riley Dropped off/.test(x)), `show: the list says so of her (${lines.join(" · ")})`);
    await p.screenshot({ path: path.join(OUT, "show-dropped.png") });
    check(!b.errors.length, "show: no page errors", b.errors.slice(0, 3).join(" | "));
  } finally {
    await b.close();
    await set("riley", fresh);
  }
}

async function game(pool) {
  const g = world("game.json");
  const share = (on) => pool.query("INSERT INTO user_settings (user_id, share_where) SELECT id, $1 FROM \"user\" WHERE username = 'zt_nd_casey' ON CONFLICT (user_id) DO UPDATE SET share_where = $1", [on]);
  // Casey's on it too, and doesn't share when they're watching.
  await share(false);
  const as = {};
  for (const who of ["alex", "riley", "jordan", "sam", "casey"]) as[who] = await api({ user: `zt_nd_${who}`, pass: PASS, headers: g.headers });
  const room = (q = {}) => `/api/sports/league/chat?${new URLSearchParams({ league: g.league, couch: g.couchId, ...q })}`;
  const on = async (who, q = {}) => (await as[who].call("GET", room({ on: g.event, ...q }))).body.here;
  const words = (l) => (l ?? []).map((x) => `${x.name.toLowerCase()}:${x.live ? "live" : x.running ? "own" : "still"}`).join(",");
  check(((await on("alex")) ?? []).every((x) => x.name), "game: the poll answers who's here");
  await on("casey");
  await on("riley");
  await on("jordan", { clock: String(Date.now() - 12 * 60_000) });
  await on("sam", { clock: String(Date.now() - 20 * 60_000), still: "1" });
  let here = await on("alex");
  check(words(here) === "jordan:own,riley:live,sam:still", `game: live, on a clock of their own, paused, and nothing of casey, who doesn't share it (${words(here)})`);
  check((await as.alex.call("GET", room())).body.here === undefined, "game: the couch's chat page, not on the game, is told nothing");
  check(!(await on("alex", { on: "another-game" })).length, "game: nobody on another game");
  const leave = (who) => as[who].call("POST", `/api/sports/league/chat/left?${new URLSearchParams({ league: g.league, couch: g.couchId, on: g.event })}`, {});
  await leave("riley");
  here = await on("alex");
  check(!/riley/.test(words(here)), "game: riley closed it, and is gone at once");
  const b = await open({ user: "zt_nd_alex", pass: PASS, width: W, height: 844, headers: g.headers });
  try {
    const p = b.page;
    await p.goto(BASE + g.url, { waitUntil: "load", timeout: 120000 });
    const asks = p.locator("[data-watch-other=live]");
    await p.locator("[data-talk]").or(asks).first().waitFor({ timeout: 60000 });
    if (await asks.count()) await asks.click().then(() => p.waitForTimeout(700)).then(() => p.locator("[data-watch-show]").click());
    await p.locator("[data-talk]").waitFor({ timeout: 60000 });
    // Where alex was the last time is kept (with the account, a moment after it opens): on to live from there.
    await leave("jordan");
    await leave("sam");
    await wait(5000);
    if (await p.locator("[data-sport-clock=synced]").count()) {
      await tv.set(p, "live");
      await wait(1000);
    }
    // Riley on it for a moment, then their phone goes.
    for (let i = 0; i < 3; i++) {
      await on("riley");
      await wait(4000);
    }
    const said1 = () => p.locator("button[data-who]").first().innerText().then((x) => x.replace(/\s+/g, " "), () => "");
    for (let i = 0; i < 60 && !/Riley is with you/.test(await said1()); i++) await wait(500);
    check(/Riley is with you/.test(await said1()), `game: riley's with you (${await said1()})`);
    await p.screenshot({ path: path.join(OUT, "game-here.png") });
    const said = await p.getByText(/Riley dropped off/).waitFor({ timeout: 70000 }).then(() => true, () => false);
    check(said, "game: unheard from for 45 seconds, riley's dropped off");
    await p.locator("button[data-who]").first().click();
    await wait(400);
    await p.screenshot({ path: path.join(OUT, "game-dropped.png") });
    check(!b.errors.length, "game: no page errors", b.errors.slice(0, 3).join(" | "));
  } finally {
    await b.close();
    await share(true);
  }
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  await (args.includes("--game") ? game(pool) : show(pool));
  await pool.end();
  console.log(failed ? `${failed} FAILED` : "ALL PASS", `· pictures in ${OUT}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
