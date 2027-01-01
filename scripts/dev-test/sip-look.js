// Dev-only: Take a sip's list on the app's own pages, looked at and tapped (docs/design-round/take-a-sip-list-spec.md): its door on Tonight, on a real game's page, in the watch along and in Start a
// game; the list stood up and on its side; a line swapped, one of your own, New list and Undo; a friend's change coming in; the picture that's sent; no signal. On real shows, or an NFL or NBA game
// replayed as if it's on. No build and no dev server: page-here.js draws this checkout's own source. What a friend does is done through the routes, signed in as them.
//
//   node scripts/dev-test/sip-look.js --source=restore_577 [--shows=survivor:51:8,harry-potter:1:3] [--sports=nfl,nba] [--sizes=412x760,390x760,360x640] [--port=3171] [--out=.ui-atlas/sip]
//        [--only=tonight,list,swap,new,sideways,send,watch,start,lost]
//
// --source: a local copy of the site to take the shows from: only a show's own tables are read, never a person's. An episode is put on air 50 minutes ago, with nothing after it. Each picture is
// <out>/<show>-<width>-<what>.png; it says how tall the letters come out, and a line that's cut, wraps or runs past the phone is printed, as is a page error. zt-sip- shows and zt_sip_ people, on a
// local database (AUTH_DATABASE_URL, migrated), taken out at the end. It opens a browser: run it in its turn.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const tv = require("./sport-where");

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
const WHO = [["alex", "Alex", "fox", "#30aff8"], ["rose", "Rose", "owl", "#c57eda"], ["mo", "Mo", "bear", "#f2804b"]];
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

/** Each line: what it says, how big its letters are and how tall a capital is, and whether it's one line, whole, inside the phone, with room for a thumb. */
const lines = (page) =>
  page.evaluate(() => {
    const g = document.createElement("canvas").getContext("2d");
    return [...document.querySelectorAll("[data-sip-line]")].map((b) => {
      const [w, r, t] = [b.querySelector("[data-fit]"), b.querySelector("[data-fit]").getBoundingClientRect(), b.getBoundingClientRect()];
      const s = getComputedStyle(w);
      g.font = `${s.fontWeight} 100px ${s.fontFamily}`;
      return { words: w.textContent, px: parseFloat(s.fontSize), cap: Math.round((g.measureText("H").actualBoundingBoxAscent / 100) * parseFloat(s.fontSize)), ok: r.height < parseFloat(s.fontSize) * 1.6 && r.left >= 0 && r.right <= innerWidth - 8 && r.top >= 0 && r.bottom <= innerHeight && t.height >= 40 };
    });
  });
/** Two things you can tap, one over the other. */
const over = (page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll("[data-start-frame='sip'] button")].map((e) => [e.textContent, e.getBoundingClientRect()]).filter(([, r]) => r.height);
    return all.flatMap(([t, r], i) => all.slice(i + 1).filter(([, x]) => r.left < x.right - 1 && x.left < r.right - 1 && r.top < x.bottom - 1 && x.top < r.bottom - 1).map(([u]) => `${t} / ${u}`));
  });

async function look(world, users, couchId, size) {
  const [width, height] = size.split("x").map(Number);
  const tag = `${world.key}-${width}`;
  const phone = await open({ user: uname("alex"), pass: PASS, width, height, headers: world.headers, keep: false });
  const { page } = phone;
  await page.context().addCookies([{ name: "gys_tour", value: "off", url: process.env.BASE }]);
  // What a phone has that this one hasn't: the screen held on (counted), and something to share with (kept).
  await page.addInitScript(() => {
    window.zt = { lit: 0, sent: null };
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async () => { window.zt.lit++; const s = new EventTarget(); s.released = false; s.release = async () => { if (!s.released) { s.released = true; window.zt.lit--; s.dispatchEvent(new Event("release")); } }; return s; } } });
    navigator.canShare = () => true;
    navigator.share = async ({ files }) => { const r = new FileReader(); await new Promise((ok) => { r.onload = ok; r.readAsDataURL(files[0]); }); window.zt.sent = r.result; };
  });
  const shot = async (what) => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, `${tag}-${what}.png`) });
  };
  const friend = await api({ user: uname("rose"), pass: PASS, headers: world.headers, keep: false });
  const at = 31 * MIN + 20_000;
  const base = world.kind === "show" ? `/api/seasons/${world.seasonId}/watch/${world.n}/sip?couch=${couchId}` : `/api/sports/sip?league=${encodeURIComponent(world.league)}&event=${world.event}&couch=${couchId}`;
  const theirs = async () => (await friend.call("GET", base)).body.sip;
  const list = () => page.locator("[data-sip-list]");
  const now = () => page.locator("[data-sip-line]").evaluateAll((l) => l.map((e) => e.getAttribute("data-sip-line")));
  const up = async () => {
    await page.locator("[data-sip-line]").first().waitFor({ timeout: 20_000 });
    await page.waitForTimeout(700);
  };
  const reads = async (what) => {
    const l = await lines(page);
    const bad = [...l.filter((x) => !x.ok).map((x) => x.words), ...(await over(page))];
    say(l.length === 7 && !bad.length && new Set(l.map((x) => x.px)).size === 1, `${tag} ${what}: seven lines, each whole on one line, letters ${l[0]?.px} px (a capital ${l[0]?.cap} px)${bad.length ? `: NOT ${bad.join(" | ")}` : ""}`);
  };
  const gone = async () => {
    await page.goBack();
    await list().waitFor({ state: "detached", timeout: 5_000 }).catch(() => say(false, `${tag}: Back didn't close it`));
  };
  try {
    // ---------- its door, where the night is ----------
    await page.goto(world.kind === "show" ? `${process.env.BASE}/show/${world.seasonId}/tonight` : `${process.env.BASE}/league/${world.league}/game/${world.event}`);
    const door = page.locator("[data-sip-door]");
    await door.waitFor({ timeout: 30_000 });
    await phone.quiet();
    await door.scrollIntoViewIfNeeded();
    console.log(`     ${tag}: its door says ${(await door.innerText()).replace(/\n/g, " · ")}`);
    if (want("tonight")) await shot("door");
    await door.dblclick();
    await up();
    await reads("the list");
    say((await now()).join() === (await theirs()).list.map((l) => l.words).join(), `${tag}: a friend has the same one`);
    say((await page.evaluate(() => window.zt.lit)) === 1, `${tag}: the screen's held on`);
    if (want("list")) await shot("list");

    // ---------- a line changed: by a friend, by you, in your own words ----------
    if (want("swap")) {
      const was = await now();
      await friend.call("POST", base, { line: was[1], words: "Somebody at the door" });
      const from = Date.now();
      await page.locator("[data-sip-line='Somebody at the door']").waitFor({ timeout: 15_000 }).then(() => console.log(`     ${tag}: a friend's change came in ${Date.now() - from} ms`), () => say(false, `${tag}: a friend's change never came`));
      await page.locator("[data-sip-line]").nth(2).dblclick();
      await page.locator("[data-sip-swap] button").first().waitFor();
      await page.waitForTimeout(500);
      say((await now())[2] === was[2], `${tag}: a double tap on a line opens it, and picks nothing`);
      const here = await now();
      const others = await page.locator("[data-sip-swap] button").allTextContents();
      say(others.length === 5 && !others.some((w) => here.includes(w)), `${tag}: five others: ${others.join(" / ")}`);
      await shot("swap");
      await page.locator("[data-sip-swap] button").nth(3).click();
      await page.waitForTimeout(120);
      say((await now())[2] === others[3], `${tag}: picked, it's there at once`);
      await page.waitForTimeout(900);
      say((await theirs()).list[2].words === others[3], `${tag}: ...and on the friend's`);
      await page.locator("[data-sip-line]").nth(0).click();
      const box = page.locator("input[aria-label='Or write your own']");
      await box.fill("Dad falls asleep");
      await shot("write");
      await box.press("Enter");
      await page.locator("[data-sip-line='Dad falls asleep']").waitFor({ timeout: 5_000 });
      await box.waitFor({ state: "detached" });
      await reads("with somebody's own");
    }

    // ---------- another list, and back ----------
    if (want("new")) {
      const was = await now();
      await page.getByRole("button", { name: "New list" }).dblclick();
      await page.locator("[data-sip-undo]").waitFor({ timeout: 5_000 });
      await page.waitForTimeout(900);
      const next = await now();
      say((await theirs()).round === 2 && next.filter((w) => was.includes(w)).length <= 3, `${tag}: New list, tapped twice, is one new list: ${next.join(" / ")}`);
      await reads("a new list");
      await shot("new");
      await page.locator("[data-sip-undo]").click();
      await page.locator("[data-sip-undo]").waitFor({ state: "detached" });
      say((await now()).join() === was.join(), `${tag}: Undo: the one before, as it was`);
    }

    // ---------- on its side ----------
    if (want("sideways"))
      for (const [w, h] of [[844, 390], [640, 320]]) {
        await page.setViewportSize({ width: w, height: h });
        await page.locator("[data-sip-list='sideways']").waitFor();
        await page.waitForTimeout(300);
        await reads(`on its side, ${w} by ${h}`);
        await shot(`sideways-${w}`);
        if (w === 844) {
          await page.locator("[data-sip-line]").nth(1).click();
          await page.locator("[data-sip-swap] button").first().waitFor();
          await shot("sideways-swap");
          await page.goBack();
          await page.locator("[data-sip-swap]").waitFor({ state: "detached" });
        }
        await page.setViewportSize({ width, height });
        await page.locator("[data-sip-list='up']").waitFor();
      }

    // ---------- sent ----------
    if (want("send")) {
      await page.waitForTimeout(900);
      await page.getByRole("button", { name: "Send it" }).click();
      await page.waitForFunction(() => window.zt.sent, null, { timeout: 10_000 });
      const sent = await page.evaluate(() => window.zt.sent);
      fs.writeFileSync(path.join(OUT, `${tag}-sent.png`), Buffer.from(sent.split(",")[1], "base64"));
      say(sent.startsWith("data:image/png"), `${tag}: Send it: a picture, ${Math.round((sent.length * 3) / 4 / 1024)} KB`);
    }
    await gone();
    say((await page.evaluate(() => window.zt.lit)) === 0 || world.kind === "sport", `${tag}: put away, the screen may sleep again`);

    // ---------- Start a game ----------
    if (want("start") && world.kind === "show") {
      await page.goto(`${process.env.BASE}/show/${world.seasonId}/games`);
      await phone.quiet();
      // (With nothing going there the wall's on the tab itself; with a game, it's behind Start a game.)
      await page.locator("[data-wall], [data-start-a-game]").first().waitFor({ timeout: 30_000 });
      if (!(await page.locator("[data-wall]").count())) await page.locator("[data-start-a-game]").click();
      await page.locator("[data-wall]").waitFor({ timeout: 20_000 });
      await phone.quiet();
      if (await page.locator("[data-length='next']").count()) await page.locator("[data-length='next']").click();
      const tile = page.locator("[data-kind='sip']");
      await tile.scrollIntoViewIfNeeded();
      await shot("start-wall");
      await tile.click();
      await up();
      await reads("from Start a game");
      await gone();
      say(await page.locator("[data-wall]").isVisible(), `${tag}: Back is Start a game`);
    }

    // ---------- from inside the watch along, and Back to it ----------
    if (want("watch")) {
      if (world.kind === "show") {
        await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [`gys-watch:${world.seasonId}:${world.n}`, { at, mode: "stream", clock: { at, since: Date.now() }, savedAt: Date.now(), runtimeMs: world.runtime * MIN }]);
        await page.goto(`${process.env.BASE}/show/${world.seasonId}/tonight?page=watch&ep=${world.n}`);
        await page.locator("[data-watch-start] button").first().waitFor();
        await phone.quiet();
        await page.locator("[data-start-carry], [data-start-foot] button").first().click();
      } else await page.goto(`${process.env.BASE}/home?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}&go=live`);
      const night = page.locator("[data-night]").first();
      await night.waitFor({ timeout: 30_000 });
      await phone.quiet();
      say(!(await page.locator("[data-sip-foot], [data-sip-tile]").count()), `${tag}: nothing of it's over the talk`);
      // Its row's in Your games, behind your night.
      await tv.games(page);
      await shot("watch-door");
      await page.locator('[data-games] [data-more="sip"]').click();
      await up();
      await reads("over the watch along");
      await gone();
      // There's a list now: its button's by the people who are here.
      const button = page.locator("[data-sip-watch]").first();
      await button.waitFor({ timeout: 20_000 }).catch(() => {});
      say(await button.isVisible(), `${tag}: once there's a list, it's a button over the talk`);
      await shot("watch-button");
      await button.click({ timeout: 5_000 });
      await up();
      await gone();
      say(await night.isVisible(), `${tag}: Back is the watch along`);
    }

    // ---------- no signal ----------
    if (want("lost")) {
      await page.goto(world.kind === "show" ? `${process.env.BASE}/show/${world.seasonId}/tonight` : `${process.env.BASE}/league/${world.league}/game/${world.event}`);
      await door.waitFor({ timeout: 30_000 });
      await phone.quiet();
      await page.route("**/sip?**", (r) => r.abort());
      await door.click();
      await page.getByText("No signal. Try again").waitFor({ timeout: 10_000 });
      await shot("lost");
      await page.unroute("**/sip?**");
      await page.getByText("No signal. Try again").click();
      await up();
      await reads("once there's a signal");
    }
    const errors = phone.errors.filter((e) => !/zt-live\/players|ERR_INTERNET|ERR_FAILED|Failed to fetch|net::/.test(e));
    say(!errors.length, `${tag}: no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ").slice(0, 400)}` : ""}`);
  } catch (e) {
    say(false, `${tag}: ${String(e.message).split("\n")[0]}`);
    await page.screenshot({ path: path.join(OUT, `${tag}-stuck.png`) }).catch(() => {});
    console.log(phone.errors.slice(0, 4).join("\n").slice(0, 900));
  } finally {
    await phone.close();
  }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const src = new Pool({ connectionString: DB.replace(/\/[^/?]+(\?|$)/, `/${arg("source", "restore_522")}$1`), options: "-c default_transaction_read_only=on" });
  await down(pool);
  const server = await require("./page-here").serve({ port: PORT });
  try {
    for (const size of list("sizes", "412x760")) {
      for (const s of list("shows", "survivor:51:8")) {
        if (s === "none") continue;
        const [slug, season, ep] = s.split(":");
        const users = await people(pool);
        const world = await showOf(src, pool, slug, Number(season), Number(ep));
        const who = WHO.map(([w]) => w);
        const couchId = await couchOf(pool, users, who);
        for (const w of who) await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)", [users[w], world.seasonId, world.n - 1]);
        await look(world, users, couchId, size);
        await down(pool);
      }
      for (const sport of list("sports", "none")) {
        if (sport === "none") continue;
        const users = await people(pool);
        const live = require("./sport-live-fixture");
        const w = await live.up(pool, { into: 70, speed: 1, sport });
        for (const [x] of WHO) await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member')", [w.couchId, users[x]]);
        await look({ kind: "sport", key: sport, league: w.league, event: w.event, headers: w.headers }, users, w.couchId, size);
        await live.down(pool, { ...w, appPool: null }); // (one of the process’s, for the next game)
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
