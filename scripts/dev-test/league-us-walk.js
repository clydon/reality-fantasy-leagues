// Dev-only check: a league's Games tab, "Us" (docs/design-round/league-games-spec.md), walked as each of the people who'd open it: how we're doing, you
// and a friend, a week's games, what's on, and Start a game. On this checkout's source (page-here.js: no build, no `next dev`), so it can be looked at
// again a minute after a change. The scenes are in league-us-scenes.js, each with what it's for.
//
//   node scripts/dev-test/league-us-walk.js --db=<database> --clock=<clock.json> --espn=<kept answers> --world=<friend-week.json>
//        [--scenes=owner,held,...] [--widths=320,360,412] [--out=.ui-atlas/league-games/walk] [--port=3159] [--max-minutes=14]
//        [--root=<another checkout>]   with --scenes=asks: what the tab asked the server for before
//   on any couch: --scenes=leagues --who=alex --leagues=football/nfl,basketball/nba,hockey/nhl
//   Christmas (scenes christmas, christmasnight; on a copy of friend-week-world.js's database, which they leave changed): --done=<espn-kept.cjs GYS_ESPN_DONE>
//   Somebody new from the link to a week's picks (scene stranger; a database of its own): what they meet, in words and pictures
//   on a copy of a real couch, at the real time, saying nobody's name: --scenes=copy --db=<the copy> (its pictures have real people in them: they stay here)
//
// The couch is friend-week-world.js's (its header says how to make it); for the scenes regulars, quiet and off, that with league-us-regulars.js on top. What it changes it puts back: the clock, the games' states, what somebody has seen,
// the people and the games it adds. zt_ people only, a database on this machine only. It opens a browser: run it in its turn.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { Pool } = require("pg");

const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const PORT = Number(arg("port", "3159"));
const BASE = `http://127.0.0.1:${PORT}`;
process.env.BASE = BASE;
process.env.SIGN_IN_RETRY = "1";
const { open, api } = require("./browser");
const { setClock, clockScript } = require("./league-looks-world");

const DB = (process.env.AUTH_DATABASE_URL || "").replace(/\/[^/?]+(\?|$)/, arg("db") ? `/${arg("db")}$1` : "$&");
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("league-us-walk runs against a database on this machine only");
const CLOCK = arg("clock") ? path.resolve(arg("clock")) : null;
const OUT = path.resolve(arg("out", ".ui-atlas/league-games/walk"));
const W = arg("world") ? JSON.parse(fs.readFileSync(arg("world"), "utf8")) : null;
const NFL = "football/nfl";
const PASS = "zt-pass-12345";
/** How long a game's on, in hours: one that began within it, by the world's clock, is still being played (espn-kept.cjs GYS_ESPN_ON). */
const ON = 3.2;

const pool = new Pool({ connectionString: DB, max: 2 });
const rows = async (sql, values) => (await pool.query(sql, values)).rows;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

let failed = 0;
const ok = (yes, what, more = "") => {
  if (!yes) failed++;
  console.log(`${yes ? "ok  " : "FAIL"} ${what}${!yes && more ? `\n       ${more}` : ""}`);
  return yes;
};
const same = (is, should, what) => ok(JSON.stringify(is) === JSON.stringify(should), what, `is     ${JSON.stringify(is)}\n       should ${JSON.stringify(should)}`);
const none = (xs, what) => ok(!xs.length, what, xs.slice(0, 8).join("\n       "));

// ---------- the world's moment ----------

/** The clock there, and of the league's games only what had been played by then. Time only goes forward in a run: what a server keeps for a few minutes it
 *  would keep over a step back. */
async function moment(when) {
  if (!when) return;
  setClock(when, CLOCK);
  if (W) {
    await putGames();
    await pool.query("UPDATE sports_events SET state = CASE WHEN starts_at > $2 THEN 'pre' ELSE 'in' END, final = false, final_at = NULL, lines = NULL, lines_at = NULL WHERE league = $1 AND starts_at > $2::timestamptz - $3 * interval '1 hour'", [NFL, when, ON]);
    await pool.query("DELETE FROM sports_cache");
  }
  await pause(1600);
}
const putGames = () =>
  pool.query("UPDATE sports_events e SET state = k.state, final = k.final, final_at = k.final_at, lines = k.lines, lines_at = k.lines_at, teams = k.teams, odds = k.odds FROM zt_events_kept k WHERE k.provider = e.provider AND k.league = e.league AND k.event_id = e.event_id");
async function keepGames() {
  // One that's there already is a run's that stopped half way: its games are the ones to go back to.
  if (!(await rows("SELECT to_regclass('zt_events_kept') IS NOT NULL AS there"))[0].there) await pool.query(`CREATE TABLE zt_events_kept AS SELECT * FROM sports_events WHERE league = '${NFL}'`);
}

/** The pages, from source, on the world's clock and ESPN's kept answers. */
const up = () =>
  new Promise((done, no) => {
    const tool = (f) => ["--require", path.join(__dirname, f)];
    const kid = spawn(process.execPath, [...tool("fake-clock.cjs"), ...tool("espn-kept.cjs"), path.join(__dirname, "page-here.js"), `--port=${PORT}`, `--db=${arg("db")}`, ...(arg("root") ? [`--root=${arg("root")}`] : [])], {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, PAGE_HERE: "1", ...(CLOCK ? { GYS_CLOCK_FILE: CLOCK, GYS_ESPN_KEPT: path.resolve(arg("espn")), GYS_ESPN_ON: String(ON), ...(arg("done") ? { GYS_ESPN_DONE: arg("done") } : {}) } : {}) },
    });
    let log = "";
    const hear = (d) => {
      log += d;
      fs.appendFileSync(path.join(OUT, "server.log"), d);
      if (/up: http/.test(log)) done(kid);
    };
    kid.stdout.on("data", hear);
    kid.stderr.on("data", hear);
    kid.on("exit", (code) => no(new Error(`the pages didn't come up (${code}): ${log.slice(-800)}`)));
    setTimeout(() => no(new Error("the pages weren't up in two minutes")), 120000).unref();
  });

// ---------- somebody's phone ----------

async function as(who, o = {}) {
  const { page, close } = await open({ ...(o.token ? {} : { user: o.user ?? `zt_nd_${who}`, pass: PASS }), width: o.width ?? 390, height: 844 });
  // Somebody on a copy of a real couch: by a session made in the copy, since nobody's password is known.
  if (o.token) await page.context().addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${o.token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(o.token).digest("base64")}`), url: BASE }]);
  if (CLOCK) await page.context().addInitScript(clockScript(CLOCK));
  page.setDefaultTimeout(30000);
  const wrong = [];
  page.on("pageerror", (e) => wrong.push(String(e.message ?? e).slice(0, 300)));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && wrong.push(m.text().slice(0, 300)));
  page.on("response", (r) => r.url().includes("/api/") && r.status() >= 400 && wrong.push(`${r.status()} ${r.url().replace(BASE, "")}`));
  return { page, close: async () => (none([...new Set(wrong)], `${who}: nothing went wrong on the page`), await close()) };
}
/** Somebody with no account and no cookie, the app as it meets them: its front not turned off, and nothing shown to this phone before. */
const stranger = async () => {
  const { page, close } = await open({ width: 390, height: 844, lean: true, front: true });
  if (CLOCK) await page.context().addInitScript(clockScript(CLOCK));
  page.setDefaultTimeout(30000);
  const wrong = [];
  page.on("pageerror", (e) => wrong.push(String(e.message ?? e).slice(0, 300)));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && wrong.push(m.text().slice(0, 300)));
  page.on("response", (r) => r.url().includes("/api/") && r.status() >= 400 && wrong.push(`${r.status()} ${r.url().replace(BASE, "")}`));
  return { page, close, wrong };
};
const tab = async (page, league = NFL) => {
  await page.goto(`${BASE}/league/${league}/games`, { waitUntil: "domcontentloaded" });
  await ready(page);
};
const ready = async (page) => {
  await page.waitForSelector("[data-league-games-tab]:not([data-loading])");
  await page.waitForFunction(() => !document.querySelector("[data-league-games-tab] .animate-pulse"), null, { timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
};
/** The phone's own Back. */
const back = async (page) => (await page.evaluate(() => history.back()), await page.waitForTimeout(800));
/** What something says, in one line. */
const words = async (page, sel) => ((await page.locator(sel).count()) ? (await page.locator(sel).first().innerText()).replace(/\s+/g, " ").trim() : "");
/** How we're doing, as it's drawn: each person, and their numbers by column. */
const table = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-doing-row]")].map((r) => ({
      name: r.querySelector("[data-doing-name]").textContent.trim(),
      cells: Object.fromEntries([...r.querySelectorAll("[data-doing-cell]")].map((c) => [c.dataset.doingCell, c.getAttribute("aria-label").split(": ").pop()])),
    }))
  );
/** What's on: each heading, and its lines. */
const lines = (page) => page.evaluate(() => [...document.querySelectorAll("[data-on-group]")].flatMap((g) => [...g.querySelectorAll("[data-on]")].map((x) => `${g.querySelector("h3").textContent}: ${x.querySelector("[data-on-name]").textContent} | ${x.querySelector("[data-on-says]")?.textContent ?? ""}${x.dataset.due ? " | due" : ""}`)));

/** Somebody new while `go` runs, on no couch and in no game: casey's account again under another name. (Somebody already in a game of the couch's is put
 *  back on it as they sign in.) */
const newcomer = async (key, name, go) => {
  const user = `zt_us_${key}`;
  const gone = async () => {
    await pool.query("DELETE FROM couches WHERE id IN (SELECT couch_id FROM couch_members WHERE user_id = $1)", [user]);
    for (const t of ["league_follows", "team_follows"]) await pool.query(`DELETE FROM ${t} WHERE user_id = $1`, [user]);
    await pool.query(`DELETE FROM "user" WHERE id = $1`, [user]);
  };
  await gone();
  const [casey] = await rows(`SELECT id FROM "user" WHERE username = 'zt_nd_casey'`);
  await pool.query(`INSERT INTO "user" SELECT (jsonb_populate_record(NULL::"user", to_jsonb(u) || jsonb_build_object('id', $1::text, 'name', $2::text, 'username', $1::text, 'displayUsername', $1::text, 'email', $1::text || '@example.com'))).* FROM "user" u WHERE u.id = $3`, [user, name, casey.id]);
  await pool.query(`INSERT INTO account SELECT (jsonb_populate_record(NULL::account, to_jsonb(a) || jsonb_build_object('id', $1::text, 'userId', $1::text, 'accountId', $1::text))).* FROM account a WHERE a."userId" = $2`, [user, casey.id]);
  try {
    return await go(user);
  } finally {
    await gone();
  }
};

/** Anything cut short, past the edge, or too small to tap, on whatever's up. */
const cut = (page) =>
  page.evaluate(() => {
    const out = [];
    const up = [...document.querySelectorAll("[role=dialog]")].filter((d) => getComputedStyle(d).visibility !== "hidden").pop() ?? document.querySelector("[data-league-games-tab]");
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
    for (const e of up.querySelectorAll("*")) {
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const slides = e.closest("[class*='overflow-x-auto']");
      const text = e.children.length ? "" : e.textContent.trim();
      if (text && getComputedStyle(e).overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1) out.push(`cut: "${text}"`);
      // (Or by whatever it's in: a team's name that ran out of its row.)
      const box = text && !slides && ((n) => {
        while (n && n !== up && getComputedStyle(n).overflowX === "visible") n = n.parentElement;
        return n && n !== up ? n.getBoundingClientRect() : null;
      })(e.parentElement);
      if (box && box.width > 2 && (r.right > box.right + 1 || r.left < box.left - 1)) out.push(`cut by its box: "${text}"`);
      if (text && !slides && (r.right > innerWidth + 1 || r.left < -1)) out.push(`past the edge: "${text}"`);
      if (e.matches("button, a[href]") && !e.matches("[tabindex='-1']") && !slides && (r.height < 40 || r.width < 36)) out.push(`small: ${Math.round(r.width)} by ${Math.round(r.height)} "${(e.getAttribute("aria-label") ?? e.textContent).trim().slice(0, 40)}"`);
    }
    return [...new Set(out)];
  });

// ---------- pictures ----------

const shots = [];
const save = async (page, name) => {
  const f = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: f });
  shots.push(f);
};
/** The screen as it is. */
const shot = async (page, name) => (await page.waitForTimeout(200), await save(page, name));
/** The whole of what's up, the tab or a page pushed over it, however long. */
const whole = async (page, name) => {
  const { width, height } = page.viewportSize();
  const tall = await page.evaluate(() => ([...document.querySelectorAll("[role=dialog]")].filter((d) => getComputedStyle(d).visibility !== "hidden").pop() ?? document.documentElement).scrollHeight);
  await page.setViewportSize({ width, height: Math.min(Math.max(tall, height), 4200) });
  await page.waitForTimeout(350);
  await save(page, name);
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(200);
};
/** A scene's pictures side by side on one sheet, to look at. */
async function sheets() {
  const sharp = require("sharp");
  const [WIDE, GAP, H] = [390, 14, 1500];
  const by = new Map();
  for (const f of shots) ((k) => by.set(k, [...(by.get(k) ?? []), f]))(path.basename(f).split("-")[0]);
  for (const [key, all] of by)
    for (let i = 0; i < all.length; i += 5) {
      const parts = [];
      for (const [n, f] of all.slice(i, i + 5).entries()) {
        const small = await sharp(f).resize({ width: WIDE }).png().toBuffer({ resolveWithObject: true });
        const h = Math.min(H, small.info.height);
        parts.push({ input: await sharp(small.data).extract({ left: 0, top: 0, width: WIDE, height: h }).png().toBuffer(), left: n * (WIDE + GAP), top: 0, h });
      }
      const file = path.join(OUT, `_${key}${i ? `-${i / 5 + 1}` : ""}.png`);
      await sharp({ create: { width: parts.length * (WIDE + GAP) - GAP, height: Math.max(...parts.map((p) => p.h)), channels: 3, background: "#5a5f6a" } }).composite(parts.map(({ input, left, top }) => ({ input, left, top }))).png().toFile(file);
    }
}

// ---------- all of it ----------

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const all = require("./league-us-scenes")({ W, NFL, PASS, BASE, arg, api, pool, rows, pause, ok, same, none, as, tab, ready, back, words, table, lines, cut, shot, whole, newcomer, stranger });
  const asked = arg("scenes") ? arg("scenes").split(",") : Object.keys(all).filter((k) => !["asks", "leagues", "copy", "christmas", "christmasnight", "stranger", ...(arg("done") ? [] : ["nightover"])].includes(k) && ["regulars", "quiet", "off"].includes(k) === !!W?.regulars);
  const run = Object.entries(all).filter(([k]) => asked.includes(k));
  if (!run.length) throw new Error(`no such scene; there are ${Object.keys(all).join(", ")}`);
  let kid = null;
  const bye = async (code) => {
    kid?.kill();
    if (W) {
      await putGames().catch(() => {});
      await pool.query("DROP TABLE IF EXISTS zt_events_kept").catch(() => {});
      setClock(W.night, CLOCK);
    }
    await pool.end().catch(() => {});
    process.exit(code);
  };
  setTimeout(() => (console.log("out of time"), bye(1)), Number(arg("max-minutes", "14")) * 60000).unref();
  try {
    if (W) await keepGames();
    let at = run[0][1].at;
    await moment(at);
    kid = await up();
    for (const [key, s] of run) {
      if (s.at !== at) await moment((at = s.at));
      console.log(`\n--- ${key}: ${s.what}`);
      const from = Date.now();
      await s.go().catch((e) => ok(false, `${key} got to its end`, String(e.stack ?? e).split("\n").slice(0, 4).join("\n       ")));
      console.log(`    ${Math.round((Date.now() - from) / 1000)} s`);
    }
    await sheets();
  } catch (e) {
    ok(false, "it ran", String(e.stack ?? e));
  }
  console.log(`\n${failed ? `${failed} wrong` : "all right"}; pictures in ${OUT}`);
  await bye(failed ? 1 : 0);
})();
