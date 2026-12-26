// Dev-only: Take a sip on the app's own pages, looked at (docs/PLAN-show-calls.md, "Take a sip"): the deal, the tiles in the watch along with somebody's sip said over them, somebody behind, the end,
// Write one, the door in Make a game and Start a game's, on a real show (or an NFL or NBA game replayed as if it's on), for one person, three or twelve, at a phone's width. No build and no dev server:
// page-here.js draws this checkout's own source. What friends do is done through the routes, signed in as them.
//
//   node scripts/dev-test/sip-look.js --source=restore_522 [--shows=survivor:51:8,below-deck:13:6,harry-potter:1:3] [--sports=nfl,nba] [--people=1,3,12] [--sizes=412x760,320x568] [--port=3171]
//        [--out=.ui-atlas/sip] [--only=deal,write,live,behind,late,end,door,start] [--slow]
//
// --source: a local copy of the site to take the shows from: only a show's own tables are read, never a person's. An episode is put on air 50 minutes ago, with nothing after it. Each picture is
// <out>/<show>-<people>-<width>-<what>.png; page errors and anything wider than the phone are printed, and so is what a tap took to show. zt-sip- shows and zt_sip_ people, on a local database
// (AUTH_DATABASE_URL, migrated), taken out at the end. It opens a browser: run it in its turn.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const list = (k, d) => arg(k, d).split(",").filter(Boolean);
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("A local database only");
const PORT = Number(arg("port", "3171"));
const OUT = arg("out", path.join(".ui-atlas", "sip"));
const ONLY = list("only", "");
const want = (k) => !ONLY.length || ONLY.includes(k);
process.env.BASE = `http://127.0.0.1:${PORT}`;
process.env.SIGN_IN_RETRY = "1";
const { open, api } = require("./browser");
const PASS = "zt-pass-12345";
const MIN = 60_000;
/** The drawing's three first, then names of every length. */
const WHO = [
  ["alex", "Alex", "fox", "#30aff8"], ["rose", "Rose", "owl", "#c57eda"], ["mo", "Mo", "bear", "#f2804b"], ["christopher", "Christopher"], ["priya", "Priya"], ["jo", "Jo"], ["maximilian", "Maximilian"],
  ["dana", "Dana"], ["theo", "Theo"], ["nina", "Nina"], ["omar", "Omar"], ["beatriz", "Beatriz"],
];
const id = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const uname = (who) => `zt_sip_${who}`;
let bad = 0;
const say = (ok, what) => {
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "LOOK"} ${what}`);
};

// ---------- the world ----------

async function down(pool) {
  await pool.query("DELETE FROM show_seasons WHERE show_id IN (SELECT id FROM shows WHERE slug LIKE 'zt-sip-%')");
  await pool.query("DELETE FROM shows WHERE slug LIKE 'zt-sip-%'");
  await pool.query("DELETE FROM couches WHERE name LIKE 'ZT Sip%'");
  await pool.query("DELETE FROM sip_games WHERE league LIKE '%/zt-%'");
  await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_sip\\_%'`);
}
async function people(pool, couchId = null, from = 0) {
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASS);
  const out = {};
  for (const [who, name, face, colour] of WHO.slice(from)) {
    const u = (out[who] = id());
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, now(), now())`, [u, name, `${uname(who)}@example.invalid`, uname(who)]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [id(), u, hash]);
    await pool.query("INSERT INTO user_settings (user_id, face, colour, tour_seen_at, hide_sports_scores) VALUES ($1, $2, $3, now(), false)", [u, face ? require("./face-of").faceOf(face) : null, colour ?? null]);
    if (couchId) await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member')", [couchId, u]);
  }
  return out;
}
const couchOf = async (pool, users, who) => {
  const { rows } = await pool.query("INSERT INTO couches (name, created_by) VALUES ('ZT Sip', $1) RETURNING id", [users[who[0]]]);
  for (const w of who) await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)", [rows[0].id, users[w], w === who[0] ? "owner" : "member"]);
  return rows[0].id;
};
/** Rows as they are in the copy, with some of their columns another's; only the columns both have, and nothing that points at a row that isn't brought. */
async function copy(src, pool, table, where, params, change = {}) {
  const { rows } = await src.query(`SELECT * FROM ${table} WHERE ${where}`, params);
  const { rows: cols } = await pool.query("SELECT column_name AS c, data_type AS t FROM information_schema.columns WHERE table_name = $1", [table]);
  const { rows: fks } = await pool.query("SELECT a.attname AS c FROM pg_constraint k JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = ANY(k.conkey) WHERE k.contype = 'f' AND k.conrelid = $1::regclass", [table]);
  const loose = Object.fromEntries(fks.map((f) => [f.c, null]));
  for (const r of rows) {
    const row = { ...r, ...loose, ...change };
    const keys = cols.filter((c) => c.c in row && row[c.c] !== undefined).map((c) => c.c);
    const json = new Set(cols.filter((c) => c.t === "jsonb").map((c) => c.c));
    await pool.query(`INSERT INTO ${table} (${keys.map((k) => `"${k}"`).join(", ")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(", ")}) ON CONFLICT DO NOTHING`, keys.map((k) => (json.has(k) && row[k] !== null ? JSON.stringify(row[k]) : row[k])));
  }
  return rows;
}
async function showOf(src, pool, slug, season, ep) {
  const { rows } = await src.query("SELECT ss.id, ss.show_id FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug = $1 AND ss.season_number = $2", [slug, season]);
  if (!rows[0]) throw new Error(`${slug} ${season} isn't in the copy`);
  const [showId, seasonId] = [crypto.randomUUID(), crypto.randomUUID()];
  const [show] = await copy(src, pool, "shows", "id = $1", [rows[0].show_id], { id: showId, slug: `zt-sip-${slug}`, tvmaze_id: null, tmdb_id: null, created_by: null, reviewed_by: null });
  await copy(src, pool, "show_seasons", "id = $1", [rows[0].id], { id: seasonId, show_id: showId, rulebook_id: null, cast_approved_by: null, cast_created_by_league: null, listing_id: null, status: "airing" });
  await copy(src, pool, "rulebooks", "season_id = $1 AND status = 'in_force'", [rows[0].id], { id: crypto.randomUUID(), season_id: seasonId, parent_kind: "none", parent_id: null, created_by: null, approved_by: null, locked_by: null });
  for (const c of await src.query("SELECT id FROM season_cast WHERE season_id = $1", [rows[0].id]).then((r) => r.rows)) await copy(src, pool, "season_cast", "id = $1", [c.id], { id: crypto.randomUUID(), season_id: seasonId });
  for (const d of await src.query("SELECT id FROM season_decisions WHERE season_id = $1 AND episode_number < $2 AND status = 'accepted'", [rows[0].id, ep]).then((r) => r.rows)) await copy(src, pool, "season_decisions", "id = $1", [d.id], { id: undefined, season_id: seasonId, decided_by: null, research_id: null });
  const eps = await copy(src, pool, "season_episodes", "season_id = $1 AND number <= $2", [rows[0].id, ep], { season_id: seasonId, title: null, headline: null, summary: null });
  const airs = (n) => new Date(Date.now() - 50 * MIN - (ep - n) * 7 * 24 * 60 * MIN).toISOString();
  for (let n = 1; n <= ep; n++) await pool.query("INSERT INTO season_episodes (season_id, number, air_at, source) VALUES ($1, $2, $3, 'admin') ON CONFLICT (season_id, number) DO UPDATE SET air_at = $3", [seasonId, n, airs(n)]);
  await pool.query("UPDATE show_seasons SET premiere_date = ($2::timestamptz AT TIME ZONE COALESCE(air_tz, 'America/New_York'))::date, episode_count = GREATEST(COALESCE(episode_count, 0), $3) WHERE id = $1", [seasonId, airs(1), ep]);
  return { kind: "show", key: slug, name: show.name, seasonId, n: ep, runtime: eps.find((e) => e.number === ep)?.runtime_min ?? 60 };
}

// ---------- a person's phone ----------

const wide = (page) => page.evaluate(() => [...document.querySelectorAll("[data-sip-foot] *, [data-sip-deal] *, [data-sip-end] *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && getComputedStyle(e).position !== "absolute").slice(0, 3).map((e) => e.className?.toString().slice(0, 60)));
/** Words cut off: a tile's, a card's. */
const cut = (page) => page.evaluate(() => [...document.querySelectorAll("[data-sip-tile] b, [data-sip-card] b, [data-sip-strip] b, [data-sip-strip] span")].filter((e) => e.scrollHeight > e.clientHeight + 3 && getComputedStyle(e).overflow !== "visible").map((e) => e.textContent));

async function look(world, users, who, couchId, size) {
  const [width, height] = size.split("x").map(Number);
  const tag = `${world.key}-${who.length}-${width}`;
  const phone = await open({ user: uname(who[0]), pass: PASS, width, height, headers: world.headers, keep: false });
  const { page } = phone;
  await page.context().addCookies([{ name: "gys_tour", value: "off", url: process.env.BASE }]);
  const shot = async (what) => {
    await page.waitForTimeout(450);
    const [w, c] = [await wide(page), await cut(page)];
    if (w.length || c.length) say(false, `${tag} ${what}: ${w.length ? `wider than the phone: ${w.join(" | ")} ` : ""}${c.length ? `cut: ${c.join(" | ")}` : ""}`);
    await page.screenshot({ path: path.join(OUT, `${tag}-${what}.png`) });
  };
  const friends = {};
  for (const w of who.slice(1, 4)) friends[w] = await api({ user: uname(w), pass: PASS, headers: world.headers, keep: false });
  const at = world.kind === "show" ? 31 * MIN + 20_000 : null;
  const base = world.kind === "show" ? `/api/seasons/${world.seasonId}/watch/${world.n}/sip?${couchId ? `couch=${couchId}` : ""}` : `/api/sports/sip?league=${encodeURIComponent(world.league)}&event=${world.event}${couchId ? `&couch=${couchId}` : ""}`;
  /** Everybody else has it open too. */
  const here = async () => {
    for (const f of Object.values(friends))
      if (world.kind === "show") await f.call("POST", base.replace("/sip?", "/session?"), { at, mode: "stream", running: true, ad: false });
      else await f.call("GET", `/api/sports/league/chat?league=${encodeURIComponent(world.league)}&couch=${couchId}&on=${world.event}`);
  };
  try {
    await here();
    // ---------- into it ----------
    if (world.kind === "show") {
      await page.goto(`${process.env.BASE}/show/${world.seasonId}/tonight`);
      await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [`gys-watch:${world.seasonId}:${world.n}`, { at, mode: "stream", clock: { at, since: Date.now() }, savedAt: Date.now(), runtimeMs: world.runtime * MIN }]);
      if (want("start")) await start(page, phone, world, shot);
      await page.goto(`${process.env.BASE}/show/${world.seasonId}/tonight?page=watch&ep=${world.n}`);
      await page.locator("[data-watch-start] button").first().waitFor();
      await phone.quiet();
      await page.locator("[data-start-carry], [data-start-foot] button").first().click();
    } else await page.goto(`${process.env.BASE}/home?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}&go=live`);
    await page.locator("[data-call-game], [data-live-calls]").first().waitFor({ timeout: 30_000 });
    await phone.quiet();

    // ---------- the door, and the deal ----------
    await page.locator("[data-call-game], [data-live-calls]").first().click();
    const row = page.locator("[data-sip-open]");
    await Promise.race([row.waitFor(), page.locator("[data-sip-cards]").waitFor()]).catch(() => {});
    if (await row.count()) {
      if (want("door")) await shot("door");
      await row.click();
    }
    await page.locator("[data-sip-cards]").waitFor();
    if (want("deal")) await shot("deal");
    const words = () => page.locator("[data-sip-card] > b, [data-sip-all] b.type-head").allTextContents();
    const was = await words();
    await page.waitForTimeout(600);
    await page.locator("[data-sip-again]").click();
    await page.waitForTimeout(400);
    const now = await words();
    say(!now.some((x) => was.includes(x)), `${tag}: Deal again: ${now.join(" / ")}`);
    if (want("write")) {
      await page.locator("[data-sip-write]").click();
      await page.locator("[data-sip-words]").fill("Somebody says “at the end of the day”");
      await shot("write");
      await page.locator("[data-sip-write-save]").click();
      await page.locator("[data-sip-words]").waitFor({ state: "detached" });
      await shot("deal-written");
    }
    await page.locator("[data-sip-go]").click();
    await page.locator("[data-sip-foot]").waitFor();
    // (Twelve on a couch: the rest are dealt in as they open it.)
    for (const w of who.slice(4)) await (await api({ user: uname(w), pass: PASS, headers: world.headers, keep: false })).call("POST", base, { in: true, at: at ?? Date.now() });
    await phone.quiet();
    await page.waitForTimeout(who.length > 4 ? 6000 : 300);

    // ---------- live ----------
    const tiles = page.locator("[data-sip-tile]");
    const n = await tiles.count();
    const from = Date.now();
    await tiles.nth(0).click();
    await page.waitForFunction(() => document.querySelector("[data-sip-count='1']"));
    say(Date.now() - from < 400, `${tag}: a tile answers in ${Date.now() - from} ms`);
    if (want("live")) await shot("live-yours");
    await page.waitForTimeout(1500);
    if (n > 2) await tiles.nth(1).click();
    await page.waitForTimeout(900);
    await tiles.nth(0).click();
    const [first] = Object.values(friends);
    await here();
    if (first) {
      // A friend sees somebody else's.
      const sip = (await first.call("GET", `${base}&at=${at ?? Date.now()}`)).body.sip;
      const theirs = sip.cards.filter((c) => c.who !== "all" && !c.who.includes(users[who[0]]));
      const card = theirs[Math.min(1, theirs.length - 1)] ?? sip.cards.at(-1);
      const pos = () => page.evaluate(() => Number(document.querySelector("[data-watch-clock]")?.getAttribute("data-watch-clock") ?? 0) * 1000);
      const t = world.kind === "show" ? (await pos()) - 1000 : Date.now();
      await page.waitForTimeout(7200);
      const sent = Date.now();
      await first.call("POST", base, { tap: card.id, at: t + (world.kind === "show" ? 7000 : 0), key: crypto.randomUUID(), tapped: Date.now() });
      await page.locator("[data-sip-strip]").waitFor({ timeout: 20_000 }).catch(() => say(false, `${tag}: a friend's never came`));
      console.log(`     ${tag}: a friend's came in ${Date.now() - sent} ms: ${await page.locator("[data-sip-strip]").innerText().catch(() => "")}`.replace(/\n/g, " · "));
      if (want("live")) await shot("live");
      await page.waitForTimeout(7200);
      await first.call("POST", base, { tap: sip.cards.find((c) => c.who === "all").id, at: world.kind === "show" ? (await pos()) - 500 : Date.now(), key: crypto.randomUUID(), tapped: Date.now() });
      await page.locator("[data-sip-strip]").waitFor({ timeout: 20_000 }).catch(() => {});
      if (want("live")) await shot("live-everybody");
    } else if (want("live")) {
      await tiles.last().click();
      await shot("live");
    }
    const count = () => page.locator("[data-sip-count]").evaluateAll((els) => els.reduce((s, e) => s + Number(e.getAttribute("data-sip-count")), 0));
    const b4 = await count();
    await page.locator("[data-sip-undo]").click();
    await page.waitForTimeout(250);
    say((await count()) === b4 - 1, `${tag}: Undo takes the last of yours back`);

    // ---------- no signal ----------
    if (want("late")) {
      await page.context().setOffline(true);
      const c0 = await count();
      await page.waitForTimeout(700);
      await tiles.nth(0).click();
      await page.waitForTimeout(300);
      say((await count()) === c0 + 1, `${tag}: with no signal it's on the tile all the same`);
      await page.waitForTimeout(3000);
      await shot("no-signal");
      await page.context().setOffline(false);
      await phone.quiet(1500);
      await page.waitForTimeout(2500);
      const theirs = first ? (await first.call("GET", `${base}&at=${world.kind === "show" ? 45 * MIN : Date.now()}`)).body.sip : null;
      say((await count()) === c0 + 1 && (!theirs || Object.values(theirs.counts).reduce((a, x) => a + x, 0) >= c0 + 1), `${tag}: ...and it's there for the others once it's back`);
    }

    // ---------- the end ----------
    if (want("end") && world.kind === "show") {
      await page.locator("[data-watch-clock]").click();
      await page.getByText(/^End/).last().click();
      await page.locator("[data-sip-end]").waitFor();
      await page.waitForTimeout(900);
      await shot("end");
      await page.locator("[data-sip-same]").click();
      await page.locator("[data-sip-end]").waitFor({ state: "detached" });
      await shot("end-after");
    }
    say(!phone.errors.filter((e) => !/ERR_INTERNET|Failed to fetch|net::/.test(e)).length, `${tag}: no page errors${phone.errors.length ? `: ${phone.errors.slice(0, 3).join(" | ").slice(0, 300)}` : ""}`);
  } catch (e) {
    say(false, `${tag}: ${String(e.message).split("\n")[0]}`);
    await page.screenshot({ path: path.join(OUT, `${tag}-stuck.png`) }).catch(() => {});
    console.log(phone.errors.slice(0, 4).join("\n").slice(0, 900));
  } finally {
    await phone.close();
  }
}

/** A real game that's over, opened by somebody who'd played along: what it did, once. And, before one starts, Start a game's one game, and its deal. */
async function around(pool, live, sport, size) {
  const [width, height] = size.split("x").map(Number);
  const tag = `${sport}-3-${width}`;
  const as = async (headers, f) => {
    const phone = await open({ user: "zt_nd_alex", pass: PASS, width, height, headers });
    await phone.page.context().addCookies([{ name: "gys_tour", value: "off", url: process.env.BASE }]);
    try {
      await f(phone.page, phone);
    } catch (e) {
      say(false, `${tag} around: ${String(e.message).split("\n")[0]}`);
      await phone.page.screenshot({ path: path.join(OUT, `${tag}-around-stuck.png`) }).catch(() => {});
    } finally {
      await phone.close();
    }
  };
  const settings = () => pool.query("UPDATE user_settings SET hide_sports_scores = false, tour_seen_at = now() WHERE user_id IN (SELECT id FROM \"user\" WHERE username LIKE 'zt\\_nd\\_%')");
  const w = await live.up(pool, {
    over: 4, speed: 1, sport,
    before: async (b) => {
      await settings();
      if (want("start"))
        await as(b.headers, async (page, phone) => {
          await page.goto(`${process.env.BASE}/show/${b.seasonId}/games`);
          await phone.quiet();
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.locator("button:has-text('Start a game')").first().click();
          await page.locator("[data-wall]").waitFor({ timeout: 20_000 });
          await phone.quiet();
          if (await page.locator("[data-length='game']").count()) await page.locator("[data-length='game']").click();
          await page.locator("[data-kind='sip']").scrollIntoViewIfNeeded();
          await page.waitForTimeout(500);
          await page.screenshot({ path: path.join(OUT, `${tag}-start-wall.png`) });
          await page.locator("[data-kind='sip']").click();
          await page.locator("[data-sip-cards]").waitFor();
          await page.waitForTimeout(500);
          await page.screenshot({ path: path.join(OUT, `${tag}-start-deal.png`) });
        });
    },
  });
  try {
    if (!want("end")) return;
    const alex = await api({ user: "zt_nd_alex", pass: PASS, headers: w.headers });
    const at = `/api/sports/sip?league=${encodeURIComponent(w.league)}&event=${w.event}&couch=${w.couchId}`;
    const { rows } = await pool.query("SELECT user_id FROM couch_members WHERE couch_id = $1 ORDER BY role DESC LIMIT 3", [w.couchId]);
    const put = ["A flag", "They show a coach’s face", "A punt"].slice(0, rows.length).map((words, i) => ({ words, who: [rows[i].user_id] }));
    const { sip } = (await alex.call("POST", at, { put: [...put, { words: "A fumble", who: "all" }], round: 0, at: Date.now() })).body;
    for (const [i, n] of [7, 5, 4, 1].entries()) for (let k = 0; k < n && sip.cards[i]; k++) await alex.call("POST", at, { tap: sip.cards[i].id, at: Date.now() - (k + 1) * 5 * MIN, key: crypto.randomUUID(), tapped: Date.now() - (k + 1) * 5 * MIN });
    await as(w.headers, async (page) => {
      await page.goto(`${process.env.BASE}/home?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}&go=live`);
      await page.locator("[data-sip-end]").waitFor({ timeout: 30_000 });
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(OUT, `${tag}-end.png`) });
      await page.locator("[data-sip-new]").click();
      await page.locator("[data-sip-end]").waitFor({ state: "detached" });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, `${tag}-end-after.png`) });
    });
  } finally {
    await live.down(pool, { ...w, appPool: null }); // (one of the process’s, for the next game)
  }
}

/** Start a game's: what's for one night, then the deal. */
async function start(page, phone, world, shot) {
  await page.goto(`${process.env.BASE}/show/${world.seasonId}/games`);
  await phone.quiet();
  const door = page.locator("[data-start-game], [data-games-start], button:has-text('Start a game')").first();
  await door.click();
  await page.locator("[data-wall]").waitFor({ timeout: 20_000 });
  await phone.quiet();
  await page.locator("[data-length='next']").click();
  const tile = page.locator("[data-kind='sip']");
  await tile.scrollIntoViewIfNeeded();
  await shot("start-wall");
  await tile.click();
  await page.locator("[data-sip-cards]").waitFor();
  await shot("start-deal");
  await page.locator("[data-sip-back]").click();
  await page.locator("[data-wall]").waitFor();
  await page.goBack().catch(() => {});
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const src = new Pool({ connectionString: DB.replace(/\/[^/?]+(\?|$)/, `/${arg("source", "restore_522")}$1`), options: "-c default_transaction_read_only=on" });
  await down(pool);
  const server = await require("./page-here").serve({ port: PORT });
  try {
    for (const size of list("sizes", "412x760"))
      for (const count of list("people", "3").map(Number)) {
        for (const s of list("shows", "survivor:51:8")) {
          if (s === "none") continue;
          const [slug, season, ep] = s.split(":");
          const users = await people(pool);
          const world = await showOf(src, pool, slug, Number(season), Number(ep));
          const who = WHO.slice(0, count).map(([w]) => w);
          const couchId = await couchOf(pool, users, who);
          for (const w of who) await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)", [users[w], world.seasonId, world.n - 1]);
          const { sayOnNight } = require("./said-lines");
          for (const [w, ms, text] of [["rose", 30.2, "he’s doing the voice again"], ["alex", 30.7, "Mo you’re going to need a refill"], ["mo", 31, "it’s ginger ale I’m fine"]]) if (who.includes(w)) await sayOnNight(pool, { seasonId: world.seasonId, episode: world.n, ms: Math.round(ms * MIN), userId: users[w], couchId, text });
          await look(world, users, who, couchId, size);
          await down(pool);
        }
        for (const sport of list("sports", "none")) {
          if (sport === "none") continue;
          const users = await people(pool);
          const live = require("./sport-live-fixture");
          const w = await live.up(pool, { into: 70, speed: 1, sport });
          const who = WHO.slice(0, count).map(([x]) => x);
          for (const x of who) await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member')", [w.couchId, users[x]]);
          await look({ kind: "sport", key: sport, league: w.league, event: w.event, headers: w.headers }, users, who, w.couchId, size);
          await live.down(pool, { ...w, appPool: null }); // (one of the process’s, for the next game)
          await down(pool);
          if (count === 3 && (want("end") || want("start"))) await around(pool, live, sport, size);
          await down(pool);
        }
      }
  } finally {
    await down(pool).catch((e) => console.error(e));
    await server.close();
    await src.end();
    await pool.end();
  }
  console.log(bad ? `\n${bad} to look at` : "\nNothing to look at but the pictures");
  process.exit(0);
})().catch((e) => (console.error(e), process.exit(1)));
